export type VisemeId =
  | 'SIL' // rest / silence
  | 'PP'  // P, B, M (firm bilabial seal)
  | 'FF'  // F, V, PH (lower lip tucked under upper incisors)
  | 'TH'  // TH (tongue tip between teeth)
  | 'DD'  // T, D, N (tongue tip taps alveolar ridge)
  | 'LL'  // L (high curved tongue tip behind upper teeth)
  | 'KK'  // K, G, NG (back tongue velar lift)
  | 'CH'  // CH, SH, J (puckered rounded fricative/affricate)
  | 'SS'  // S, Z (narrow wide hissing slit, teeth nearly closed)
  | 'RR'  // R, WR (rounded funnel + curled tongue)
  | 'AA'  // A, AH, AR, AU (open dropped mandible)
  | 'EE'  // EE, EA, I, E, Y (spread wide smiling vowel)
  | 'OO'; // OO, U, W, O, OA, OW (tight rounded O/U lip funnel)

/** Normalized anatomical articulator muscle targets for each viseme (0..1 unless noted). */
export interface ArticulatorPose {
  /** Mandible hinge drop: moves lower lip, lower teeth, and chin downward. */
  jawDrop: number;
  /** Risorius/zygomaticus pull: stretches lip corners horizontally. */
  lipSpread: number;
  /** Orbicularis oris purse: narrows & rounds lips forward into an O/W funnel. */
  lipRound: number;
  /** Firm vertical lip press sealing upper & lower lips together (M/B/P). */
  bilabialClose: number;
  /** Lower lip tucked slightly inward/upward beneath upper incisors (F/V). */
  lipTuck: number;
  /** Tongue tip elevation behind upper teeth (L/T/D/N) or protruding (TH). */
  tongueTip: number;
  /** 0..1 how far tongue tip peeks between the teeth (distinct on TH). */
  tongueProtrude: number;
  /** Back tongue dorsum lift (K/G/NG/R). */
  tongueBack: number;
  /** Upper lip lift exposing upper incisors cleanly. */
  upperLipRaise: number;
  /** Vertical gap between upper & lower teeth (independent of lip seal!). */
  teethGap: number;
}

export interface VisemeSegment {
  viseme: VisemeId;
  startSec: number;
  endSec: number;
}

export interface SpeechBandLevels {
  energy: number;
  lowMid: number;
  highSib: number;
}

