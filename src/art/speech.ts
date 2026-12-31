import { Channel, invoke } from '@tauri-apps/api/core';
import {
  ARTICULATOR_POSES,
  VisemeSegment,
  buildVisemeTimeline,
  buildWordTimeline,
  computeSpeechBandLevels,
  sampleArticulatorPose,
} from './lipsync';
import { Expression, SpeechDrive } from './math';
import { buildTimedVisemeTimeline, makePcmEnvelope, sampleNativeSpeech, TimedSpeechSegment, PhonemeTiming } from './nativeLipSync';
import { normalizeSpeechText } from './speechPhrases';

type NativePhrase = {pcm:Float32Array; timings:PhonemeTiming[]};

export type VoiceEngine = 'browser' | 'neural' | 'native';

export interface SpeakOptions {
  text: string;
  emotion: Expression;
  voice: string;
  engine: VoiceEngine;
  pitchScale?: number;
  rateScale?: number;
  onStart?: () => void;
  onEnd?: () => void;
}

interface QueuedChunk {
  text: string;
  emotion: Expression;
  voice: string;
  engine: VoiceEngine;
  pitchScale: number;
  rateScale: number;
}

export class SpeechLipSyncController {
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private freqBins = new Uint8Array(128);
  private currentSource: AudioBufferSourceNode | null = null;
  private streamSources = new Set<AudioBufferSourceNode>();
  private cloneCache = new Map<string, NativePhrase>();
  private scheduled: TimedSpeechSegment[] = [];
  private cloneRequestId: number | null = null;
  private cache = new Map<string, ArrayBuffer>();
  private abortController: AbortController | null = null;

  private speaking = false;
  private activeMode: VoiceEngine = 'browser';
  private startedAtPerf = 0;
  private durationSec = 0;
  private timeline: VisemeSegment[] = [];
  private currentOnEnd: (() => void) | null = null;
  private currentOnStart: (() => void) | null = null;
  private browserEndTimer: number | null = null;
  private generation = 0;
  private finishPlayback: (() => void) | null = null;

  // Dynamic word-boundary tracking so browser TTS never drifts out of sync!
  private lastBoundaryPerf = 0;
  private avgCharsPerSec = 14.5;

  private queue: QueuedChunk[] = [];
  private processingQueue = false;
  private onErrorCb: ((err: Error) => void) | null = null;

