import { ARTICULATOR_POSES, ArticulatorPose } from './lipsync';

export type Expression =
  | 'wonder'
  | 'happy'
  | 'laugh'
  | 'sad'
  | 'cry'
  | 'angry'
  | 'surprised'
  | 'shy'
  | 'excited'
  | 'sleepy'
  | 'thinking'
  | 'confused'
  | 'smirk'
  | 'shocked'
  | 'love';

export type HitZone =
  | 'left-eye'
  | 'right-eye'
  | 'mouth'
  | 'nose'
  | 'hair'
  | 'cheek'
  | 'background';

export interface Vec2 {
  x: number;
  y: number;
}

export interface HairStrandState {
  angle: number;
  angularVelocity: number;
  restAngle: number;
  stiffness: number;
  damping: number;
  windFactor: number;
  phase: number;
  anchorX: number;
  anchorY: number;
}

export interface BlinkState {
  amount: number;
  phase: 'open' | 'closing' | 'hold' | 'opening';
  timer: number;
  nextBlinkIn: number;
  pendingDoubleBlink: boolean;
}

export interface TearDrop {
  side: -1 | 1;
  /** Offset relative to eye lower lid center */
  x: number;
  y: number;
  vy: number;
  size: number;
  alpha: number;
  active: boolean;
}

export interface ExpressionTarget {
  lidOpenness: number; // 0.35..1.25
  /** 0..1 happy crinkled crescent squint from bottom lid (laugh / happy / love) */
  happySquint: number;
  /** 0..1 watery glistening lower eyelid sheen (sad / cry / laugh) */
  tearLevel: number;
  /** 0..1 angry brow-bridge tension & shadow crease */
  angerLevel: number;
  /** 0..1 love warmth glow & floating coral hearts */
  loveLevel: number;
  browLiftL: number; // -20..+24
  browLiftR: number;
  browTiltL: number; // positive = inner raised (sad/wonder), negative = inner furrowed (angry)
  browTiltR: number;
  mouthOpen: number; // 0..1
  mouthWidth: number; // 0.72..1.30
  mouthCurve: number; // -0.9..+1.0 (negative = frown/sob, positive = smile/laugh)
  mouthSkew: number; // -1..+1 horizontal asymmetry (smirk / thinking / confused)
  mouthRound: number; // 0..1 pucker roundness (shocked / surprised / O)
  teethShow: number; // 0..1 teeth visibility
  pupilScale: number; // 0.56..1.30
  blushBoost: number; // 0..1
  gazeBiasX: number; // subtle emotional look offset
  gazeBiasY: number;
  headRollBias: number; // radians
  headPitchBias: number;
}

export interface SpeechDrive {
  speaking: boolean;
  /** Anatomical articulator muscle targets derived from real G2P word timing */
  pose: ArticulatorPose;
  /** Real-time audio FFT loudness 0..1 (1.0 when locked to browser word boundary) */
  energy: number;
  /** Real-time low-mid vocal formant energy 0..1 */
  lowMid: number;
  /** Real-time high-frequency sibilance 0..1 */
  highSib: number;
}

export interface ArticulatorSpring {
  pos: ArticulatorPose;
  vel: ArticulatorPose;
}

export interface RigState {
  time: number;
  renderDensity?:number;
  motionReduced?:boolean;
  expression: Expression;
  expressionBlend: ExpressionTarget;
  pointerNorm: Vec2;
  pointerLocal: Vec2;
  pointerVel: Vec2;
  pointerActive: boolean;
  idleTimer: number;
  // Smooth head pose
  yaw: number;
  pitch: number;
  roll: number;
  yawVel: number;
  pitchVel: number;
  // Eye tracking
  leftGaze: Vec2;
  rightGaze: Vec2;
  saccadeOffset: Vec2;
  saccadeTimer: number;
  // Pupils & eyelids
  pupilScale: number;
  blink: BlinkState;
  leftWink: number;
  rightWink: number;
  // Breathing & mouth
  breathPhase: number;
  mouthOpen: number;
  mouthWidth: number;
  mouthCurve: number;
  mouthSkew: number;
  mouthRound: number;
  mouthLipTuck: number;
  mouthTeeth: number;
  /** Real 2nd-order spring-simulated anatomical articulators */
  articulators: ArticulatorSpring;
  surprisePulse: number;
  // Dynamic kinetic offset (laugh bounce / cry sniffle / angry tremble)
  emotionOffsetX: number;
  emotionOffsetY: number;
  // Hair & tear simulations
  hairStrands: HairStrandState[];
  tears: TearDrop[];
  tearSpawnTimer: number;
  // Speaking status
  isSpeaking: boolean;
  speechEnergy: number;
  rngState: number;
}

export interface RigInput {
  pointerNormX: number;
  pointerNormY: number;
  pointerLocalX: number;
  pointerLocalY: number;
  pointerActive: boolean;
  reducedMotion?: boolean;
  speech?: SpeechDrive;
}

export interface ExpressionMeta {
  id: Expression;
  label: string;
}

export const EXPRESSIONS: readonly Expression[] = [
  'wonder',
  'happy',
  'laugh',
  'sad',
  'cry',
  'angry',
  'surprised',
  'shy',
  'excited',
  'sleepy',
  'thinking',
  'confused',
  'smirk',
  'shocked',
  'love',
] as const;

export const EXPRESSION_META: readonly ExpressionMeta[] = [
  { id: 'wonder', label: 'Wonder' },
  { id: 'happy', label: 'Happy' },
  { id: 'laugh', label: 'Laugh' },
  { id: 'sad', label: 'Sad' },
  { id: 'cry', label: 'Cry' },
  { id: 'angry', label: 'Angry' },
  { id: 'surprised', label: 'Surprised' },
  { id: 'shy', label: 'Shy' },
  { id: 'excited', label: 'Excited' },
  { id: 'sleepy', label: 'Sleepy' },
  { id: 'thinking', label: 'Thinking' },
  { id: 'confused', label: 'Confused' },
  { id: 'smirk', label: 'Smirk' },
  { id: 'shocked', label: 'Shocked' },
  { id: 'love', label: 'Love' },
] as const;