export const ARTICULATOR_POSES: Record<VisemeId, ArticulatorPose> = {
  SIL: {
    jawDrop: 0.0,
    lipSpread: 0.0,
    lipRound: 0.0,
    bilabialClose: 0.0,
    lipTuck: 0.0,
    tongueTip: 0.0,
    tongueProtrude: 0.0,
    tongueBack: 0.0,
    upperLipRaise: 0.0,
    teethGap: 0.0,
  },
  PP: {
    jawDrop: 0.04,
    lipSpread: 0.0,
    lipRound: 0.08,
    bilabialClose: 1.0,
    lipTuck: 0.0,
    tongueTip: 0.0,
    tongueProtrude: 0.0,
    tongueBack: 0.0,
    upperLipRaise: 0.0,
    teethGap: 0.04,
  },
  FF: {
    jawDrop: 0.14,
    lipSpread: 0.25,
    lipRound: 0.0,
    bilabialClose: 0.0,
    lipTuck: 1.0,
    tongueTip: 0.0,
    tongueProtrude: 0.0,
    tongueBack: 0.0,
    upperLipRaise: 0.45,
    teethGap: 0.16,
  },
  TH: {
    jawDrop: 0.26,
    lipSpread: 0.20,
    lipRound: 0.0,
    bilabialClose: 0.0,
    lipTuck: 0.0,
    tongueTip: 1.0,
    tongueProtrude: 0.92,
    tongueBack: 0.0,
    upperLipRaise: 0.35,
    teethGap: 0.24,
  },
  DD: {
    jawDrop: 0.28,
    lipSpread: 0.22,
    lipRound: 0.0,
    bilabialClose: 0.0,
    lipTuck: 0.0,
    tongueTip: 0.92,
    tongueProtrude: 0.12,
    tongueBack: 0.0,
    upperLipRaise: 0.28,
    teethGap: 0.26,
  },
  LL: {
    jawDrop: 0.38,
    lipSpread: 0.28,
    lipRound: 0.0,
    bilabialClose: 0.0,
    lipTuck: 0.0,
    tongueTip: 1.0,
    tongueProtrude: 0.28,
    tongueBack: 0.15,
    upperLipRaise: 0.32,
    teethGap: 0.36,
  },
  KK: {
    jawDrop: 0.46,
    lipSpread: 0.10,
    lipRound: 0.10,
    bilabialClose: 0.0,
    lipTuck: 0.0,
    tongueTip: 0.05,
    tongueProtrude: 0.0,
    tongueBack: 0.95,
    upperLipRaise: 0.22,
    teethGap: 0.44,
  },
  CH: {
    jawDrop: 0.26,
    lipSpread: 0.0,
    lipRound: 0.72,
    bilabialClose: 0.0,
    lipTuck: 0.0,
    tongueTip: 0.65,
    tongueProtrude: 0.0,
    tongueBack: 0.45,
    upperLipRaise: 0.32,
    teethGap: 0.20,
  },
  SS: {
    jawDrop: 0.16,
    lipSpread: 0.56,
    lipRound: 0.0,
    bilabialClose: 0.0,
    lipTuck: 0.0,
    tongueTip: 0.48,
    tongueProtrude: 0.0,
    tongueBack: 0.2,
    upperLipRaise: 0.46,
    teethGap: 0.12,
  },
  RR: {
    jawDrop: 0.28,
    lipSpread: 0.0,
    lipRound: 0.66,
    bilabialClose: 0.0,
    lipTuck: 0.0,
    tongueTip: 0.55,
    tongueProtrude: 0.0,
    tongueBack: 0.85,
    upperLipRaise: 0.18,
    teethGap: 0.26,
  },
  AA: {
    jawDrop: 0.96,
    lipSpread: 0.18,
    lipRound: 0.06,
    bilabialClose: 0.0,
    lipTuck: 0.0,
    tongueTip: 0.0,
    tongueProtrude: 0.0,
    tongueBack: 0.18,
    upperLipRaise: 0.55,
    teethGap: 0.92,
  },
  EE: {
    jawDrop: 0.42,
    lipSpread: 0.94,
    lipRound: 0.0,
    bilabialClose: 0.0,
    lipTuck: 0.0,
    tongueTip: 0.22,
    tongueProtrude: 0.0,
    tongueBack: 0.32,
    upperLipRaise: 0.62,
    teethGap: 0.42,
  },
  OO: {
    jawDrop: 0.54,
    lipSpread: 0.0,
    lipRound: 1.0,
    bilabialClose: 0.0,
    lipTuck: 0.0,
    tongueTip: 0.0,
    tongueProtrude: 0.0,
    tongueBack: 0.72,
    upperLipRaise: 0.20,
    teethGap: 0.46,
  },
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Relative duration weight for real English phoneme timing (vowels hold longer than stops). */
const VISEME_WEIGHT: Record<VisemeId, number> = {
  SIL: 0.65,
  PP: 0.85,
  FF: 1.05,
  TH: 1.05,
  DD: 0.68,
  LL: 0.92,
  KK: 0.72,
  CH: 1.1,
  SS: 1.02,
  RR: 0.95,
  AA: 2.35,
  EE: 2.05,
  OO: 2.25,
};

/**
 * Convert a single English word into realistic phonetic visemes using digraph,
 * silent-letter, and consonant/vowel rules (e.g. "phone" -> FF OO DD, "think" -> TH EE KK).
 */
export function wordToVisemes(rawWord: string): VisemeId[] {
  const clean = rawWord.toLowerCase().replace(/[^a-z']/g, '');
  if (!clean) return [];

  // Strip silent trailing "e" in multi-letter words (make, love, phone, smile, etc.)
  // except short words ("be", "me", "we", "he", "the", "she")
  let w = clean;
  if (
    w.length >= 4 &&
    w.endsWith('e') &&
    !/[aeiouy]e$/.test(w) &&
    !/(the|she|le)$/.test(w)
  ) {
    w = w.slice(0, -1);
  }

  const out: VisemeId[] = [];
  const push = (v: VisemeId) => {
    // Collapse identical adjacent phonemes (e.g. double consonants "hello" -> single LL)
    if (out[out.length - 1] !== v) out.push(v);
  };

  for (let i = 0; i < w.length; i++) {
    const c = w[i];
    const n = w[i + 1] ?? '';
    const n2 = w[i + 2] ?? '';
    const pair = c + n;
    const triple = c + n + n2;

    // Common 3-letter phonetic patterns
    if (triple === 'tch') {
      push('CH');
      i += 2;
      continue;
    }
    if (triple === 'igh') {
      push('AA');
      push('EE');
      i += 2;
      continue;
    }
    if (triple === 'sch') {
      push('SS');
      push('KK');
      i += 2;
      continue;
    }
    if (triple === 'tion' || triple === 'sion') {
      push('CH');
      push('AA');
      push('DD');
      i += 3;
      continue;
    }

    // Silent consonant pairs
    if (i === 0 && (pair === 'kn' || pair === 'gn')) {
      push('DD');
      i++;
      continue;
    }
    if (i === 0 && pair === 'wr') {
      push('RR');
      i++;
      continue;
    }
    if (pair === 'mb' && i + 2 >= w.length) {
      push('PP');
      i++;
      continue;
    }
    if (pair === 'gh') {
      // "laugh", "tough", "enough" vs silent "night", "though"
      if (i + 2 >= w.length && (w[i - 1] === 'u' || w[i - 1] === 'o')) {
        push('FF');
      }
      i++;
      continue;
    }

    // Consonant digraphs
    if (pair === 'ph') { push('FF'); i++; continue; }
    if (pair === 'th') { push('TH'); i++; continue; }
    if (pair === 'sh' || pair === 'ch' || pair === 'zh' || pair === 'dg') { push('CH'); i++; continue; }
    if (pair === 'ng' || pair === 'ck') { push('KK'); i++; continue; }
    if (pair === 'wh') { push('OO'); i++; continue; }
    if (pair === 'qu') { push('KK'); push('OO'); i++; continue; }

    // Vowel digraphs & diphthongs
    if (pair === 'oo' || pair === 'ou' || pair === 'ow' || pair === 'oa' || pair === 'oe' || pair === 'ue' || pair === 'ew') {
      if (pair === 'ow' || pair === 'ou') {
        push('AA');
        push('OO');
      } else {
        push('OO');
      }
      i++;
      continue;
    }
    if (pair === 'ee' || pair === 'ea' || pair === 'ie' || pair === 'ei' || pair === 'ey') {
      push('EE');
      i++;
      continue;
    }
    if (pair === 'ai' || pair === 'ay') {
      push('AA');
      push('EE');
      i++;
      continue;
    }
    if (pair === 'oi' || pair === 'oy') {
      push('OO');
      push('EE');
      i++;
      continue;
    }
    if (pair === 'au' || pair === 'aw') {
      push('AA');
      i++;
      continue;
    }
    if (pair === 'ar') { push('AA'); push('RR'); i++; continue; }
    if (pair === 'er' || pair === 'ir' || pair === 'ur') { push('RR'); i++; continue; }
    if (pair === 'or') { push('OO'); push('RR'); i++; continue; }

    // Single letters
    if (c === 'p' || c === 'b' || c === 'm') push('PP');
    else if (c === 'f' || c === 'v') push('FF');
    else if (c === 't' || c === 'd' || c === 'n') push('DD');
    else if (c === 'l') push('LL');
    else if (c === 'k' || c === 'g' || c === 'x') push('KK');
    else if (c === 'c') push(n === 'e' || n === 'i' || n === 'y' ? 'SS' : 'KK');
    else if (c === 'j') push('CH');
    else if (c === 's' || c === 'z') push('SS');
    else if (c === 'r') push('RR');
    else if (c === 'w') push('OO');
    else if (c === 'o' || c === 'u') push('OO');
    else if (c === 'e' || c === 'y') push('EE');
    else if (c === 'i') {
      // Long "i" feel in short open syllables or before silent e
      push('AA');
      if (n !== 'n' && n !== 't' && n !== 's') push('EE');
    } else if (c === 'a') push('AA');
    else if (c === 'h') push('AA');
  }

  return out;
}

/** Build a monotonic timed viseme sequence for a SINGLE spoken word (locked to onboundary!). */
export function buildWordTimeline(word: string, durationSec: number): VisemeSegment[] {
  const safeDur = Math.max(0.14, durationSec);
  const visemes = wordToVisemes(word);
  if (visemes.length === 0) {
    return [{ viseme: 'SIL', startSec: 0, endSec: safeDur }];
  }

  const totalWeight = visemes.reduce((acc, v) => acc + VISEME_WEIGHT[v], 0) || 1;
  let cursor = 0;
  return visemes.map((viseme, idx) => {
    const dur = (VISEME_WEIGHT[viseme] / totalWeight) * safeDur;
    const startSec = cursor;
    const endSec = idx === visemes.length - 1 ? safeDur : cursor + dur;
    cursor = endSec;
    return { viseme, startSec, endSec };
  });
}

/** Build a monotonic timed viseme sequence for a complete sentence/phrase (for Neural WAV sync). */
export function buildVisemeTimeline(text: string, durationSec: number): VisemeSegment[] {
  const safeDur = Math.max(0.2, durationSec);
  const parts = text.match(/[A-Za-z']+|[.,!?;:]+|\s+/g) ?? [];
  const raw: Array<{ viseme: VisemeId; weight: number }> = [];

  for (const part of parts) {
    if (/[.,!?;:]/.test(part)) {
      raw.push({ viseme: 'SIL', weight: /[.!?]/.test(part) ? 3.2 : 1.8 });
    } else if (/^\s+$/.test(part)) {
      raw.push({ viseme: 'SIL', weight: 0.45 });
    } else {
      const vs = wordToVisemes(part);
      for (const v of vs) {
        raw.push({ viseme: v, weight: VISEME_WEIGHT[v] });
      }
    }
  }

  if (raw.length === 0) {
    return [{ viseme: 'SIL', startSec: 0, endSec: safeDur }];
  }
  raw.push({ viseme: 'SIL', weight: 0.7 });

  const totalWeight = raw.reduce((acc, t) => acc + t.weight, 0) || 1;
  let cursor = 0;
  return raw.map((tok, idx) => {
    const segDur = (tok.weight / totalWeight) * safeDur;
    const startSec = cursor;
    const endSec = idx === raw.length - 1 ? safeDur : cursor + segDur;
    cursor = endSec;
    return { viseme: tok.viseme, startSec, endSec };
  });
}

/** Sample smoothly blended anatomical articulator targets at playback timeSec. */
export function sampleArticulatorPose(
  timeline: VisemeSegment[],
  timeSec: number
): ArticulatorPose {
  if (timeline.length === 0) return { ...ARTICULATOR_POSES.SIL };
  if (timeSec <= timeline[0].startSec) return { ...ARTICULATOR_POSES[timeline[0].viseme] };
  const last = timeline[timeline.length - 1];
  if (timeSec >= last.endSec) return { ...ARTICULATOR_POSES[last.viseme] };

  let idx = 0;
  for (let i = 0; i < timeline.length; i++) {
    if (timeSec >= timeline[i].startSec && timeSec < timeline[i].endSec) {
      idx = i;
      break;
    }
  }

  const cur = timeline[idx];
  const next = timeline[Math.min(timeline.length - 1, idx + 1)];
  const curP = ARTICULATOR_POSES[cur.viseme];
  const nextP = ARTICULATOR_POSES[next.viseme];

  const segLen = Math.max(0.001, cur.endSec - cur.startSec);
  const t = clamp((timeSec - cur.startSec) / segLen, 0, 1);
  // Anticipatory human coarticulation: begin transitioning smoothly over the final 42% of the phoneme
  const rawBlend = clamp((t - 0.58) / 0.42, 0, 1);
  const b = rawBlend * rawBlend * (3 - 2 * rawBlend);

  return {
    jawDrop: lerp(curP.jawDrop, nextP.jawDrop, b),
    lipSpread: lerp(curP.lipSpread, nextP.lipSpread, b),
    lipRound: lerp(curP.lipRound, nextP.lipRound, b),
    bilabialClose: lerp(curP.bilabialClose, nextP.bilabialClose, b),
    lipTuck: lerp(curP.lipTuck, nextP.lipTuck, b),
    tongueTip: lerp(curP.tongueTip, nextP.tongueTip, b),
    tongueProtrude: lerp(curP.tongueProtrude, nextP.tongueProtrude, b),
    tongueBack: lerp(curP.tongueBack, nextP.tongueBack, b),
    upperLipRaise: lerp(curP.upperLipRaise, nextP.upperLipRaise, b),
    teethGap: lerp(curP.teethGap, nextP.teethGap, b),
  };
}

/** Extract real vocal formant & RMS bands from Web Audio AnalyserNode FFT bins. */
export function computeSpeechBandLevels(
  freqData: Uint8Array,
  sampleRate: number,
  fftSize: number
): SpeechBandLevels {
  if (freqData.length === 0 || sampleRate <= 0 || fftSize <= 0) {
    return { energy: 0, lowMid: 0, highSib: 0 };
  }
  const hzPerBin = sampleRate / fftSize;
  let totalSum = 0;
  let lowMidSum = 0;
  let lowMidCount = 0;
  let highSum = 0;
  let highCount = 0;

  for (let i = 0; i < freqData.length; i++) {
    const val = freqData[i] / 255;
    const hz = i * hzPerBin;
    totalSum += val * val;
    if (hz >= 140 && hz <= 1350) {
      lowMidSum += val;
      lowMidCount++;
    } else if (hz >= 2600 && hz <= 7200) {
      highSum += val;
      highCount++;
    }
  }

  const rms = Math.sqrt(totalSum / freqData.length);
  const lowAvg = lowMidCount > 0 ? lowMidSum / lowMidCount : 0;
  const highAvg = highCount > 0 ? highSum / highCount : 0;

  return {
    energy: clamp((rms - 0.025) * 3.1, 0, 1),
    lowMid: clamp((lowAvg - 0.03) * 2.5, 0, 1),
    highSib: clamp((highAvg - 0.02) * 3.0, 0, 1),
  };
}
