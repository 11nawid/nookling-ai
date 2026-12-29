import { useCallback, useEffect, useRef, useState } from 'react';
import { createCanvasGrainDataUrl } from '../art/brushes';
import { CharacterId, getCharacterMeta } from '../art/characters';
import { buildPortraitAssets } from '../art/layers';
import {
  EXPRESSIONS,
  Expression,
  RigState,
  classifyHitZone,
  createInitialRig,
  cycleExpression,
  setExpression,
  stepRig,
  triggerBlink,
  triggerEyeFlinch,
  triggerGasp,
} from '../art/math';
import { renderPortraitFrame } from '../art/renderer';
import { renderSceneCharacterFrame, disposeSceneCharacterFrame } from '../art/sceneCharacters';
import { SpeechLipSyncController, VoiceEngine } from '../art/speech';
import PortraitControls from './PortraitControls';
import DesktopControls from './DesktopControls';
import { IS_DESKTOP, desktopWindow, initialCharacter, installDesktopPointer, showAvatar, resizeAvatar } from '../desktop/bridge';
import {settings,subscribeSettings,GraphicsGovernor,graphicsPlan} from '../desktop/graphics';
import {reportTelemetry,setVoiceLatency} from '../desktop/telemetry';
import { available, subscribeEdition } from '../desktop/edition';
import { selectedVoice } from '../desktop/voicePreference';

import { CompanionMind } from '../desktop/companionMind';

const STARTING_CHARACTER = initialCharacter();