export const EXPRESSION_TARGETS: Record<Expression, ExpressionTarget> = {
  wonder: {
    lidOpenness: 1.0,
    happySquint: 0.0,
    tearLevel: 0.0,
    angerLevel: 0.0,
    loveLevel: 0.0,
    browLiftL: 4,
    browLiftR: 4,
    browTiltL: 0.08,
    browTiltR: 0.08,
    mouthOpen: 0.30,
    mouthWidth: 1.0,
    mouthCurve: 0.02,
    mouthSkew: 0.0,
    mouthRound: 0.0,
    teethShow: 0.05,
    pupilScale: 1.0,
    blushBoost: 0.14,
    gazeBiasX: 0.0,
    gazeBiasY: 0.0,
    headRollBias: -0.025,
    headPitchBias: 0.0,
  },
  happy: {
    lidOpenness: 0.94,
    happySquint: 0.42,
    tearLevel: 0.0,
    angerLevel: 0.0,
    loveLevel: 0.08,
    browLiftL: 8,
    browLiftR: 8,
    browTiltL: 0.04,
    browTiltR: 0.04,
    mouthOpen: 0.24,
    mouthWidth: 1.18,
    mouthCurve: 0.78,
    mouthSkew: 0.0,
    mouthRound: 0.0,
    teethShow: 0.55,
    pupilScale: 1.05,
    blushBoost: 0.36,
    gazeBiasX: 0.0,
    gazeBiasY: -0.04,
    headRollBias: 0.03,
    headPitchBias: -0.03,
  },
  laugh: {
    lidOpenness: 0.62,
    happySquint: 0.92,
    tearLevel: 0.45,
    angerLevel: 0.0,
    loveLevel: 0.12,
    browLiftL: 14,
    browLiftR: 14,
    browTiltL: 0.09,
    browTiltR: 0.09,
    mouthOpen: 0.86,
    mouthWidth: 1.28,
    mouthCurve: 0.98,
    mouthSkew: 0.0,
    mouthRound: 0.0,
    teethShow: 0.92,
    pupilScale: 1.08,
    blushBoost: 0.55,
    gazeBiasX: 0.0,
    gazeBiasY: -0.06,
    headRollBias: 0.05,
    headPitchBias: -0.06,
  },
  sad: {
    lidOpenness: 0.72,
    happySquint: 0.0,
    tearLevel: 0.52,
    angerLevel: 0.0,
    loveLevel: 0.0,
    browLiftL: 2,
    browLiftR: 2,
    browTiltL: 0.30,
    browTiltR: 0.30,
    mouthOpen: 0.06,
    mouthWidth: 0.88,
    mouthCurve: -0.68,
    mouthSkew: 0.0,
    mouthRound: 0.0,
    teethShow: 0.0,
    pupilScale: 0.92,
    blushBoost: 0.08,
    gazeBiasX: 0.0,
    gazeBiasY: 0.22,
    headRollBias: -0.06,
    headPitchBias: 0.14,
  },
  cry: {
    lidOpenness: 0.64,
    happySquint: 0.14,
    tearLevel: 1.0,
    angerLevel: 0.0,
    loveLevel: 0.0,
    browLiftL: 7,
    browLiftR: 7,
    browTiltL: 0.38,
    browTiltR: 0.38,
    mouthOpen: 0.44,
    mouthWidth: 1.02,
    mouthCurve: -0.88,
    mouthSkew: 0.0,
    mouthRound: 0.18,
    teethShow: 0.32,
    pupilScale: 1.12,
    blushBoost: 0.52,
    gazeBiasX: 0.0,
    gazeBiasY: 0.18,
    headRollBias: -0.05,
    headPitchBias: 0.18,
  },
  angry: {
    lidOpenness: 0.76,
    happySquint: 0.0,
    tearLevel: 0.0,
    angerLevel: 1.0,
    loveLevel: 0.0,
    browLiftL: -16,
    browLiftR: -16,
    browTiltL: -0.34,
    browTiltR: -0.34,
    mouthOpen: 0.18,
    mouthWidth: 0.98,
    mouthCurve: -0.64,
    mouthSkew: 0.08,
    mouthRound: 0.0,
    teethShow: 0.58,
    pupilScale: 0.78,
    blushBoost: 0.46,
    gazeBiasX: 0.0,
    gazeBiasY: -0.05,
    headRollBias: 0.01,
    headPitchBias: 0.10,
  },
  surprised: {
    lidOpenness: 1.18,
    happySquint: 0.0,
    tearLevel: 0.0,
    angerLevel: 0.0,
    loveLevel: 0.0,
    browLiftL: 19,
    browLiftR: 19,
    browTiltL: 0.14,
    browTiltR: 0.14,
    mouthOpen: 0.68,
    mouthWidth: 0.80,
    mouthCurve: -0.06,
    mouthSkew: 0.0,
    mouthRound: 0.68,
    teethShow: 0.18,
    pupilScale: 1.16,
    blushBoost: 0.22,
    gazeBiasX: 0.0,
    gazeBiasY: -0.04,
    headRollBias: -0.02,
    headPitchBias: -0.08,
  },
  shy: {
    lidOpenness: 0.76,
    happySquint: 0.24,
    tearLevel: 0.0,
    angerLevel: 0.0,
    loveLevel: 0.22,
    browLiftL: 4,
    browLiftR: 4,
    browTiltL: 0.20,
    browTiltR: 0.20,
    mouthOpen: 0.10,
    mouthWidth: 0.90,
    mouthCurve: 0.34,
    mouthSkew: -0.15,
    mouthRound: 0.0,
    teethShow: 0.0,
    pupilScale: 1.08,
    blushBoost: 0.92,
    gazeBiasX: 0.32,
    gazeBiasY: 0.18,
    headRollBias: -0.09,
    headPitchBias: 0.10,
  },
  excited: {
    lidOpenness: 1.12,
    happySquint: 0.28,
    tearLevel: 0.0,
    angerLevel: 0.0,
    loveLevel: 0.18,
    browLiftL: 16,
    browLiftR: 16,
    browTiltL: 0.06,
    browTiltR: 0.06,
    mouthOpen: 0.62,
    mouthWidth: 1.24,
    mouthCurve: 0.88,
    mouthSkew: 0.0,
    mouthRound: 0.08,
    teethShow: 0.78,
    pupilScale: 1.22,
    blushBoost: 0.45,
    gazeBiasX: 0.0,
    gazeBiasY: -0.06,
    headRollBias: 0.04,
    headPitchBias: -0.06,
  },
  sleepy: {
    lidOpenness: 0.42,
    happySquint: 0.0,
    tearLevel: 0.14,
    angerLevel: 0.0,
    loveLevel: 0.0,
    browLiftL: -6,
    browLiftR: -6,
    browTiltL: 0.12,
    browTiltR: 0.12,
    mouthOpen: 0.22,
    mouthWidth: 0.82,
    mouthCurve: -0.08,
    mouthSkew: 0.0,
    mouthRound: 0.44,
    teethShow: 0.0,
    pupilScale: 0.86,
    blushBoost: 0.16,
    gazeBiasX: 0.0,
    gazeBiasY: 0.16,
    headRollBias: 0.09,
    headPitchBias: 0.16,
  },
  thinking: {
    lidOpenness: 0.82,
    happySquint: 0.06,
    tearLevel: 0.0,
    angerLevel: 0.0,
    loveLevel: 0.0,
    browLiftL: -5,
    browLiftR: 12,
    browTiltL: -0.10,
    browTiltR: 0.16,
    mouthOpen: 0.05,
    mouthWidth: 0.86,
    mouthCurve: -0.05,
    mouthSkew: 0.48,
    mouthRound: 0.20,
    teethShow: 0.0,
    pupilScale: 0.90,
    blushBoost: 0.05,
    gazeBiasX: -0.34,
    gazeBiasY: -0.30,
    headRollBias: 0.065,
    headPitchBias: -0.06,
  },
  confused: {
    lidOpenness: 0.92,
    happySquint: 0.0,
    tearLevel: 0.0,
    angerLevel: 0.18,
    loveLevel: 0.0,
    browLiftL: 14,
    browLiftR: -10,
    browTiltL: 0.18,
    browTiltR: -0.22,
    mouthOpen: 0.14,
    mouthWidth: 0.92,
    mouthCurve: -0.22,
    mouthSkew: -0.52,
    mouthRound: 0.14,
    teethShow: 0.0,
    pupilScale: 0.92,
    blushBoost: 0.08,
    gazeBiasX: 0.14,
    gazeBiasY: -0.06,
    headRollBias: -0.12,
    headPitchBias: 0.02,
  },
  smirk: {
    lidOpenness: 0.78,
    happySquint: 0.22,
    tearLevel: 0.0,
    angerLevel: 0.0,
    loveLevel: 0.0,
    browLiftL: -6,
    browLiftR: 10,
    browTiltL: -0.08,
    browTiltR: 0.10,
    mouthOpen: 0.06,
    mouthWidth: 1.08,
    mouthCurve: 0.56,
    mouthSkew: 0.78,
    mouthRound: 0.0,
    teethShow: 0.12,
    pupilScale: 0.90,
    blushBoost: 0.18,
    gazeBiasX: 0.12,
    gazeBiasY: 0.0,
    headRollBias: 0.075,
    headPitchBias: -0.05,
  },
  shocked: {
    lidOpenness: 1.24,
    happySquint: 0.0,
    tearLevel: 0.0,
    angerLevel: 0.0,
    loveLevel: 0.0,
    browLiftL: 24,
    browLiftR: 24,
    browTiltL: 0.18,
    browTiltR: 0.18,
    mouthOpen: 0.92,
    mouthWidth: 0.74,
    mouthCurve: -0.12,
    mouthSkew: 0.0,
    mouthRound: 0.88,
    teethShow: 0.25,
    pupilScale: 0.58,
    blushBoost: 0.0,
    gazeBiasX: 0.0,
    gazeBiasY: 0.0,
    headRollBias: 0.0,
    headPitchBias: -0.10,
  },
  love: {
    lidOpenness: 0.92,
    happySquint: 0.34,
    tearLevel: 0.18,
    angerLevel: 0.0,
    loveLevel: 1.0,
    browLiftL: 7,
    browLiftR: 7,
    browTiltL: 0.16,
    browTiltR: 0.16,
    mouthOpen: 0.18,
    mouthWidth: 1.12,
    mouthCurve: 0.68,
    mouthSkew: 0.0,
    mouthRound: 0.05,
    teethShow: 0.28,
    pupilScale: 1.28,
    blushBoost: 0.88,
    gazeBiasX: 0.0,
    gazeBiasY: -0.02,
    headRollBias: 0.06,
    headPitchBias: -0.02,
  },
};