  private ensureAudioContext(): AudioContext {
    if (!this.audioCtx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioCtx = new AudioCtx();
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.42;
      this.freqBins = new Uint8Array(this.analyser.frequencyBinCount);
      this.analyser.connect(this.audioCtx.destination);
    }
    if (this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  isSpeaking(): boolean {
    return this.speaking || this.queue.length > 0;
  }

  stop(): void {
    this.generation++;
    if (this.cloneRequestId !== null) {
      void invoke('cancel_speech', { requestId: this.cloneRequestId }).catch(() => {});
      this.cloneRequestId = null;
    }
    this.queue = [];
    this.processingQueue = false;
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    if (this.currentSource) {
      try {
        this.currentSource.onended = null;
        this.currentSource.stop();
      } catch {
        // already stopped
      }
      this.currentSource.disconnect();
      this.currentSource = null;
    }
    for (const source of this.streamSources) {
      source.onended = null;
      try { source.stop(); } catch { /* finished already */ }
      source.disconnect();
    }
    this.streamSources.clear();
    this.scheduled=[];
    if (this.browserEndTimer !== null) {
      window.clearTimeout(this.browserEndTimer);
      this.browserEndTimer = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.finishPlayback?.();
    this.finishPlayback = null;
    const wasSpeaking = this.speaking;
    this.speaking = false;
    this.timeline = [];
    const cb = this.currentOnEnd;
    this.currentOnEnd = null;
    this.currentOnStart = null;
    if (wasSpeaking && cb) cb();
  }

  enqueue(opts: SpeakOptions & { onError?: (err: Error) => void }): void {
    const text = opts.text.trim();
    if (!text) return;

    this.currentOnStart = opts.onStart ?? this.currentOnStart;
    this.currentOnEnd = opts.onEnd ?? this.currentOnEnd;
    this.onErrorCb = opts.onError ?? this.onErrorCb;

    this.queue.push({
      text,
      emotion: opts.emotion,
      voice: opts.voice,
      engine: opts.engine,
      pitchScale: opts.pitchScale ?? 1,
      rateScale: opts.rateScale ?? 1,
    });

    if (!this.processingQueue && !this.speaking) {
      void this.drainQueue();
    }
  }

  private async drainQueue(): Promise<void> {
    if (this.processingQueue) return;
    this.processingQueue = true;
    const generation = this.generation;

    while (this.queue.length > 0) {
      const next = this.queue.shift()!;
      try {
        await this.playChunk(next);
        if (generation !== this.generation) return;
      } catch (err: unknown) {
        if (generation !== this.generation) return;
        this.processingQueue = false;
        this.speaking = false;
        this.timeline = [];
        const error = err instanceof Error ? err : new Error('Could not speak right now.');
        this.onErrorCb?.(error);
        this.currentOnEnd?.();
        this.currentOnEnd = null;
        return;
      }
    }

    this.processingQueue = false;
    const cb = this.currentOnEnd;
    this.currentOnEnd = null;
    this.currentOnStart = null;
    if (cb) cb();
  }

  async speak(opts: SpeakOptions): Promise<void> {
    this.stop();
    const generation = this.generation;
    const text = opts.text.trim();
    if (!text) return;

    this.currentOnStart = opts.onStart ?? null;
    this.currentOnEnd = opts.onEnd ?? null;
    this.queue = [
      {
        text,
        emotion: opts.emotion,
        voice: opts.voice,
        engine: opts.engine,
        pitchScale: opts.pitchScale ?? 1,
        rateScale: opts.rateScale ?? 1,
      },
    ];

    try {
      await this.playChunk(this.queue.shift()!);
      if (generation !== this.generation) return;
      const cb = this.currentOnEnd;
      this.currentOnEnd = null;
      this.currentOnStart = null;
      if (cb) cb();
    } catch (err) {
      if (generation !== this.generation) return;
      this.speaking = false;
      this.timeline = [];
      this.currentOnEnd = null;
      this.currentOnStart = null;
      throw err;
    }
  }

  private async playChunk(chunk: QueuedChunk): Promise<void> {
    if (chunk.engine === 'browser') {
      await this.playWithBrowser(chunk.text, chunk.emotion, chunk.pitchScale, chunk.rateScale);
      return;
    }
    if (chunk.engine === 'native') {
      await this.playWithClone(chunk.text, chunk.voice);
      return;
    }
    await this.playWithNeural(chunk.text, chunk.emotion, chunk.voice);
  }

  /** Prepare complete phrases before playback. Synthesis of the next phrase runs during playback. */
  private async synthesizePhrase(text: string, character: string, generation: number): Promise<NativePhrase> {
    try { return await this.synthesizePhraseOnce(text, character, generation); }
    catch (error) {
      if (generation !== this.generation) return {pcm:new Float32Array(0),timings:[]};
      // Retry a fresh worker/request once, never substitute the system voice.
      return await this.synthesizePhraseOnce(text, character, generation);
    }
  }
  private async synthesizePhraseOnce(text: string, character: string, generation: number): Promise<NativePhrase> {
    const key = character + ':' + text;
    const cached = this.cloneCache.get(key);
    if (cached) return cached;
    const packets: Float32Array[] = [];
    let samples = 0;
    let timings:PhonemeTiming[] = [];
    let expectedDuration = 0;
    let signalEnd!: () => void;
    const streamEnd = new Promise<void>(resolve => { signalEnd = resolve; });
    const channel = new Channel<{kind: 'audio'|'done'; pcm?:string; timings?:PhonemeTiming[]; duration?:number}>();
    channel.onmessage = event => {
      if (event.kind === 'done') { timings = Array.isArray(event.timings) ? event.timings : []; expectedDuration=event.duration||0; signalEnd(); return; }
      if (generation !== this.generation || !event.pcm) return;
      const raw = atob(event.pcm);
      const data = new Float32Array(raw.length >> 1);
      for (let i = 0; i < data.length; i++) {
        const value = raw.charCodeAt(i*2) | (raw.charCodeAt(i*2+1) << 8);
        data[i] = (value >= 32768 ? value - 65536 : value) / 32768;
      }
      samples += data.length; packets.push(data);
    };
    const requestId = crypto.getRandomValues(new Uint32Array(1))[0];
    this.cloneRequestId = requestId;
    try {
      await invoke('synthesize_speech', {text, character, requestId, onEvent:channel});
      if (generation !== this.generation) return {pcm:new Float32Array(0),timings:[]};
      let timeout: number | undefined;
      try { await Promise.race([streamEnd, new Promise<never>((_, reject) => {
        timeout = window.setTimeout(() => reject(new Error('Voice stream did not finish.')), 10000);
      })]); } finally { window.clearTimeout(timeout); }
    } finally { if (this.cloneRequestId === requestId) this.cloneRequestId = null; }
    if (generation !== this.generation) return {pcm:new Float32Array(0),timings:[]};
    if (!samples) throw new Error('The local voice returned no audio.');
    if(expectedDuration>0 && Math.abs(samples/24000-expectedDuration)>.01) throw new Error('The local voice returned incomplete audio.');
    const pcm = new Float32Array(samples); let offset = 0;
    for (const packet of packets) { pcm.set(packet, offset); offset += packet.length; }
    if (this.cloneCache.size >= 24) this.cloneCache.delete(this.cloneCache.keys().next().value!);
    const phrase={pcm,timings};
    this.cloneCache.set(key, phrase);
    return phrase;
  }

  async speakNativeStream(phrases: AsyncIterable<string>, opts: Omit<SpeakOptions, 'text'|'engine'> & {onFallback?: (reason:string)=>void}): Promise<void> {
    this.stop();
    const generation = this.generation;
    this.currentOnStart = opts.onStart ?? null;
    this.currentOnEnd = opts.onEnd ?? null;
    try {
      await this.playNativePhrases(phrases, opts.voice, generation, opts.emotion, opts.onFallback);
    } finally {
      if (generation === this.generation) {
        this.speaking = false; this.scheduled = []; this.timeline = [];
        const cb = this.currentOnEnd; this.currentOnEnd = null; this.currentOnStart = null; cb?.();
      }
    }
  }

  private async playWithClone(text: string, character: string): Promise<void> {
    async function* single() { yield text; }
    await this.playNativePhrases(single(), character, this.generation, 'wonder');
  }

  private async playNativePhrases(phrases: AsyncIterable<string>, character: string, generation: number, emotion: Expression, onFallback?: (reason:string)=>void): Promise<void> {
    const ctx = this.ensureAudioContext();
    let nextTime = 0;
    let lastPlayback = Promise.resolve();
    const resume = async () => {
      if (ctx.state === 'running') return;
      let timer = 0;
      try { await Promise.race([ctx.resume(), new Promise<never>((_, reject) => {timer=window.setTimeout(()=>reject(new Error('Audio playback was blocked.')),1800)})]); }
      finally { window.clearTimeout(timer); }
      if (String(ctx.state) !== 'running') throw new Error('Audio playback was blocked.');
    };
    for await (const rawText of phrases) {
      if (generation !== this.generation) break;
      const text = normalizeSpeechText(rawText);
      if (!/[\p{L}\p{N}]/u.test(text)) continue;
      try {
        const {pcm,timings} = await this.synthesizePhrase(text, character, generation);
        if (generation !== this.generation) return;
        await resume();
        if (generation !== this.generation) return;
        const buffer = ctx.createBuffer(1, pcm.length, 24000);
        buffer.getChannelData(0).set(pcm);
        const source = ctx.createBufferSource(); source.buffer = buffer; source.connect(this.analyser!);
        const start = nextTime > ctx.currentTime + .008 ? nextTime : ctx.currentTime + .025;
        nextTime = start + buffer.duration;
        const envelope=makePcmEnvelope(pcm);
        this.scheduled=this.scheduled.filter(item=>item.end>ctx.currentTime-.15);
        this.scheduled.push({start,end:nextTime,timeline:buildTimedVisemeTimeline(text,buffer.duration,timings),envelope});
        this.activeMode = 'native';
        if (!this.speaking) this.currentOnStart?.();
        this.speaking = true;
        this.streamSources.add(source);
        lastPlayback = new Promise<void>(resolve => {
          this.finishPlayback = resolve;
          source.onended = () => {
            source.disconnect(); this.streamSources.delete(source);
            if (!this.streamSources.size && generation === this.generation) this.speaking = false;
            resolve();
          };
        });
        source.start(start);
      } catch (error) {
        if (generation !== this.generation) return;
        await lastPlayback;
        if (generation !== this.generation) return;
        throw error;
      }
    }
    await lastPlayback;
    if (generation === this.generation) { this.finishPlayback = null; this.speaking = false; this.scheduled = []; }
  }

  private async playWithNeural(text: string, emotion: Expression, voice: string): Promise<void> {
    const generation = this.generation;
    const ctx = this.ensureAudioContext();
    const cacheKey = `${voice}:${emotion}:${text}`;
    let wavBytes = this.cache.get(cacheKey);

    if (!wavBytes) {
      {
        const controller = new AbortController();
        this.abortController = controller;
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, emotion, voice }),
          signal: controller.signal,
        });

        if (!res.ok) {
          let msg = `Speech request failed (${res.status}).`;
          try {
            const data = (await res.json()) as { error?: string };
            if (data?.error) msg = data.error;
          } catch {
            // keep fallback status message
          }
          const err = new Error(msg) as Error & { status?: number };
          err.status = res.status;
          throw err;
        }

        wavBytes = await res.arrayBuffer();
      }
      if (this.cache.size > 40) {
        const oldest = this.cache.keys().next().value;
        if (oldest) this.cache.delete(oldest);
      }
      this.cache.set(cacheKey, wavBytes.slice(0));
      this.abortController = null;
    }