export default function LivingPortrait() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const grainRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<RigState | null>(null);
  const speechRef = useRef<SpeechLipSyncController | null>(null);
  const characterIdRef = useRef<CharacterId>(STARTING_CHARACTER);
  const mind = useRef(new CompanionMind());
  const holdUntil = useRef(0);
  const nearAvatar = useRef(false);
  const pausedRef = useRef(false);
  const dirtyRef = useRef(true);
  const [paused, setPaused] = useState(false);

  const [characterId, setCharacterId] = useState<CharacterId>(STARTING_CHARACTER);
  const [expression, setExpressionState] = useState<Expression>(getCharacterMeta(STARTING_CHARACTER).defaultExpression);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isLoadingSpeech, setIsLoadingSpeech] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  // Default to Free Unlimited browser voice so the user never hits API limits!
  const [engine, setEngine] = useState<VoiceEngine>(IS_DESKTOP ? 'native' : 'browser');
  const [voice, setVoice] = useState<string>('Kore');

  const handleSelectCharacter = useCallback((nextId: CharacterId) => {
    if (!available(nextId)||getCharacterMeta(nextId).id!==nextId||nextId===characterIdRef.current) return;
    speechRef.current?.stop();
    setIsSpeaking(false);
    setIsLoadingSpeech(false);
    dirtyRef.current = true;
    if (IS_DESKTOP) localStorage.setItem('avatar.character', nextId);
    mind.current = new CompanionMind();
    holdUntil.current = 0;
    characterIdRef.current = nextId;
    setCharacterId(nextId);
    const meta = getCharacterMeta(nextId);
    setExpressionState(meta.defaultExpression);
    setVoice(meta.defaultVoice);
    if (rigRef.current) {
      const rig = rigRef.current;
      rig.blink.phase = 'open';
      rig.blink.amount = 0;
      rig.blink.timer = 0;
      rig.blink.nextBlinkIn = 2.6;
      rig.blink.pendingDoubleBlink = false;
      rig.leftWink = 0;
      rig.rightWink = 0;
      setExpression(rig, meta.defaultExpression);
      triggerGasp(rig, 0.3);
    }
    if (containerRef.current) {
      containerRef.current.dataset.character = nextId;
      containerRef.current.dataset.expression = meta.defaultExpression;
      containerRef.current.dataset.blink = '0.00';
    }
  }, []);

  useEffect(()=>subscribeEdition(()=>{speechRef.current?.stop();if(!available(characterIdRef.current)) handleSelectCharacter("cobalt");}),[handleSelectCharacter]);

  const handleSelectExpression = useCallback((next: Expression) => {
    holdUntil.current = performance.now() + 14000;
    dirtyRef.current = true;
    pausedRef.current = false;
    setPaused(false);
    setExpressionState(next);
    if (rigRef.current) setExpression(rigRef.current, next);
  }, []);

  const handleStopSpeech = useCallback(() => {
    dirtyRef.current = true;
    speechRef.current?.stop();
    setIsSpeaking(false);
    setIsLoadingSpeech(false);
  }, []);

  const handleSpeak = useCallback(
    async (text: string, overrideEngine?: VoiceEngine) => {
      const ctrl = speechRef.current;
      if (!ctrl) return;
      const useEngine = overrideEngine ?? engine;
      const meta = getCharacterMeta(characterIdRef.current);
      setSpeechError(null);
      const requestedAt=performance.now();
      setIsLoadingSpeech(useEngine !== 'browser');
      try {
        await ctrl.speak({
          text,
          emotion: rigRef.current?.expression ?? expression,
          voice: useEngine === 'native' ? selectedVoice(meta.id) : voice,
          engine: useEngine,
          pitchScale: meta.pitchScale,
          rateScale: meta.rateScale,
          onStart: () => {
            setVoiceLatency(performance.now()-requestedAt);
            setIsLoadingSpeech(false);
            setIsSpeaking(true);
          },
          onEnd: () => {
            setIsLoadingSpeech(false);
            setIsSpeaking(false);
          },
        });
      } catch (err: unknown) {
        setIsLoadingSpeech(false);
        setIsSpeaking(false);
        const msg = err instanceof Error ? err.message : 'Could not speak right now.';
        setSpeechError(msg);
      }
    },
    [engine, expression, voice]
  );

  const handleSpeakStream = useCallback(async (phrases: AsyncIterable<string>) => {
    const ctrl = speechRef.current;
    if (!ctrl) return;
    const meta = getCharacterMeta(characterIdRef.current);
    setSpeechError(null); setIsLoadingSpeech(true); const requestedAt=performance.now();
    try {
      await ctrl.speakNativeStream(phrases, {
        voice: selectedVoice(meta.id), emotion: rigRef.current?.expression ?? meta.defaultExpression,
        onStart: () => { setVoiceLatency(performance.now()-requestedAt); setIsLoadingSpeech(false); setIsSpeaking(true); },
        onEnd: () => { setIsLoadingSpeech(false); setIsSpeaking(false); },
        onFallback: reason => setSpeechError('Local voice unavailable; using system speech. ' + reason),
      });
    } catch (error) {
      setIsLoadingSpeech(false); setIsSpeaking(false);
      setSpeechError(error instanceof Error ? error.message : String(error));
      throw error;
    }
  }, []);

  const handleQueueWord = useCallback(
    (chunk: string, overrideEngine?: VoiceEngine) => {
      const ctrl = speechRef.current;
      if (!ctrl || !chunk.trim()) return;
      const useEngine = overrideEngine ?? engine;
      const meta = getCharacterMeta(characterIdRef.current);
      setSpeechError(null);
      ctrl.enqueue({
        text: chunk,
        emotion: rigRef.current?.expression ?? expression,
        voice: useEngine === 'native' ? selectedVoice(meta.id) : voice,
        engine: useEngine,
        pitchScale: meta.pitchScale,
        rateScale: meta.rateScale,
        onStart: () => {
          setIsLoadingSpeech(false);
          setIsSpeaking(true);
        },
        onEnd: () => {
          setIsLoadingSpeech(false);
          setIsSpeaking(false);
        },
        onError: (err) => {
          setIsLoadingSpeech(false);
          setIsSpeaking(false);
          setSpeechError(err.message);
        },
      });
    },
    [engine, expression, voice]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d', { alpha: IS_DESKTOP });
    if (!ctx) return;

    const assets = buildPortraitAssets(!IS_DESKTOP);
    const rig = createInitialRig(20261225);
    setExpression(rig, getCharacterMeta(STARTING_CHARACTER).defaultExpression);
    const speech = new SpeechLipSyncController();
    rigRef.current = rig;
    speechRef.current = speech;

    if (grainRef.current && !IS_DESKTOP) {
      grainRef.current.style.backgroundImage = `url(${createCanvasGrainDataUrl(200)})`;
    }

    const pointer = {
      normX: 0,
      normY: 0,
      localX: 0,
      localY: 0,
      active: false,
    };

    let viewportW = window.innerWidth;
    let viewportH = window.innerHeight;
    let lastTransform = { centerX: viewportW * 0.5, centerY: viewportH * 0.51, scale: 1 };
    let systemReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let reducedMotion=systemReduced||settings().reducedMotion;
    const governor=new GraphicsGovernor();
    let graphics=settings();
    const tier=()=>governor.get(graphics.graphics);
    let frames=0,frameTotal=0,reportAt=performance.now();

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMotionPrefChange = (e: MediaQueryListEvent) => {
      systemReduced=e.matches;reducedMotion=systemReduced||graphics.reducedMotion;dirtyRef.current=true;
    };
    mediaQuery.addEventListener('change', onMotionPrefChange);

    const updateCanvasSize = () => {
      const rect = container.getBoundingClientRect();
      viewportW = Math.max(1, rect.width || window.innerWidth);
      viewportH = Math.max(1, rect.height || window.innerHeight);
      const plan=graphicsPlan(tier(),characterIdRef.current==="deepface",true);
      const dpr = IS_DESKTOP?Math.min(window.devicePixelRatio || 1,plan.scale):Math.min(window.devicePixelRatio||1,2);
      rig.renderDensity=plan.headDensity;
      canvas.width = Math.round(viewportW * dpr);
      canvas.height = Math.round(viewportH * dpr);
      canvas.style.width = `${viewportW}px`;
      canvas.style.height = `${viewportH}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      dirtyRef.current = true;
    };

    updateCanvasSize();
    const unsubscribeGraphics=subscribeSettings(()=>{
      graphics=settings();reducedMotion=systemReduced||graphics.reducedMotion;updateCanvasSize();
    });
    const onSettingsRestored=(e:StorageEvent)=>{if(e.key==='avatar.character'){const id=initialCharacter();if(id!==characterIdRef.current)handleSelectCharacter(id);}if(e.key==='avatar.size'&&IS_DESKTOP){const size=Number(localStorage.getItem('avatar.size'));if([.75,1,1.25].includes(size))void resizeAvatar(size).catch(console.warn);}};
    window.addEventListener('storage',onSettingsRestored);

    const updatePointerFromClient = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const px = clientX - rect.left;
      const py = clientY - rect.top;
      pointer.normX = (px - rect.width * 0.5) / Math.max(1, rect.width * 0.5);
      pointer.normY = (py - rect.height * 0.5) / Math.max(1, rect.height * 0.5);
      pointer.localX = (px - lastTransform.centerX) / Math.max(0.01, lastTransform.scale);
      pointer.localY = (py - lastTransform.centerY) / Math.max(0.01, lastTransform.scale);
      pointer.active = true;
    };

    let dragStart: {x:number;y:number}|null=null;
    const onPointerMove = (e: PointerEvent) => {
      if (IS_DESKTOP && dragStart && (e.buttons & 1) && Math.hypot(e.screenX-dragStart.x,e.screenY-dragStart.y)>5) {dragStart=null;void desktopWindow().startDragging().catch(err=>setSpeechError(String(err)));}
      if (!e.buttons) dragStart=null;
      updatePointerFromClient(e.clientX, e.clientY);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      mind.current.tap();
      dirtyRef.current = true;
      if (IS_DESKTOP) dragStart={x:e.screenX,y:e.screenY};
      updatePointerFromClient(e.clientX, e.clientY);
      const zone = classifyHitZone(pointer.localX, pointer.localY);
      if (zone === 'left-eye') {
        triggerEyeFlinch(rig, 'left');
      } else if (zone === 'right-eye') {
        triggerEyeFlinch(rig, 'right');
      } else if (zone === 'mouth' || zone === 'nose') {
        triggerGasp(rig, 0.9);
      } else if (zone === 'hair') {
        for (const s of rig.hairStrands) {
          const dist = Math.hypot(pointer.localX - s.anchorX, pointer.localY - s.anchorY);
          if (dist < 240) {
            const push = pointer.localX < s.anchorX ? 1 : -1;
            s.angularVelocity += push * 2.1 * (1 - dist / 240);
          }
        }
      } else {
        triggerBlink(rig, false);
        triggerGasp(rig, 0.35);
      }
    };

    const onDoubleClick = () => {
      if (IS_DESKTOP) { window.dispatchEvent(new Event('avatar-composer')); return; }
      dirtyRef.current = true;
      const next = cycleExpression(rig);
      setExpressionState(next);
      triggerGasp(rig, 0.45);
    };

    const onPointerLeave = () => {
      pointer.active = false;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      dirtyRef.current = true;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space') {
        e.preventDefault();
        triggerBlink(rig, e.repeat);
      } else if (e.key === 'e' || e.key === 'E') {
        const next = cycleExpression(rig);
        setExpressionState(next);
      } else if (e.key === 'r' || e.key === 'R') {
        pointer.active = false;
        pointer.normX = 0;
        pointer.normY = 0;
        pointer.localX = 0;
        pointer.localY = 0;
        setExpression(rig, 'wonder');
        setExpressionState('wonder');
      } else if (e.key >= '1' && e.key <= '9') {
        const idx = parseInt(e.key, 10) - 1;
        if (idx < EXPRESSIONS.length) {
          setExpression(rig, EXPRESSIONS[idx]);
          setExpressionState(EXPRESSIONS[idx]);
        }
      }
    };

    const resizeObserver = new ResizeObserver(() => updateCanvasSize());
    resizeObserver.observe(container);
    window.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('dblclick', onDoubleClick);
    window.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('keydown', onKeyDown);
    const stopDesktopPointer = IS_DESKTOP
      ? installDesktopPointer(canvas, (x, y, over) => {
          updatePointerFromClient(x, y);
          nearAvatar.current = over;
        })
      : () => {};

    let rafId = 0;
    let lastTime = performance.now();
    let attrTick = 0;

    const drawActiveCharacter = () => {
      const activeId = characterIdRef.current;
      if (activeId === 'cobalt') {
        return renderPortraitFrame(ctx, viewportW, viewportH, assets, rig, IS_DESKTOP, IS_DESKTOP && !reducedMotion);
      }
      return renderSceneCharacterFrame(ctx, viewportW, viewportH, activeId, rig, IS_DESKTOP, IS_DESKTOP && !reducedMotion);
    };

    lastTransform = drawActiveCharacter();
    if (IS_DESKTOP) void showAvatar().catch(err => setSpeechError(String(err)));

    let sleeping = false;
    let lastDraw = 0;
    let wasSpeaking = false;
    let settleUntil = 0;
    const frame = (now: number) => {
      if (sleeping) return;
      rafId = requestAnimationFrame(frame);
      const speaking = speech.isSpeaking();
      if (wasSpeaking && !speaking) settleUntil = now + 350;
      wasSpeaking = speaking;
      if (IS_DESKTOP && (document.hidden || (!dirtyRef.current && pausedRef.current && !speaking && now > settleUntil))) {
        lastTime = now;
        return;
      }
        const plan=graphicsPlan(tier(),characterIdRef.current==='deepface',nearAvatar.current||speaking);
        if (IS_DESKTOP && !dirtyRef.current && now-lastDraw+1.5<1000/plan.fps)return;
      lastDraw = now;
      dirtyRef.current = false;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (IS_DESKTOP && !pausedRef.current && !speaking && now > holdUntil.current) {
        const mood = mind.current.step(dt, nearAvatar.current, characterIdRef.current);
        if (mood && mood !== rig.expression) { setExpression(rig, mood); setExpressionState(mood); }
      }
      const speechDrive = speech.sampleDrive();
      rig.renderDensity=plan.headDensity;rig.motionReduced=reducedMotion;
      stepRig(
        rig,
        {
          pointerNormX: pointer.normX,
          pointerNormY: pointer.normY,
          pointerLocalX: pointer.localX,
          pointerLocalY: pointer.localY,
          pointerActive: pointer.active&&graphics.trackPointer,
          reducedMotion,
          speech: speechDrive,
        },
        dt
      );

      const renderStart=performance.now();
      lastTransform = drawActiveCharacter();
      const renderMs=performance.now()-renderStart;
      if(graphics.graphics==='auto'&&governor.observe(renderMs,now,characterIdRef.current==='deepface'))updateCanvasSize();
      frames++;frameTotal+=renderMs;
      if(now-reportAt>=1000){
        reportTelemetry({fps:Math.round(frames*1000/(now-reportAt)),frameMs:Math.round(frameTotal/Math.max(1,frames)*10)/10,backend:characterIdRef.current==='deepface'?(canvas.dataset.renderer||'initializing'):'Canvas 2D',character:characterIdRef.current,tier:tier()});
        frames=0;frameTotal=0;reportAt=now;
      }
      attrTick += dt;
      if (attrTick >= 0.1) {
        attrTick = 0;
        container.dataset.character = characterIdRef.current;
        container.dataset.expression = rig.expression;
        container.dataset.blink = rig.blink.amount.toFixed(2);
        container.dataset.yaw = rig.yaw.toFixed(2);
        container.dataset.gazeX = ((rig.leftGaze.x + rig.rightGaze.x) * 0.5).toFixed(2);
        container.dataset.mouthOpen = rig.mouthOpen.toFixed(2);
        container.dataset.speaking = rig.isSpeaking ? 'true' : 'false';
      }

    };

    rafId = requestAnimationFrame(frame);
    const sleep = () => { sleeping = true; cancelAnimationFrame(rafId); speech.stop(); };
    const wake = () => { sleeping = false; dirtyRef.current = true; lastTime = performance.now(); cancelAnimationFrame(rafId); rafId = requestAnimationFrame(frame); };
    window.addEventListener('avatar-sleep', sleep);
    window.addEventListener('avatar-wake', wake);

    return () => {
      cancelAnimationFrame(rafId);
      disposeSceneCharacterFrame(ctx);
      speech.stop();
      stopDesktopPointer();
      window.removeEventListener('avatar-sleep', sleep);
      window.removeEventListener('avatar-wake', wake);
      resizeObserver.disconnect(); unsubscribeGraphics();window.removeEventListener("storage",onSettingsRestored);
      mediaQuery.removeEventListener('change', onMotionPrefChange);
      window.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('dblclick', onDoubleClick);
      window.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const activeMeta = getCharacterMeta(characterId);

  return (
    <div
      ref={containerRef}
      data-testid="living-portrait-stage"
      data-character={characterId}
      data-expression="wonder"
      data-blink="0.00"
      data-yaw="0.00"
      data-gaze-x="0.00"
      data-mouth-open="0.30"
      data-speaking="false"
      style={{ backgroundColor: IS_DESKTOP ? 'transparent' : activeMeta.stageBgHex }}
      className="relative h-screen w-screen overflow-hidden"
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`Interactive full-screen painterly character portrait of ${activeMeta.name} with real-time eye tracking, blinking, 15 expressive emotions, breathing, spring-physics hair, and real-time text-to-speech lip sync.`}
        data-testid="living-portrait-canvas"
        tabIndex={0}
        className="block h-full w-full cursor-default outline-none"
      />
      {!IS_DESKTOP && <div
        ref={grainRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-25"
      />}
      {IS_DESKTOP ? <DesktopControls
        characterId={characterId}
        expression={expression}
        paused={paused}
        isSpeaking={isSpeaking}
        isLoading={isLoadingSpeech}
        error={speechError}
        onCharacter={handleSelectCharacter}
        onExpression={handleSelectExpression}
        onPause={() => { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current); dirtyRef.current = true; }}
        onSpeak={text => handleSpeak(text, 'native')}
        onSpeakStream={handleSpeakStream}
        onStop={handleStopSpeech}
      /> : <PortraitControls
        characterId={characterId}
        expression={expression}
        isSpeaking={isSpeaking}
        isLoadingSpeech={isLoadingSpeech}
        speechError={speechError}
        engine={engine}
        voice={voice}
        onSelectCharacter={handleSelectCharacter}
        onSelectExpression={handleSelectExpression}
        onEngineChange={(next) => {
          setEngine(next);
          setSpeechError(null);
        }}
        onVoiceChange={setVoice}
        onSpeak={handleSpeak}
        onQueueWord={handleQueueWord}
        onStopSpeech={handleStopSpeech}
      />}
    </div>
  );
}