export const RIG_ANCHORS = {
  leftEye: { x: -128, y: -32, rx: 78, ry: 68 },
  rightEye: { x: 128, y: -32, rx: 78, ry: 68 },
  leftBrow: { x: -128, y: -140 },
  rightBrow: { x: 128, y: -140 },
  leftEar: { x: -242, y: 34 },
  rightEar: { x: 242, y: 34 },
  nose: { x: 0, y: 80 },
  mouth: { x: 0, y: 184 },
  chin: { x: 0, y: 274 },
  crownTop: -435,
  portraitHalfW: 410,
  portraitHalfH: 485,
} as const;

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function nextRand(state: { rngState: number }): number {
  let t = (state.rngState += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function createHairStrandSpecs(): HairStrandState[] {
  const specs: Array<[number, number, number, number, number, number]> = [
    [-195, -245, 0.08, 36, 4.6, 1.1],
    [-125, -278, 0.04, 34, 4.4, 1.25],
    [-42, -295, -0.02, 32, 4.2, 1.35],
    [38, -295, 0.03, 33, 4.3, 1.3],
    [118, -280, -0.04, 35, 4.4, 1.2],
    [190, -252, -0.08, 37, 4.6, 1.1],
    [-82, -238, 0.06, 26, 3.6, 1.55],
    [76, -242, -0.05, 25, 3.5, 1.6],
    [-255, -80, 0.03, 24, 3.8, 0.95],
    [-280, 95, 0.05, 20, 3.4, 1.15],
    [255, -80, -0.03, 24, 3.8, 0.95],
    [280, 95, -0.05, 20, 3.4, 1.15],
    [-145, -365, -0.14, 22, 3.1, 1.8],
    [155, -355, 0.16, 21, 3.0, 1.85],
  ];
  return specs.map(([anchorX, anchorY, restAngle, stiffness, damping, windFactor], idx) => ({
    angle: restAngle,
    angularVelocity: 0,
    restAngle,
    stiffness,
    damping,
    windFactor,
    phase: idx * 1.17,
    anchorX,
    anchorY,
  }));
}

function createInitialTears(): TearDrop[] {
  return Array.from({ length: 10 }, (_, i) => ({
    side: i % 2 === 0 ? -1 : 1,
    x: 0,
    y: 0,
    vy: 0,
    size: 6,
    alpha: 0,
    active: false,
  }));
}

export function createInitialRig(seed = 20261225): RigState {
  const base = EXPRESSION_TARGETS.wonder;
  return {
    time: 0,
    expression: 'wonder',
    expressionBlend: { ...base },
    pointerNorm: { x: 0, y: 0 },
    pointerLocal: { x: 0, y: 0 },
    pointerVel: { x: 0, y: 0 },
    pointerActive: false,
    idleTimer: 0,
    yaw: 0,
    pitch: 0,
    roll: -0.025,
    yawVel: 0,
    pitchVel: 0,
    leftGaze: { x: 0, y: 0 },
    rightGaze: { x: 0, y: 0 },
    saccadeOffset: { x: 0, y: 0 },
    saccadeTimer: 0.9,
    pupilScale: base.pupilScale,
    blink: {
      amount: 0,
      phase: 'open',
      timer: 0,
      nextBlinkIn: 2.8,
      pendingDoubleBlink: false,
    },
    leftWink: 0,
    rightWink: 0,
    breathPhase: 0,
    mouthOpen: base.mouthOpen,
    mouthWidth: base.mouthWidth,
    mouthCurve: base.mouthCurve,
    mouthSkew: base.mouthSkew,
    mouthRound: base.mouthRound,
    mouthLipTuck: 0,
    mouthTeeth: base.teethShow,
    articulators: {
      pos: { ...ARTICULATOR_POSES.SIL },
      vel: { ...ARTICULATOR_POSES.SIL },
    },
    surprisePulse: 0,
    emotionOffsetX: 0,
    emotionOffsetY: 0,
    hairStrands: createHairStrandSpecs(),
    tears: createInitialTears(),
    tearSpawnTimer: 0.25,
    isSpeaking: false,
    speechEnergy: 0,
    rngState: seed >>> 0,
  };
}

export function triggerBlink(rig: RigState, doubleBlink = false): void {
  if (rig.blink.phase === 'open') {
    rig.blink.phase = 'closing';
    rig.blink.timer = 0;
  }
  if (doubleBlink) {
    rig.blink.pendingDoubleBlink = true;
  }
}

export function triggerEyeFlinch(rig: RigState, side: 'left' | 'right'): void {
  if (side === 'left') rig.leftWink = 1;
  else rig.rightWink = 1;
  rig.surprisePulse = Math.max(rig.surprisePulse, 0.55);
}

export function triggerGasp(rig: RigState, strength = 0.85): void {
  rig.surprisePulse = clamp(Math.max(rig.surprisePulse, strength), 0, 1);
  for (let i = 0; i < rig.hairStrands.length; i++) {
    const s = rig.hairStrands[i];
    s.angularVelocity += (i % 2 === 0 ? -1 : 1) * strength * 0.45 * s.windFactor;
  }
}

export function cycleExpression(rig: RigState): Expression {
  const idx = EXPRESSIONS.indexOf(rig.expression);
  const next = EXPRESSIONS[(idx + 1) % EXPRESSIONS.length];
  rig.expression = next;
  return next;
}

export function setExpression(rig: RigState, expression: Expression): void {
  rig.expression = expression;
  if (expression === 'surprised' || expression === 'shocked' || expression === 'laugh') {
    triggerGasp(rig, expression === 'shocked' ? 0.95 : 0.45);
  }
}

export function classifyHitZone(localX: number, localY: number): HitZone {
  const dlx = (localX - RIG_ANCHORS.leftEye.x) / (RIG_ANCHORS.leftEye.rx * 1.15);
  const dly = (localY - RIG_ANCHORS.leftEye.y) / (RIG_ANCHORS.leftEye.ry * 1.2);
  if (dlx * dlx + dly * dly <= 1) return 'left-eye';

  const drx = (localX - RIG_ANCHORS.rightEye.x) / (RIG_ANCHORS.rightEye.rx * 1.15);
  const dry = (localY - RIG_ANCHORS.rightEye.y) / (RIG_ANCHORS.rightEye.ry * 1.2);
  if (drx * drx + dry * dry <= 1) return 'right-eye';

  const dmx = (localX - RIG_ANCHORS.mouth.x) / 88;
  const dmy = (localY - RIG_ANCHORS.mouth.y) / 60;
  if (dmx * dmx + dmy * dmy <= 1) return 'mouth';

  const dnx = (localX - RIG_ANCHORS.nose.x) / 56;
  const dny = (localY - RIG_ANCHORS.nose.y) / 56;
  if (dnx * dnx + dny * dny <= 1) return 'nose';

  if (localY < -145 && Math.abs(localX) < 330 && localY > -450) return 'hair';
  if (Math.abs(localX) > 225 && Math.abs(localX) < 365 && localY >= -145 && localY <= 230) {
    return 'hair';
  }

  const dfx = localX / 235;
  const dfy = (localY - 15) / 270;
  if (dfx * dfx + dfy * dfy <= 1) return 'cheek';

  return 'background';
}

export function stepBlink(rig: RigState, dt: number): void {
  const b = rig.blink;
  if (b.phase === 'open') {
    b.amount = Math.max(0, b.amount - dt * 10);
    b.nextBlinkIn -= dt;
    if (b.nextBlinkIn <= 0) {
      b.phase = 'closing';
      b.timer = 0;
      b.pendingDoubleBlink = nextRand(rig) < 0.19;
    }
  } else if (b.phase === 'closing') {
    b.timer += dt;
    const dur = 0.072;
    b.amount = clamp(b.timer / dur, 0, 1);
    if (b.timer >= dur) {
      b.phase = 'hold';
      b.timer = 0;
      b.amount = 1;
    }
  } else if (b.phase === 'hold') {
    b.timer += dt;
    b.amount = 1;
    if (b.timer >= 0.036) {
      b.phase = 'opening';
      b.timer = 0;
    }
  } else if (b.phase === 'opening') {
    b.timer += dt;
    const dur = 0.155;
    const t = clamp(b.timer / dur, 0, 1);
    b.amount = 1 - (1 - (1 - t) * (1 - t));
    if (b.timer >= dur) {
      b.amount = 0;
      b.phase = 'open';
      b.timer = 0;
      if (b.pendingDoubleBlink) {
        b.pendingDoubleBlink = false;
        b.nextBlinkIn = 0.13 + nextRand(rig) * 0.08;
      } else {
        b.nextBlinkIn = rig.expression === 'sleepy' ? 1.4 + nextRand(rig) * 1.4 : 2.3 + nextRand(rig) * 3.6;
      }
    }
  }
}

export function computeEyeLookVector(
  eyeX: number,
  eyeY: number,
  targetX: number,
  targetY: number,
  saccadeX: number,
  saccadeY: number
): Vec2 {
  const dx = targetX - eyeX;
  const dy = targetY - eyeY;
  const dist = Math.hypot(dx, dy);
  const maxReach = 340;
  const mag = dist > 0.001 ? Math.tanh(dist / maxReach) : 0;
  const ux = dist > 0.001 ? dx / dist : 0;
  const uy = dist > 0.001 ? dy / dist : 0;
  return {
    x: clamp(ux * mag + saccadeX, -1, 1),
    y: clamp(uy * mag + saccadeY, -0.88, 0.88),
  };
}

function stepTears(rig: RigState, dt: number): void {
  const crying = rig.expression === 'cry';
  const tearing = crying || (rig.expression === 'laugh' && rig.expressionBlend.tearLevel > 0.3);

  if (tearing) {
    rig.tearSpawnTimer -= dt;
    if (rig.tearSpawnTimer <= 0) {
      const slot = rig.tears.find((t) => !t.active);
      if (slot) {
        slot.active = true;
        slot.side = nextRand(rig) < 0.5 ? -1 : 1;
        slot.x = (nextRand(rig) - 0.5) * 36;
        slot.y = 48;
        slot.vy = crying ? 32 + nextRand(rig) * 28 : 22 + nextRand(rig) * 18;
        slot.size = crying ? 7 + nextRand(rig) * 4.5 : 5 + nextRand(rig) * 3;
        slot.alpha = 0.92;
      }
      rig.tearSpawnTimer = crying ? 0.32 + nextRand(rig) * 0.36 : 0.72 + nextRand(rig) * 0.5;
    }
  }

  for (const t of rig.tears) {
    if (!t.active) continue;
    t.vy += 65 * dt;
    t.y += t.vy * dt;
    t.alpha -= (t.y > 210 ? 1.45 : 0.28) * dt;
    if (t.alpha <= 0.02 || t.y > 315) {
      t.active = false;
      t.alpha = 0;
    }
  }
}

export function stepRig(rig: RigState, input: RigInput, rawDt: number): void {
  const dt = clamp(rawDt, 0.001, 0.05);
  rig.time += dt;

  const prevX = rig.pointerLocal.x;
  const prevY = rig.pointerLocal.y;
  const smoothPtr = 1 - Math.exp(-dt * 18);
  if (input.pointerActive) {
    rig.pointerNorm.x = lerp(rig.pointerNorm.x, clamp(input.pointerNormX, -1.2, 1.2), smoothPtr);
    rig.pointerNorm.y = lerp(rig.pointerNorm.y, clamp(input.pointerNormY, -1.2, 1.2), smoothPtr);
    rig.pointerLocal.x = lerp(rig.pointerLocal.x, input.pointerLocalX, smoothPtr);
    rig.pointerLocal.y = lerp(rig.pointerLocal.y, input.pointerLocalY, smoothPtr);
    rig.idleTimer = 0;
    rig.pointerActive = true;
  } else {
    rig.idleTimer += dt;
    rig.pointerActive = false;
  }

  const instantVx = (rig.pointerLocal.x - prevX) / dt;
  const instantVy = (rig.pointerLocal.y - prevY) / dt;
  rig.pointerVel.x = lerp(rig.pointerVel.x, clamp(instantVx, -2400, 2400), 1 - Math.exp(-dt * 12));
  rig.pointerVel.y = lerp(rig.pointerVel.y, clamp(instantVy, -2400, 2400), 1 - Math.exp(-dt * 12));
  const speed = Math.hypot(rig.pointerVel.x, rig.pointerVel.y);

  // Smooth expression blending across all 15 emotions
  const target = EXPRESSION_TARGETS[rig.expression];
  const exprAlpha = 1 - Math.exp(-dt * 7.5);
  const eb = rig.expressionBlend;
  eb.lidOpenness = lerp(eb.lidOpenness, target.lidOpenness, exprAlpha);
  eb.happySquint = lerp(eb.happySquint, target.happySquint, exprAlpha);
  eb.tearLevel = lerp(eb.tearLevel, target.tearLevel, exprAlpha);
  eb.angerLevel = lerp(eb.angerLevel, target.angerLevel, exprAlpha);
  eb.loveLevel = lerp(eb.loveLevel, target.loveLevel, exprAlpha);
  eb.browLiftL = lerp(eb.browLiftL, target.browLiftL, exprAlpha);
  eb.browLiftR = lerp(eb.browLiftR, target.browLiftR, exprAlpha);
  eb.browTiltL = lerp(eb.browTiltL, target.browTiltL, exprAlpha);
  eb.browTiltR = lerp(eb.browTiltR, target.browTiltR, exprAlpha);
  eb.mouthOpen = lerp(eb.mouthOpen, target.mouthOpen, exprAlpha);
  eb.mouthWidth = lerp(eb.mouthWidth, target.mouthWidth, exprAlpha);
  eb.mouthCurve = lerp(eb.mouthCurve, target.mouthCurve, exprAlpha);
  eb.mouthSkew = lerp(eb.mouthSkew, target.mouthSkew, exprAlpha);
  eb.mouthRound = lerp(eb.mouthRound, target.mouthRound, exprAlpha);
  eb.teethShow = lerp(eb.teethShow, target.teethShow, exprAlpha);
  eb.pupilScale = lerp(eb.pupilScale, target.pupilScale, exprAlpha);
  eb.blushBoost = lerp(eb.blushBoost, target.blushBoost, exprAlpha);
  eb.gazeBiasX = lerp(eb.gazeBiasX, target.gazeBiasX, exprAlpha);
  eb.gazeBiasY = lerp(eb.gazeBiasY, target.gazeBiasY, exprAlpha);
  eb.headRollBias = lerp(eb.headRollBias, target.headRollBias, exprAlpha);
  eb.headPitchBias = lerp(eb.headPitchBias, target.headPitchBias, exprAlpha);

  // Dynamic breathing rhythm adjusted per emotion
  const breathRate =
    input.reducedMotion
      ? 0.5
      : rig.expression === 'sleepy'
        ? 0.85
        : rig.expression === 'excited' || rig.expression === 'angry'
          ? 2.4
          : rig.expression === 'cry'
            ? 2.8
            : rig.expression === 'laugh'
              ? 4.6
              : 1.52;
  rig.breathPhase += dt * breathRate;
  const breath = Math.sin(rig.breathPhase);

  // Dynamic kinetic emotion offsets (laugh bounce, cry sniffle, angry/shocked tremble)
  let emoX = 0;
  let emoY = 0;
  let laughJawOsc = 0;
  if (!input.reducedMotion) {
    if (rig.expression === 'laugh') {
      emoY = -Math.abs(Math.sin(rig.time * 12.5)) * 11;
      laughJawOsc = Math.sin(rig.time * 12.5) * 0.14;
    } else if (rig.expression === 'cry') {
      emoY = Math.pow(Math.max(0, Math.sin(rig.time * 3.8)), 3) * -7;
      emoX = Math.sin(rig.time * 21) * 1.4;
    } else if (rig.expression === 'angry') {
      emoX = Math.sin(rig.time * 34) * 1.6;
    } else if (rig.expression === 'shocked') {
      emoX = Math.sin(rig.time * 42) * 1.3;
      emoY = Math.cos(rig.time * 36) * 1.0;
    } else if (rig.expression === 'excited') {
      emoY = -Math.abs(Math.sin(rig.time * 6.2)) * 5.5;
    }
  }
  rig.emotionOffsetX = lerp(rig.emotionOffsetX, emoX, 1 - Math.exp(-dt * 14));
  rig.emotionOffsetY = lerp(rig.emotionOffsetY, emoY, 1 - Math.exp(-dt * 14));

  // Decay transient impulses
  rig.surprisePulse = Math.max(0, rig.surprisePulse - dt * 1.45);
  rig.leftWink = Math.max(0, rig.leftWink - dt * 3.8);
  rig.rightWink = Math.max(0, rig.rightWink - dt * 3.8);

  if (!input.reducedMotion && speed > 1300) {
    rig.surprisePulse = clamp(Math.max(rig.surprisePulse, (speed - 1300) / 2600), 0, 0.72);
  }

  const wanderActive = rig.idleTimer > 2.2;
  const wanderX = wanderActive ? Math.sin(rig.time * 0.42) * 0.22 + Math.sin(rig.time * 0.91) * 0.08 : 0;
  const wanderY = wanderActive ? Math.cos(rig.time * 0.34) * 0.10 - 0.02 : 0;

  const targetNormX = input.reducedMotion ? 0 : wanderActive ? wanderX : rig.pointerNorm.x;
  const targetNormY = input.reducedMotion ? 0 : wanderActive ? wanderY : rig.pointerNorm.y;

  const stiffness = 26;
  const damping = 7.4;
  const prevYaw = rig.yaw;
  const yawTarget = clamp(targetNormX * 0.72 + eb.gazeBiasX * 0.35, -0.88, 0.88);
  const pitchTarget = clamp(targetNormY * 0.56 + eb.headPitchBias + breath * 0.015, -0.7, 0.7);

  rig.yawVel += ((yawTarget - rig.yaw) * stiffness - rig.yawVel * damping) * dt;
  rig.pitchVel += ((pitchTarget - rig.pitch) * stiffness - rig.pitchVel * damping) * dt;
  rig.yaw = clamp(rig.yaw + rig.yawVel * dt, -1, 1);
  rig.pitch = clamp(rig.pitch + rig.pitchVel * dt, -1, 1);

  const headSpeedX = (rig.yaw - prevYaw) / dt;

  // Natural slight talking nod while speaking
  const speechNod = input.speech?.speaking ? Math.sin(rig.time * 7.2) * 0.018 * input.speech.energy : 0;
  const rollTarget =
    eb.headRollBias +
    rig.yaw * 0.068 +
    speechNod +
    Math.sin(rig.time * 0.55) * (input.reducedMotion ? 0 : 0.008);
  rig.roll = lerp(rig.roll, rollTarget, 1 - Math.exp(-dt * 4.8));

  // Micro-saccades
  rig.saccadeTimer -= dt;
  if (rig.saccadeTimer <= 0) {
    rig.saccadeOffset.x = (nextRand(rig) - 0.5) * 0.07;
    rig.saccadeOffset.y = (nextRand(rig) - 0.5) * 0.055;
    rig.saccadeTimer = 0.45 + nextRand(rig) * 1.35;
  }

  const lookTargetX = (wanderActive ? wanderX * 420 : input.reducedMotion ? 0 : rig.pointerLocal.x) + eb.gazeBiasX * 360;
  const lookTargetY = (wanderActive ? wanderY * 320 : input.reducedMotion ? 0 : rig.pointerLocal.y) + eb.gazeBiasY * 290;

  const saccX = input.reducedMotion ? 0 : rig.saccadeOffset.x;
  const saccY = input.reducedMotion ? 0 : rig.saccadeOffset.y;

  const desiredL = computeEyeLookVector(RIG_ANCHORS.leftEye.x, RIG_ANCHORS.leftEye.y, lookTargetX, lookTargetY, saccX, saccY);
  const desiredR = computeEyeLookVector(RIG_ANCHORS.rightEye.x, RIG_ANCHORS.rightEye.y, lookTargetX, lookTargetY, saccX, saccY);
  const eyeFollow = 1 - Math.exp(-dt * 19);
  rig.leftGaze.x = lerp(rig.leftGaze.x, desiredL.x, eyeFollow);
  rig.leftGaze.y = lerp(rig.leftGaze.y, desiredL.y, eyeFollow);
  rig.rightGaze.x = lerp(rig.rightGaze.x, desiredR.x, eyeFollow);
  rig.rightGaze.y = lerp(rig.rightGaze.y, desiredR.y, eyeFollow);

  const ptrDistNorm = clamp(Math.hypot(rig.pointerLocal.x, rig.pointerLocal.y) / 620, 0, 1);
  const proximityDilation = input.pointerActive ? (1 - ptrDistNorm) * 0.14 : 0;
  const targetPupil = clamp(
    eb.pupilScale + proximityDilation + rig.surprisePulse * 0.16 + breath * 0.015,
    0.56,
    1.32
  );
  rig.pupilScale = lerp(rig.pupilScale, targetPupil, 1 - Math.exp(-dt * 7.5));

  if (!input.reducedMotion) {
    stepBlink(rig, dt);
    stepTears(rig, dt);
  }

  // Real 2nd-order spring-damper muscle helper (natural coarticulation mass & damping!)
  const stepMuscle = (
    key: keyof ArticulatorPose,
    targetVal: number,
    omega: number,
    zeta = 0.88
  ) => {
    // Substep the stiff articulator springs. At 30 FPS or CPU-heavy voice
    // generation, a single Euler step could overshoot or pin the jaw shut.
    let pos=rig.articulators.pos[key], vel=rig.articulators.vel[key];
    const count=Math.max(1,Math.ceil(dt/.005)), h=dt/count;
    for(let i=0;i<count;i++){
      const accel=(targetVal-pos)*(omega*omega)-vel*(2*zeta*omega);
      vel+=accel*h;
      const predicted=pos+vel*h;
      pos=clamp(predicted,0,1);
      if(predicted!==pos)vel=0;
    }
    rig.articulators.vel[key]=vel;
    rig.articulators.pos[key]=pos;
    return pos;
  };

  // Mouth articulation: fuse real anatomical G2P muscle springs with live audio energy & emotions!
  const speech = input.speech;
  if (speech?.speaking) {
    rig.isSpeaking = true;
    rig.speechEnergy = lerp(rig.speechEnergy, speech.energy, 1 - Math.exp(-dt * 24));
    const p = speech.pose;
    // Scale jaw openness by real vocal energy when present (preserve firm M/B/P seal & F/V tuck!)
    const sealClamp = 1 - p.bilabialClose * 0.96;
    const vowelBoost = 0.90 + speech.energy * 0.39 + speech.lowMid * 0.16;

    // Distinct physical muscle speeds:
    // - Jaw bone (heavy mandible): omega = 22
    // - Lips (medium soft tissue): omega = 30
    // - Tongue tip (ultra-fast muscle!): omega = 38
    const jaw = stepMuscle('jawDrop', clamp(p.jawDrop * vowelBoost * sealClamp, 0, 1), 42, 0.84);
    const spread = stepMuscle('lipSpread', clamp(p.lipSpread + speech.highSib * 0.25, 0, 1), 44, 0.86);
    const round = stepMuscle('lipRound', clamp(p.lipRound, 0, 1), 42, 0.86);
    const bilab = stepMuscle('bilabialClose', clamp(p.bilabialClose, 0, 1), 54, 0.88);
    const tuck = stepMuscle('lipTuck', clamp(p.lipTuck, 0, 1), 34, 0.90);
    stepMuscle('tongueTip', clamp(p.tongueTip, 0, 1), 38, 0.84);
    stepMuscle('tongueProtrude', clamp(p.tongueProtrude, 0, 1), 36, 0.85);
    stepMuscle('tongueBack', clamp(p.tongueBack, 0, 1), 30, 0.88);
    const upperRaise = stepMuscle('upperLipRaise', clamp(p.upperLipRaise, 0, 1), 30, 0.86);
    stepMuscle('teethGap', clamp(p.teethGap * vowelBoost * (1 - bilab * 0.7), 0, 1), 26, 0.88);

    rig.mouthOpen = clamp(jaw * (1 - bilab * 0.96), 0, 1);
    rig.mouthWidth = clamp(eb.mouthWidth * 0.18 + (0.98 + spread * 0.30 - round * 0.30) * 0.82, 0.66, 1.32);
    rig.mouthRound = clamp(round, 0, 1);
    rig.mouthLipTuck = clamp(tuck, 0, 1);
    rig.mouthTeeth = clamp(upperRaise * (1 - bilab * 0.95) * (1 - round * 0.55), 0, 1);
    rig.mouthCurve = lerp(rig.mouthCurve, eb.mouthCurve * 0.52, 1 - Math.exp(-dt * 12));
    rig.mouthSkew = lerp(rig.mouthSkew, eb.mouthSkew * 0.25, 1 - Math.exp(-dt * 12));
  } else {
    rig.isSpeaking = false;
    rig.speechEnergy = lerp(rig.speechEnergy, 0, 1 - Math.exp(-dt * 12));
    const mouthTargetOpen = clamp(
      eb.mouthOpen + rig.surprisePulse * 0.42 + laughJawOsc + (breath * 0.5 + 0.5) * 0.045,
      0,
      1
    );
    const jaw = stepMuscle('jawDrop', mouthTargetOpen, 14, 0.9);
    stepMuscle('lipSpread', clamp((eb.mouthWidth - 0.95) * 2.2, 0, 1), 16, 0.9);
    stepMuscle('lipRound', eb.mouthRound, 16, 0.9);
    stepMuscle('bilabialClose', mouthTargetOpen < 0.025 ? 0.5 : 0, 18, 0.95);
    stepMuscle('lipTuck', 0, 18, 0.92);
    stepMuscle('tongueTip', 0, 18, 0.9);
    stepMuscle('tongueProtrude', 0, 20, 0.9);
    stepMuscle('tongueBack', 0, 16, 0.9);
    stepMuscle('upperLipRaise', eb.teethShow * 0.8, 16, 0.9);
    stepMuscle('teethGap', clamp(mouthTargetOpen * 0.95, 0, 1), 14, 0.9);

    const rate = 1 - Math.exp(-dt * 11);
    rig.mouthOpen = jaw;
    rig.mouthWidth = lerp(rig.mouthWidth, eb.mouthWidth - rig.surprisePulse * 0.08, rate);
    rig.mouthCurve = lerp(rig.mouthCurve, eb.mouthCurve, rate);
    rig.mouthSkew = lerp(rig.mouthSkew, eb.mouthSkew, rate);
    rig.mouthRound = lerp(rig.mouthRound, eb.mouthRound, rate);
    rig.mouthLipTuck = lerp(rig.mouthLipTuck, 0, rate);
    rig.mouthTeeth = lerp(rig.mouthTeeth, eb.teethShow, rate);
  }

  // Hair spring physics
  const breeze = input.reducedMotion
    ? 0
    : Math.sin(rig.time * 0.85) * 0.042 + Math.sin(rig.time * 1.9 + 0.7) * 0.018;

  for (let i = 0; i < rig.hairStrands.length; i++) {
    const s = rig.hairStrands[i];
    let brushImpulse = 0;
    if (input.pointerActive && !input.reducedMotion) {
      const dx = rig.pointerLocal.x - s.anchorX;
      const dy = rig.pointerLocal.y - s.anchorY;
      const dist = Math.hypot(dx, dy);
      if (dist < 190) {
        const falloff = 1 - dist / 190;
        brushImpulse = clamp(rig.pointerVel.x * 0.0024 * falloff * falloff, -1.8, 1.8);
      }
    }
    const emoShake = rig.expression === 'laugh' ? Math.sin(rig.time * 12.5 + s.phase) * 0.14 : 0;
    const localBreeze = breeze + Math.sin(rig.time * 1.35 + s.phase) * (input.reducedMotion ? 0 : 0.025);
    const inertia = -headSpeedX * 0.28 * s.windFactor;
    const torque =
      (s.restAngle + localBreeze * s.windFactor - s.angle) * s.stiffness -
      s.angularVelocity * s.damping +
      inertia +
      brushImpulse +
      emoShake;
    s.angularVelocity = clamp(s.angularVelocity + torque * dt, -6, 6);
    s.angle = clamp(s.angle + s.angularVelocity * dt, -0.58, 0.58);
  }
}