    const audioBuffer = await ctx.decodeAudioData(wavBytes.slice(0));
    if (generation !== this.generation) return;
    await new Promise<void>((resolve) => {
      this.finishPlayback = resolve;
      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(this.analyser!);

      this.activeMode = 'neural';
      this.durationSec = Math.max(0.22, audioBuffer.duration);
      this.timeline = buildVisemeTimeline(text, this.durationSec);
      this.startedAtPerf = performance.now();
      this.speaking = true;
      this.currentSource = source;

      source.onended = () => {
        this.finishPlayback = null;
        if (this.currentSource === source) {
          this.currentSource = null;
          this.speaking = false;
          this.timeline = [];
        }
        resolve();
      };

      this.currentOnStart?.();
      source.start(0);
    });
  }

  private async playWithBrowser(
    text: string,
    emotion: Expression,
    pitchScale = 1,
    rateScale = 1
  ): Promise<void> {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      throw new Error('Browser speech synthesis is not supported on this device.');
    }

    await new Promise<void>((resolve, reject) => {
      const utter = new SpeechSynthesisUtterance(text);
      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find(
          (v) =>
            /natural|neural|aria|jenny|samantha|google us english/i.test(v.name) &&
            /en/i.test(v.lang)
        ) ||
        voices.find((v) => /en[-_]US/i.test(v.lang)) ||
        voices.find((v) => /en/i.test(v.lang));
      if (preferred) utter.voice = preferred;

      const baseRate =
        emotion === 'excited' || emotion === 'laugh'
          ? 1.12
          : emotion === 'sad' || emotion === 'sleepy' || emotion === 'cry'
            ? 0.88
            : 1.02;
      const basePitch =
        emotion === 'happy' || emotion === 'excited' || emotion === 'laugh'
          ? 1.16
          : emotion === 'sad' || emotion === 'angry'
            ? 0.92
            : emotion === 'shy' || emotion === 'love'
              ? 1.08
              : 1.02;
      const rate = Math.max(0.7, Math.min(1.35, baseRate * rateScale));
      const pitch = Math.max(0.7, Math.min(1.45, basePitch * pitchScale));
      utter.rate = rate;
      utter.pitch = pitch;

      const effectiveCharsPerSec = this.avgCharsPerSec * rate;
      const estimatedSec = Math.max(0.32, text.length / Math.max(6, effectiveCharsPerSec));
      let lastCharIdx = 0;

      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        if (this.browserEndTimer !== null) {
          window.clearTimeout(this.browserEndTimer);
          this.browserEndTimer = null;
        }
        if (this.activeMode === 'browser') {
          this.speaking = false;
          this.timeline = [];
        }
        resolve();
      };

      utter.onstart = () => {
        const now = performance.now();
        this.activeMode = 'browser';
        this.startedAtPerf = now;
        this.lastBoundaryPerf = now;
        this.durationSec = estimatedSec;
        // Start with the exact phonetic timeline of the utterance until first onboundary locks each word!
        this.timeline = buildVisemeTimeline(text, estimatedSec);
        this.speaking = true;
        this.currentOnStart?.();
      };

      // HARD-LOCK lip sync to EVERY ACTUAL SPOKEN WORD via SpeechSynthesisUtterance.onboundary!
      utter.onboundary = (event: SpeechSynthesisEvent) => {
        const now = performance.now();
        const idx = typeof event.charIndex === 'number' ? event.charIndex : 0;
        const deltaChars = idx - lastCharIdx;
        const elapsedSinceLast = (now - this.lastBoundaryPerf) / 1000;
        // Measure real speaker velocity dynamically for zero drift on long paragraphs!
        if (deltaChars >= 2 && elapsedSinceLast > 0.08 && elapsedSinceLast < 1.8) {
          const observedCps = deltaChars / elapsedSinceLast;
          this.avgCharsPerSec = Math.max(7, Math.min(24, this.avgCharsPerSec * 0.65 + observedCps * 0.35 / rate));
        }
        lastCharIdx = idx;
        this.lastBoundaryPerf = now;

        // Extract exact current word at event.charIndex
        let endIdx = typeof event.charLength === 'number' && event.charLength > 0 ? idx + event.charLength : idx;
        if (endIdx <= idx) {
          const rest = text.slice(idx);
          const match = rest.match(/^[A-Za-z']+/);
          endIdx = idx + (match ? match[0].length : 0);
        }
        const word = text.slice(idx, endIdx).trim();
        if (!word) return;

        // Lock timeline strictly to this single spoken word's phonetic visemes!
        const wordDurSec = Math.max(0.14, Math.min(1.1, word.length / Math.max(7, this.avgCharsPerSec * rate)));
        this.startedAtPerf = now;
        this.durationSec = wordDurSec;
        this.timeline = buildWordTimeline(word, wordDurSec);
        this.speaking = true;
      };

      utter.onend = finish;
      utter.onerror = (e) => {
        if (e.error === 'canceled' || e.error === 'interrupted') finish();
        else { reject(new Error('System voice failed: ' + e.error)); finish(); }
      };

      this.finishPlayback = finish;
      // A generous watchdog is only for a stalled system voice, never estimated speech duration.
      this.browserEndTimer = window.setTimeout(() => {reject(new Error('System voice timed out.'));finish();}, Math.max(30000, estimatedSec * 3000));
      window.speechSynthesis.speak(utter);
    });
  }

  sampleDrive(): SpeechDrive {
    if(this.activeMode==='native' && this.audioCtx){
      const ctx=this.audioCtx;
      // AudioContext.currentTime advances only with real audio rendering, even
      // when the avatar is not focused. Compensate for the small hardware buffer.
      const clock=Math.max(0,ctx.currentTime-Math.min(.04,ctx.baseLatency||0));
      let lowMid=0,highSib=0;
      if(this.analyser){this.analyser.getByteFrequencyData(this.freqBins);const bands=computeSpeechBandLevels(this.freqBins,ctx.sampleRate,this.analyser.fftSize);lowMid=bands.lowMid;highSib=bands.highSib;}
      return sampleNativeSpeech(this.scheduled,clock,lowMid,highSib);
    }
    if (!this.speaking) {
      return {
        speaking: false,
        pose: ARTICULATOR_POSES.SIL,
        energy: 0,
        lowMid: 0,
        highSib: 0,
      };
    }

    const elapsedSec = Math.max(0, (performance.now() - this.startedAtPerf) / 1000);
    const pose = sampleArticulatorPose(this.timeline, Math.min(elapsedSec, this.durationSec));

    if (this.activeMode === 'neural' && this.analyser && this.audioCtx) {
      this.analyser.getByteFrequencyData(this.freqBins);
      const bands = computeSpeechBandLevels(
        this.freqBins,
        this.audioCtx.sampleRate,
        this.analyser.fftSize
      );
      return {
        speaking: true,
        pose,
        energy: bands.energy,
        lowMid: bands.lowMid,
        highSib: bands.highSib,
      };
    }

    // Browser TTS mode: NO fake sinusoidal wobble — purely driven by exact word-boundary G2P poses!
    const withinWord = elapsedSec < this.durationSec;
    return {
      speaking: true,
      pose,
      energy: withinWord ? 1.0 : 0.0,
      lowMid: withinWord ? pose.jawDrop : 0.0,
      highSib: withinWord ? pose.lipSpread * 0.6 : 0.0,
    };
  }
}

