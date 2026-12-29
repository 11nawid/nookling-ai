import {
  CanvasLayer,
  SeededRng,
  createOffscreenLayer,
  dryBrushStroke,
  scumbleImpasto,
  splatterEdge,
  taperedHairCurve,
} from './brushes';
import { RIG_ANCHORS } from './math';

export const PALETTE = {
  bgDeep: '#2567A8',
  bgMid: '#3782C8',
  bgLight: '#4993D6',
  bgSky: '#73AEE6',

  hairVoid: '#040F1B',
  hairNavy: '#071B30',
  hairIndigo: '#0D2C4B',
  hairCobaltDark: '#134A7E',
  hairCobalt: '#1E64A4',
  hairCobaltBright: '#3581C8',
  hairRustDark: '#1A0B07',
  hairRustMid: '#3B180D',
  hairRustLight: '#5C2615',

  shadowDeep: '#4B5972',
  shadowMid: '#687791',
  shadowLight: '#808FA7',
  shadowSoft: '#96A2B8',

  skinCream: '#FDE4DA',
  skinPeachLight: '#FACABE',
  skinPeach: '#F4B4A2',
  skinSalmonLight: '#F09782',
  skinSalmon: '#E87F67',
  skinCoral: '#DE664F',
  skinCoralDeep: '#C64E3C',
  skinTerracotta: '#A83B2E',

  nostrilDark: '#1B0C09',
  nostrilMid: '#48241C',
  lipUpperDeep: '#AE3627',
  lipUpper: '#CE4B34',
  lipUpperLight: '#E6674C',
  lipLower: '#E96E54',
  lipLowerLight: '#F39078',

  irisVoid: '#030E1C',
  irisDeep: '#08386B',
  irisMid: '#0D589F',
  irisBright: '#1B76C2',
  irisGlow: '#4B9CE0',

  collarWhite: '#E2EFFA',
  collarIce: '#B6D4F2',
  collarSky: '#80B1E2',
  collarBlue: '#5693CE',
} as const;

export interface AmbientSpeck {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  rot: number;
  rotVel: number;
  phase: number;
}

export interface PortraitAssets {
  background: CanvasLayer;
  backHair: CanvasLayer;
  neckCollar: CanvasLayer;
  leftEar: CanvasLayer;
  rightEar: CanvasLayer;
  faceBase: CanvasLayer;
  nose: CanvasLayer;
  leftBrow: CanvasLayer;
  rightBrow: CanvasLayer;
  leftIris: CanvasLayer;
  rightIris: CanvasLayer;
  upperLip: CanvasLayer;
  lowerLip: CanvasLayer;
  frontCrown: CanvasLayer;
  hairStrands: CanvasLayer[];
  ambientSpecks: AmbientSpeck[];
}

function buildBackgroundLayer(): CanvasLayer {
  const w = 1600;
  const h = 1100;
  const layer = createOffscreenLayer(w, h, w / 2, h / 2);
  const { ctx } = layer;
  const rng = new SeededRng(1001);

  // Clean rich cobalt acrylic base — calm & bold like the reference background
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.44, 120, w * 0.5, h * 0.5, w * 0.66);
  grad.addColorStop(0, '#448FD5');
  grad.addColorStop(0.55, '#3782C8');
  grad.addColorStop(1, '#2768A8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle broad tonal acrylic modulation (no blocky translucent rectangles!)
  scumbleImpasto(
    ctx,
    rng,
    w * 0.5,
    h * 0.5,
    w * 0.52,
    h * 0.52,
    180,
    ['#2D74B7', '#337DC3', '#3F8BD1', '#4C96DA', '#286AA9'],
    -0.25,
    0.9,
    90,
    240,
    28,
    78,
    0.16
  );

  // Expressive warm coral-salmon impasto wash rising behind lower-left & lower-right shoulders
  // (echoing the exact dramatic cobalt/coral tension of the reference painting without blocking her face!)
  scumbleImpasto(
    ctx,
    rng,
    w * 0.31,
    h * 0.90,
    260,
    155,
    220,
    [PALETTE.skinCoral, PALETTE.skinSalmon, '#E66E57', PALETTE.skinCoralDeep],
    -0.45,
    0.45,
    26,
    82,
    12,
    36,
    0.66
  );
  splatterEdge(
    ctx,
    rng,
    w * 0.25,
    h * 0.80,
    280,
    180,
    210,
    [PALETTE.skinCoral, PALETTE.skinSalmon, PALETTE.skinCoralDeep],
    2.2,
    12,
    0.72
  );
  scumbleImpasto(
    ctx,
    rng,
    w * 0.68,
    h * 0.93,
    210,
    125,
    140,
    [PALETTE.skinCoral, PALETTE.skinSalmon, PALETTE.bgSky],
    0.35,
    0.5,
    24,
    70,
    10,
    30,
    0.46
  );
  splatterEdge(
    ctx,
    rng,
    w * 0.72,
    h * 0.85,
    230,
    140,
    120,
    [PALETTE.skinCoral, PALETTE.skinSalmon, '#5697D4'],
    2,
    9,
    0.56
  );

  // Delicate cobalt/navy upper crown splatter halo
  splatterEdge(
    ctx,
    rng,
    w * 0.5,
    h * 0.14,
    460,
    140,
    85,
    ['#1A568E', '#2A72B5', PALETTE.hairCobalt, PALETTE.bgSky],
    2,
    8.5,
    0.35
  );

  return layer;
}

function buildBackHairLayer(): CanvasLayer {
  const w = 960;
  const h = 980;
  const layer = createOffscreenLayer(w, h, w / 2, h / 2 + 24);
  const { ctx } = layer;
  const ox = layer.originX;
  const oy = layer.originY;
  const rng = new SeededRng(2002);

  // Fuller, softer layered bob silhouette — lush waves framing cheeks & jaw, NOT a stiff bowl!
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ox, oy - 418);
  ctx.bezierCurveTo(ox + 175, oy - 420, ox + 305, oy - 328, ox + 336, oy - 165);
  ctx.bezierCurveTo(ox + 365, oy - 10, ox + 368, oy + 125, ox + 338, oy + 236);
  ctx.bezierCurveTo(ox + 318, oy + 312, ox + 258, oy + 356, ox + 175, oy + 356);
  ctx.bezierCurveTo(ox + 110, oy + 356, ox + 45, oy + 335, ox, oy + 325);
  ctx.bezierCurveTo(ox - 45, oy + 335, ox - 110, oy + 356, ox - 175, oy + 356);
  ctx.bezierCurveTo(ox - 258, oy + 356, ox - 318, oy + 312, ox - 338, oy + 236);
  ctx.bezierCurveTo(ox - 368, oy + 125, ox - 365, oy - 10, ox - 336, oy - 165);
  ctx.bezierCurveTo(ox - 305, oy - 328, ox - 175, oy - 420, ox, oy - 418);
  ctx.closePath();

  const hairGrad = ctx.createLinearGradient(ox, oy - 420, ox, oy + 360);
  hairGrad.addColorStop(0, '#0E3761');
  hairGrad.addColorStop(0.24, '#071D34');
  hairGrad.addColorStop(0.62, '#05111E');
  hairGrad.addColorStop(1, '#120806');
  ctx.fillStyle = hairGrad;
  ctx.fill();

  ctx.save();
  ctx.clip();

  // Vibrant cobalt-cerulean crown painterly volume highlights wrapping skull curve
  scumbleImpasto(
    ctx,
    rng,
    ox - 28,
    oy - 320,
    305,
    125,
    240,
    [PALETTE.hairCobaltDark, PALETTE.hairCobalt, PALETTE.hairCobaltBright, PALETTE.hairIndigo],
    0.04,
    0.38,
    24,
    82,
    8,
    24,
    0.72
  );
  // Rich espresso-auburn inner curl glow behind neck & jawline (iconic lower-right reference warmth!)
  for (const side of [-1, 1]) {
    scumbleImpasto(
      ctx,
      rng,
      ox + side * 255,
      oy + 195,
      125,
      155,
      200,
      [PALETTE.hairRustDark, PALETTE.hairRustMid, PALETTE.hairRustLight, PALETTE.hairVoid],
      side * 0.25,
      0.4,
      18,
      62,
      7,
      20,
      0.78
    );
  }

  // Deep flowing ink hair bands sculpting layered bob volume
  scumbleImpasto(
    ctx,
    rng,
    ox,
    oy - 50,
    340,
    360,
    160,
    [PALETTE.hairVoid, PALETTE.hairNavy, PALETTE.hairIndigo, PALETTE.hairCobaltDark],
    1.52,
    0.32,
    45,
    130,
    10,
    28,
    0.58
  );
  ctx.restore();
  ctx.restore();

  // Soft curved tapering hair strands hugging the contour (NO stiff horizontal porcupine spikes!)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 38; i++) {
      const t = i / 37;
      const y0 = oy - 315 + t * 565;
      const arch = Math.sin(t * Math.PI);
      const x0 = ox + side * (165 + arch * 172 + rng.range(-14, 14));
      const ex = x0 + side * rng.range(-10, 26) * (0.4 + arch * 0.6);
      const ey = y0 + rng.range(48, 128);
      taperedHairCurve(
        ctx,
        x0,
        y0,
        x0 + side * rng.range(10, 32),
        y0 + (ey - y0) * 0.35,
        ex + side * rng.range(2, 18),
        ey - (ey - y0) * 0.28,
        ex,
        ey,
        rng.range(7, 15),
        rng.range(3.5, 8.5),
        0.5,
        t > 0.62 && rng.next() < 0.45
          ? rng.pick([PALETTE.hairRustMid, PALETTE.hairRustDark])
          : rng.pick([PALETTE.hairVoid, PALETTE.hairNavy, PALETTE.hairCobaltDark]),
        rng.range(0.62, 0.92)
      );
    }
  }

  // Graceful thin coral & sky-blue loose flyaway curves arching over crown
  for (let i = 0; i < 14; i++) {
    const side = rng.next() < 0.5 ? -1 : 1;
    const x0 = ox + side * rng.range(60, 265);
    const y0 = oy - rng.range(265, 390);
    const x1 = x0 + side * rng.range(28, 98);
    const y1 = y0 + rng.range(18, 95);
    taperedHairCurve(
      ctx,
      x0,
      y0,
      x0 + side * 36,
      y0 - 28,
      x1 - side * 20,
      y1 - 24,
      x1,
      y1,
      1.6,
      1.0,
      0.25,
      rng.next() < 0.58 ? PALETTE.skinSalmon : PALETTE.hairCobaltBright,
      rng.range(0.42, 0.78)
    );
  }

  return layer;
}

function buildNeckAndCollarLayer(): CanvasLayer {
  const w = 960;
  const h = 520;
  const layer = createOffscreenLayer(w, h, w / 2, 0);
  const { ctx } = layer;
  const ox = layer.originX;
  const rng = new SeededRng(3003);

  // Graceful slender neck connecting chin shadow smoothly into ruffled collar
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ox - 78, 195);
  ctx.bezierCurveTo(ox - 76, 275, ox - 84, 330, ox - 116, 375);
  ctx.lineTo(ox + 116, 375);
  ctx.bezierCurveTo(ox + 84, 330, ox + 76, 275, ox + 78, 195);
  ctx.closePath();

  const neckGrad = ctx.createLinearGradient(ox, 200, ox, 390);
  neckGrad.addColorStop(0, '#3D2932');
  neckGrad.addColorStop(0.28, PALETTE.skinCoralDeep);
  neckGrad.addColorStop(0.62, PALETTE.skinSalmon);
  neckGrad.addColorStop(1, PALETTE.skinPeach);
  ctx.fillStyle = neckGrad;
  ctx.fill();

  ctx.save();
  ctx.clip();
  // Soft painterly chin cast shadow
  ctx.fillStyle = 'rgba(34, 24, 40, 0.42)';
  ctx.beginPath();
  ctx.ellipse(ox, 250, 90, 56, 0, 0, Math.PI * 2);
  ctx.fill();
  // Smooth directional peach/coral neck modeling
  scumbleImpasto(
    ctx,
    rng,
    ox,
    330,
    92,
    62,
    110,
    [PALETTE.skinPeachLight, PALETTE.skinPeach, PALETTE.skinSalmon],
    1.5,
    0.25,
    18,
    52,
    8,
    20,
    0.58
  );
  ctx.restore();
  ctx.restore();

  // Ruffled sky-blue/white blouse collar echoing lower-right peek in the reference!
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ox - 340, 520);
  ctx.bezierCurveTo(ox - 310, 412, ox - 230, 366, ox - 102, 356);
  ctx.bezierCurveTo(ox - 54, 424, ox + 54, 424, ox + 102, 356);
  ctx.bezierCurveTo(ox + 230, 366, ox + 310, 412, ox + 340, 520);
  ctx.closePath();

  const collarGrad = ctx.createLinearGradient(ox - 240, 350, ox + 260, 515);
  collarGrad.addColorStop(0, '#3D84C7');
  collarGrad.addColorStop(0.4, '#6BA8E2');
  collarGrad.addColorStop(0.76, '#9AC4EE');
  collarGrad.addColorStop(1, '#5894CE');
  ctx.fillStyle = collarGrad;
  ctx.fill();

  ctx.save();
  ctx.clip();
  // Sculpted painterly ruffle waves
  for (let i = -4; i <= 4; i++) {
    const cx = ox + i * 36;
    const cy = 370 + Math.abs(i) * 4;
    scumbleImpasto(
      ctx,
      rng,
      cx,
      cy,
      36,
      26,
      38,
      [PALETTE.collarWhite, PALETTE.collarIce, PALETTE.collarSky, PALETTE.collarBlue],
      i * 0.16,
      0.28,
      14,
      38,
      7,
      16,
      0.78
    );
  }
  // Soft coral impasto splashes kissing the lower blouse dissolve
  scumbleImpasto(
    ctx,
    rng,
    ox - 160,
    476,
    165,
    72,
    110,
    [PALETTE.skinCoral, PALETTE.skinSalmon, '#F0907A', PALETTE.bgMid],
    -0.38,
    0.45,
    22,
    68,
    10,
    26,
    0.66
  );
  scumbleImpasto(
    ctx,
    rng,
    ox + 152,
    482,
    160,
    72,
    92,
    [PALETTE.skinCoral, PALETTE.skinSalmon, PALETTE.collarIce, PALETTE.bgMid],
    0.32,
    0.45,
    20,
    62,
    10,
    24,
    0.58
  );
  ctx.restore();
  ctx.restore();

  // Crisp sky-white ruffled neckline crests
  for (let i = -3; i <= 3; i++) {
    const cx = ox + i * 44;
    const cy = 362 + Math.abs(i) * 5;
    dryBrushStroke(
      ctx,
      rng,
      cx - 18,
      cy - 8,
      cx + 18,
      cy + 10,
      15,
      i >= 0 ? PALETTE.collarWhite : PALETTE.collarIce,
      0.76,
      7
    );
  }

  return layer;
}

function buildEarLayer(side: -1 | 1): CanvasLayer {
  const w = 120;
  const h = 166;
  const layer = createOffscreenLayer(w, h, w / 2, h / 2);
  const { ctx } = layer;
  const ox = layer.originX;
  const oy = layer.originY;
  const rng = new SeededRng(side === -1 ? 4001 : 4002);

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(side, 1);

  // Subtle tucked delicate ear silhouette — matches warm peach/coral lit ear on reference!
  ctx.beginPath();
  ctx.moveTo(-22, -46);
  ctx.bezierCurveTo(-2, -68, 32, -60, 36, -18);
  ctx.bezierCurveTo(38, 22, 28, 56, 8, 66);
  ctx.bezierCurveTo(-10, 74, -24, 58, -24, 34);
  ctx.closePath();

  const earGrad = ctx.createLinearGradient(-15, -55, 36, 65);
  earGrad.addColorStop(0, PALETTE.skinPeach);
  earGrad.addColorStop(0.55, PALETTE.skinSalmon);
  earGrad.addColorStop(1, PALETTE.skinCoralDeep);
  ctx.fillStyle = earGrad;
  ctx.fill();

  ctx.save();
  ctx.clip();
  // Soft inner concha shadow
  ctx.fillStyle = 'rgba(154, 54, 42, 0.56)';
  ctx.beginPath();
  ctx.ellipse(2, 12, 16, 26, 0.12, 0, Math.PI * 2);
  ctx.fill();
  // Warm peach rim light along top helix & antihelix
  scumbleImpasto(ctx, rng, 18, -22, 16, 30, 36, [PALETTE.skinPeachLight, PALETTE.skinPeach], 0.3, 0.3, 8, 22, 4, 9, 0.72);
  taperedHairCurve(ctx, -4, -42, 24, -46, 28, -10, 14, 24, 2.8, 4.4, 1.8, '#7B2C24', 0.52);
  // Subtle peach earlobe bounce
  scumbleImpasto(ctx, rng, 4, 48, 14, 12, 22, [PALETTE.skinPeach, PALETTE.skinSalmonLight], 0, 0.3, 6, 16, 4, 8, 0.7);
  ctx.restore();
  ctx.restore();

  return layer;
}

function buildFaceBaseLayer(): CanvasLayer {
  const w = 620;
  const h = 680;
  const layer = createOffscreenLayer(w, h, w / 2, h / 2);
  const { ctx } = layer;
  const ox = layer.originX;
  const oy = layer.originY;
  const rng = new SeededRng(5005);

  // Expressive youthful oval-heart face — complete forehead, cheekbones, smooth jaw, tapered chin!
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ox, oy - 295);
  ctx.bezierCurveTo(ox + 168, oy - 295, ox + 236, oy - 190, ox + 236, oy - 48);
  ctx.bezierCurveTo(ox + 236, oy + 78, ox + 190, oy + 190, ox + 96, oy + 244);
  ctx.bezierCurveTo(ox + 52, oy + 268, ox + 22, oy + 278, ox, oy + 278);
  ctx.bezierCurveTo(ox - 22, oy + 278, ox - 52, oy + 268, ox - 96, oy + 244);
  ctx.bezierCurveTo(ox - 190, oy + 190, ox - 236, oy + 78, ox - 236, oy - 48);
  ctx.bezierCurveTo(ox - 236, oy - 190, ox - 168, oy - 295, ox, oy - 295);
  ctx.closePath();

  // Luminous base underpainting transitioning seamlessly from cool slate to radiant warm peach
  const skinGrad = ctx.createLinearGradient(ox, oy - 250, ox, oy + 275);
  skinGrad.addColorStop(0, PALETTE.shadowDeep);
  skinGrad.addColorStop(0.32, PALETTE.shadowMid);
  skinGrad.addColorStop(0.47, PALETTE.shadowLight);
  skinGrad.addColorStop(0.55, PALETTE.skinPeachLight);
  skinGrad.addColorStop(0.84, PALETTE.skinPeach);
  skinGrad.addColorStop(1, PALETTE.skinSalmonLight);
  ctx.fillStyle = skinGrad;
  ctx.fill();

  ctx.save();
  ctx.clip();

  // 1) Cool slate-periwinkle forehead cast shadow (layered broad painterly planes)
  scumbleImpasto(
    ctx,
    rng,
    ox,
    oy - 140,
    260,
    185,
    260,
    [PALETTE.shadowDeep, PALETTE.shadowMid, PALETTE.shadowLight, PALETTE.shadowSoft, '#8791A6'],
    -0.08,
    0.45,
    28,
    88,
    12,
    30,
    0.52
  );

  // Subtle warm salmon transition bleeding up near lower cheeks & outer temples
  scumbleImpasto(
    ctx,
    rng,
    ox + 198,
    oy - 45,
    62,
    78,
    55,
    [PALETTE.skinPeach, PALETTE.skinSalmonLight],
    0.15,
    0.35,
    16,
    46,
    8,
    18,
    0.36
  );

  // 2) Luminous warm peach midface glow (smooth radiant light plane under the shadow edge!)
  const sunGrad = ctx.createRadialGradient(ox + 16, oy + 148, 28, ox + 10, oy + 142, 232);
  sunGrad.addColorStop(0, PALETTE.skinCream);
  sunGrad.addColorStop(0.58, PALETTE.skinPeachLight);
  sunGrad.addColorStop(0.92, PALETTE.skinPeach);
  sunGrad.addColorStop(1, 'rgba(240, 151, 130, 0)');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.ellipse(ox + 8, oy + 148, 240, 178, -0.02, 0, Math.PI * 2);
  ctx.fill();

  // 3) Rich, COHESIVE dry-brush salmon/coral cheeks — overlapping flat-brush planes (NO confetti!)
  scumbleImpasto(
    ctx,
    rng,
    ox - 138,
    oy + 84,
    124,
    82,
    260,
    [PALETTE.skinSalmon, PALETTE.skinCoral, PALETTE.skinSalmonLight, PALETTE.skinPeachLight],
    -0.16,
    0.38,
    22,
    64,
    9,
    24,
    0.66
  );
  scumbleImpasto(
    ctx,
    rng,
    ox + 142,
    oy + 88,
    124,
    82,
    260,
    [PALETTE.skinSalmon, PALETTE.skinCoral, PALETTE.skinSalmonLight, PALETTE.skinPeachLight],
    0.16,
    0.38,
    22,
    64,
    9,
    24,
    0.66
  );

  // Warm coral blush sweep straight across the nose bridge linking both cheeks
  scumbleImpasto(
    ctx,
    rng,
    ox,
    oy + 64,
    125,
    46,
    150,
    [PALETTE.skinSalmonLight, PALETTE.skinSalmon, PALETTE.skinPeachLight, PALETTE.skinCoral],
    0.0,
    0.32,
    20,
    58,
    8,
    20,
    0.58
  );

  // Soften upper-cheek transition right across the nose bridge so slate blends organically into salmon
  scumbleImpasto(
    ctx,
    rng,
    ox,
    oy + 24,
    205,
    40,
    130,
    [PALETTE.shadowLight, PALETTE.skinPeachLight, PALETTE.skinSalmonLight, PALETTE.skinSalmon],
    0.0,
    0.26,
    28,
    72,
    12,
    26,
    0.46
  );

  // Irregular painterly horizontal transition right at the eye-socket shadow line!
  for (let i = 0; i < 48; i++) {
    const lx = ox - 236 + i * 10;
    const wave = Math.sin(i * 0.24) * 14 + rng.range(-10, 10);
    const ly = oy + 22 + wave;
    dryBrushStroke(
      ctx,
      rng,
      lx - rng.range(18, 42),
      ly + rng.range(-5, 5),
      lx + rng.range(18, 42),
      ly + rng.range(-5, 5),
      rng.range(14, 28),
      rng.pick([PALETTE.skinPeachLight, PALETTE.skinSalmonLight, PALETTE.skinSalmon, PALETTE.shadowLight]),
      rng.range(0.32, 0.56),
      8
    );
  }

  // Smooth luminous peach-cream center cheek & chin tip highlights
  scumbleImpasto(
    ctx,
    rng,
    ox + 6,
    oy + 146,
    128,
    72,
    145,
    [PALETTE.skinCream, PALETTE.skinPeachLight, PALETTE.skinPeach],
    0.02,
    0.35,
    18,
    54,
    9,
    22,
    0.62
  );
  scumbleImpasto(
    ctx,
    rng,
    ox,
    oy + 242,
    68,
    34,
    70,
    [PALETTE.skinCream, PALETTE.skinPeachLight, PALETTE.skinSalmonLight],
    0,
    0.28,
    16,
    40,
    8,
    18,
    0.66
  );

  // Soft depth occlusion halos around eye sockets
  for (const ex of [RIG_ANCHORS.leftEye.x, RIG_ANCHORS.rightEye.x]) {
    const sg = ctx.createRadialGradient(ox + ex, oy + RIG_ANCHORS.leftEye.y - 8, 28, ox + ex, oy + RIG_ANCHORS.leftEye.y, 118);
    sg.addColorStop(0, 'rgba(34, 44, 64, 0.34)');
    sg.addColorStop(0.62, 'rgba(72, 86, 110, 0.14)');
    sg.addColorStop(1, 'rgba(72, 86, 110, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(ox + ex, oy + RIG_ANCHORS.leftEye.y, 118, 0, Math.PI * 2);
    ctx.fill();
  }

  // Delicate terracotta-coral outer jaw contour framing chin & cheeks cleanly
  dryBrushStroke(ctx, rng, ox - 155, oy + 205, ox - 18, oy + 276, 14, PALETTE.skinCoralDeep, 0.38, 7);
  dryBrushStroke(ctx, rng, ox + 18, oy + 276, ox + 155, oy + 205, 14, PALETTE.skinCoralDeep, 0.42, 7);

  ctx.restore();
  ctx.restore();

  return layer;
}

function buildNoseLayer(): CanvasLayer {
  const w = 156;
  const h = 150;
  const layer = createOffscreenLayer(w, h, w / 2, h / 2);
  const { ctx } = layer;
  const ox = layer.originX;
  const oy = layer.originY;
  const rng = new SeededRng(6006);

  // Soft continuous terracotta-coral nose bridge wash
  const bridgeGrad = ctx.createRadialGradient(ox - 2, oy - 6, 8, ox, oy + 4, 58);
  bridgeGrad.addColorStop(0, 'rgba(220, 96, 74, 0.72)');
  bridgeGrad.addColorStop(0.58, 'rgba(232, 122, 98, 0.42)');
  bridgeGrad.addColorStop(1, 'rgba(232, 122, 98, 0)');
  ctx.fillStyle = bridgeGrad;
  ctx.beginPath();
  ctx.ellipse(ox, oy - 2, 48, 56, 0, 0, Math.PI * 2);
  ctx.fill();

  // Warm mauve-slate underside cast shadow plane
  scumbleImpasto(
    ctx,
    rng,
    ox + 1,
    oy + 27,
    46,
    18,
    48,
    ['#8C615D', '#A46458', '#73565A', PALETTE.skinTerracotta],
    0.04,
    0.25,
    12,
    30,
    6,
    14,
    0.58
  );

  // Smooth sculpted button nose tip in warm coral & salmon impasto
  scumbleImpasto(
    ctx,
    rng,
    ox - 4,
    oy + 8,
    34,
    24,
    56,
    [PALETTE.skinCoral, PALETTE.skinSalmon, PALETTE.skinTerracotta],
    -0.06,
    0.3,
    12,
    28,
    6,
    14,
    0.62
  );

  // Luminous peach-cream highlight right along nose bridge & tip
  const hlG = ctx.createRadialGradient(ox + 6, oy - 6, 2, ox + 6, oy - 6, 24);
  hlG.addColorStop(0, 'rgba(253, 228, 218, 0.85)');
  hlG.addColorStop(1, 'rgba(253, 228, 218, 0)');
  ctx.fillStyle = hlG;
  ctx.beginPath();
  ctx.ellipse(ox + 6, oy - 4, 18, 26, -0.06, 0, Math.PI * 2);
  ctx.fill();

  // Soft sculpted nostril wing edges
  dryBrushStroke(ctx, rng, ox - 42, oy + 12, ox - 30, oy + 26, 6, PALETTE.skinTerracotta, 0.56, 4);
  dryBrushStroke(ctx, rng, ox + 42, oy + 12, ox + 30, oy + 26, 6, PALETTE.skinTerracotta, 0.56, 4);

  // Soft painterly dark-espresso asymmetrical nostrils
  const drawNostril = (nx: number, ny: number, rx: number, ry: number, rot: number) => {
    ctx.save();
    ctx.translate(nx, ny);
    ctx.rotate(rot);
    const ng = ctx.createRadialGradient(0, 0, 2, 0, 0, rx + 5);
    ng.addColorStop(0, PALETTE.nostrilDark);
    ng.addColorStop(0.65, PALETTE.nostrilMid);
    ng.addColorStop(1, 'rgba(72, 36, 28, 0)');
    ctx.fillStyle = ng;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx + 4, ry + 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  drawNostril(ox - 24, oy + 21, 10.5, 6.2, 0.28);
  drawNostril(ox + 25, oy + 20, 9.8, 5.8, -0.32);

  return layer;
}

function buildBrowLayer(side: -1 | 1): CanvasLayer {
  const w = 180;
  const h = 76;
  const layer = createOffscreenLayer(w, h, w / 2, h / 2);
  const { ctx } = layer;
  const ox = layer.originX;
  const oy = layer.originY;
  const rng = new SeededRng(side === -1 ? 7001 : 7002);

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(side, 1);

  // Lush soft charcoal-navy broken dry-brush eyebrow matching reference
  dryBrushStroke(ctx, rng, -72, 4, 2, -11, 22, '#0B1826', 0.88, 12);
  dryBrushStroke(ctx, rng, -4, -11, 70, 6, 18, '#0B1826', 0.84, 10);
  scumbleImpasto(ctx, rng, -6, -4, 62, 11, 44, [PALETTE.hairVoid, '#142230', '#2D3A4D'], -0.05, 0.22, 12, 28, 4, 9, 0.72);

  ctx.restore();
  return layer;
}

function buildIrisLayer(side: -1 | 1): CanvasLayer {
  const size = 152;
  const layer = createOffscreenLayer(size, size, size / 2, size / 2);
  const { ctx } = layer;
  const ox = layer.originX;
  const oy = layer.originY;
  const r = 59;
  const rng = new SeededRng(side === -1 ? 8001 : 8002);

  ctx.save();
  ctx.beginPath();
  ctx.arc(ox, oy, r, 0, Math.PI * 2);
  const g = ctx.createRadialGradient(ox, oy + 6, r * 0.35, ox, oy, r);
  g.addColorStop(0, PALETTE.irisBright);
  g.addColorStop(0.58, PALETTE.irisMid);
  g.addColorStop(0.84, PALETTE.irisDeep);
  g.addColorStop(1, PALETTE.irisVoid);
  ctx.fillStyle = g;
  ctx.fill();

  ctx.save();
  ctx.clip();

  // Rich radial cobalt painterly brush texture
  for (let i = 0; i < 92; i++) {
    const a = (i / 92) * Math.PI * 2 + rng.range(-0.04, 0.04);
    const r0 = rng.range(r * 0.42, r * 0.56);
    const r1 = rng.range(r * 0.78, r * 1.0);
    const col =
      Math.sin(a) > 0.08
        ? rng.pick([PALETTE.irisBright, PALETTE.irisGlow, PALETTE.irisMid])
        : rng.pick([PALETTE.irisDeep, PALETTE.irisMid, PALETTE.irisVoid]);
    dryBrushStroke(
      ctx,
      rng,
      ox + Math.cos(a) * r0,
      oy + Math.sin(a) * r0,
      ox + Math.cos(a) * r1,
      oy + Math.sin(a) * r1,
      rng.range(2.8, 6.8),
      col,
      rng.range(0.52, 0.92),
      4
    );
  }

  // Luminous cerulean lower crescent glow
  const glowG = ctx.createRadialGradient(ox, oy + r * 0.62, 6, ox, oy + r * 0.62, r * 0.58);
  glowG.addColorStop(0, 'rgba(115, 186, 240, 0.62)');
  glowG.addColorStop(1, 'rgba(115, 186, 240, 0)');
  ctx.fillStyle = glowG;
  ctx.beginPath();
  ctx.arc(ox, oy + r * 0.62, r * 0.58, 0, Math.PI * 2);
  ctx.fill();

  // Thick deep navy-black limbal ring
  ctx.strokeStyle = PALETTE.irisVoid;
  ctx.lineWidth = 8.5;
  ctx.beginPath();
  ctx.arc(ox, oy, r - 3, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
  ctx.restore();

  return layer;
}

function buildUpperLipLayer(): CanvasLayer {
  const w = 186;
  const h = 80;
  const layer = createOffscreenLayer(w, h, w / 2, h / 2 + 12);
  const { ctx } = layer;
  const ox = layer.originX;
  const oy = layer.originY;
  const rng = new SeededRng(9001);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ox - 68, oy + 2);
  ctx.bezierCurveTo(ox - 44, oy - 16, ox - 18, oy - 24, ox - 8, oy - 19);
  ctx.quadraticCurveTo(ox, oy - 14, ox + 8, oy - 19);
  ctx.bezierCurveTo(ox + 18, oy - 24, ox + 44, oy - 16, ox + 68, oy + 2);
  ctx.bezierCurveTo(ox + 34, oy + 4, ox - 34, oy + 4, ox - 68, oy + 2);
  ctx.closePath();

  const g = ctx.createLinearGradient(ox, oy - 24, ox, oy + 4);
  g.addColorStop(0, PALETTE.lipUpperLight);
  g.addColorStop(0.55, PALETTE.lipUpper);
  g.addColorStop(1, PALETTE.lipUpperDeep);
  ctx.fillStyle = g;
  ctx.fill();

  ctx.save();
  ctx.clip();
  scumbleImpasto(
    ctx,
    rng,
    ox,
    oy - 9,
    62,
    14,
    56,
    [PALETTE.lipUpperDeep, PALETTE.lipUpper, PALETTE.lipUpperLight],
    0,
    0.18,
    12,
    30,
    5,
    10,
    0.66
  );
  dryBrushStroke(ctx, rng, ox - 30, oy - 17, ox - 4, oy - 16, 4.5, PALETTE.skinPeachLight, 0.42, 4);
  dryBrushStroke(ctx, rng, ox + 4, oy - 16, ox + 30, oy - 17, 4.5, PALETTE.skinPeachLight, 0.38, 4);
  ctx.restore();
  ctx.restore();

  return layer;
}

function buildLowerLipLayer(): CanvasLayer {
  const w = 186;
  const h = 84;
  const layer = createOffscreenLayer(w, h, w / 2, h / 2 - 14);
  const { ctx } = layer;
  const ox = layer.originX;
  const oy = layer.originY;
  const rng = new SeededRng(9002);

  // Soft shadow dip right beneath lower lip
  const underG = ctx.createRadialGradient(ox, oy + 24, 6, ox, oy + 26, 46);
  underG.addColorStop(0, 'rgba(182, 70, 52, 0.44)');
  underG.addColorStop(1, 'rgba(182, 70, 52, 0)');
  ctx.fillStyle = underG;
  ctx.beginPath();
  ctx.ellipse(ox, oy + 26, 48, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ox - 62, oy - 2);
  ctx.bezierCurveTo(ox - 28, oy - 4, ox + 28, oy - 4, ox + 62, oy - 2);
  ctx.bezierCurveTo(ox + 40, oy + 21, ox + 18, oy + 26, ox, oy + 26);
  ctx.bezierCurveTo(ox - 18, oy + 26, ox - 40, oy + 21, ox - 62, oy - 2);
  ctx.closePath();

  const g = ctx.createLinearGradient(ox, oy - 2, ox, oy + 26);
  g.addColorStop(0, PALETTE.lipUpperDeep);
  g.addColorStop(0.26, PALETTE.lipLower);
  g.addColorStop(0.84, PALETTE.lipLowerLight);
  g.addColorStop(1, PALETTE.skinCoralDeep);
  ctx.fillStyle = g;
  ctx.fill();

  ctx.save();
  ctx.clip();
  scumbleImpasto(
    ctx,
    rng,
    ox,
    oy + 11,
    54,
    14,
    54,
    [PALETTE.lipLower, PALETTE.lipLowerLight, PALETTE.lipUpper],
    0,
    0.18,
    12,
    28,
    5,
    10,
    0.66
  );
  // Soft warm specular sheen on center lower lip
  const hlG = ctx.createRadialGradient(ox - 4, oy + 9, 2, ox - 4, oy + 9, 22);
  hlG.addColorStop(0, 'rgba(253, 228, 218, 0.72)');
  hlG.addColorStop(1, 'rgba(253, 228, 218, 0)');
  ctx.fillStyle = hlG;
  ctx.beginPath();
  ctx.ellipse(ox - 4, oy + 9, 22, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();

  return layer;
}

export function crownOutline(ox: number, oy: number): Path2D {
  const path = new Path2D();
  path.moveTo(ox - 318, oy - 48);
  path.bezierCurveTo(ox - 322, oy - 262, ox - 188, oy - 356, ox, oy - 360);
  path.bezierCurveTo(ox + 188, oy - 356, ox + 322, oy - 262, ox + 318, oy - 48);
  // Expressive asymmetrical sweeping bangs arch dipping gracefully over center & right brow
  path.bezierCurveTo(ox + 262, oy - 62, ox + 215, oy - 98, ox + 178, oy - 118);
  path.bezierCurveTo(ox + 132, oy - 142, ox + 72, oy - 78, ox + 18, oy - 92);
  path.bezierCurveTo(ox - 28, oy - 104, ox - 68, oy - 154, ox - 118, oy - 134);
  path.bezierCurveTo(ox - 168, oy - 114, ox - 218, oy - 76, ox - 265, oy - 62);
  path.closePath();

  return path;
}

function buildFrontCrownLayer(): CanvasLayer {
  const w = 780;
  const h = 440;
  const layer = createOffscreenLayer(w, h, w / 2, h - 60);
  const { ctx } = layer;
  const ox = layer.originX;
  const oy = layer.originY;
  const rng = new SeededRng(11001);

  // Lush asymmetrical sweeping bangs cap draped gracefully across forehead!
  ctx.save();
  const cg = ctx.createLinearGradient(ox, oy - 360, ox, oy - 62);
  cg.addColorStop(0, PALETTE.hairCobaltDark);
  cg.addColorStop(0.28, PALETTE.hairIndigo);
  cg.addColorStop(0.68, PALETTE.hairNavy);
  cg.addColorStop(1, PALETTE.hairVoid);
  ctx.fillStyle = cg;
  const crown = crownOutline(ox, oy);
  ctx.fill(crown);

  ctx.save();
  ctx.clip(crown);
  // Vivid cobalt crown impasto sweeping across top dome
  scumbleImpasto(
    ctx,
    rng,
    ox + 10,
    oy - 285,
    275,
    88,
    185,
    [PALETTE.hairCobaltDark, PALETTE.hairCobalt, PALETTE.hairCobaltBright, PALETTE.hairIndigo],
    0.04,
    0.35,
    26,
    78,
    8,
    22,
    0.74
  );
  // Deep ink directional flowing strand bands
  scumbleImpasto(
    ctx,
    rng,
    ox,
    oy - 190,
    305,
    130,
    145,
    [PALETTE.hairVoid, PALETTE.hairNavy, PALETTE.hairIndigo, PALETTE.hairCobaltDark],
    1.42,
    0.35,
    38,
    98,
    8,
    22,
    0.66
  );
  ctx.restore();
  ctx.restore();

  // Subtle loose backlit coral/sky filaments sweeping across crown
  for (let i = 0; i < 12; i++) {
    const x0 = ox + rng.range(-240, 240);
    const y0 = oy - rng.range(220, 325);
    taperedHairCurve(
      ctx,
      x0,
      y0,
      x0 + rng.range(-55, 55),
      y0 - rng.range(18, 52),
      x0 + rng.range(-85, 85),
      y0 + rng.range(15, 58),
      x0 + rng.range(-125, 125),
      y0 + rng.range(25, 78),
      1.6,
      1.0,
      0.25,
      rng.next() < 0.62 ? PALETTE.skinSalmon : PALETTE.hairCobaltBright,
      rng.range(0.42, 0.78)
    );
  }

  return layer;
}

/** Build 14 lush, soft, curved spring-simulated hair clumps & looping brow tendrils. */
function buildHairStrandLayers(): CanvasLayer[] {
  const rng = new SeededRng(12001);
  const layers: CanvasLayer[] = [];

  const makeBangClump = (
    w: number,
    h: number,
    curveX: number,
    thick: number,
    tipLen: number,
    withCoral: boolean
  ): CanvasLayer => {
    const l = createOffscreenLayer(w, h, w / 2, 22);
    const { ctx } = l;
    const ox = l.originX;
    // Soft fuller feathered lock — blends organically with crown instead of spiky triangles!
    taperedHairCurve(
      ctx,
      ox - thick * 0.18,
      -8,
      ox + curveX * 0.45,
      tipLen * 0.34,
      ox + curveX * 0.92,
      tipLen * 0.72,
      ox + curveX * 1.04,
      tipLen,
      thick * 1.08,
      thick * 0.68,
      2.0,
      PALETTE.hairNavy,
      0.95
    );
    taperedHairCurve(
      ctx,
      ox + thick * 0.18,
      0,
      ox + curveX * 0.5 + 8,
      tipLen * 0.38,
      ox + curveX * 0.95 + 4,
      tipLen * 0.74,
      ox + curveX + 10,
      tipLen * 0.88,
      thick * 0.58,
      thick * 0.34,
      0.8,
      PALETTE.hairVoid,
      0.9
    );
    dryBrushStroke(
      ctx,
      rng,
      ox,
      4,
      ox + curveX * 0.48,
      tipLen * 0.46,
      thick * 0.38,
      rng.pick([PALETTE.hairCobaltDark, PALETTE.hairCobalt]),
      0.48,
      6
    );
    for (let i = 0; i < 3; i++) {
      const off = rng.range(-thick * 0.25, thick * 0.25);
      taperedHairCurve(
        ctx,
        ox + off,
        12,
        ox + curveX * 0.5 + off,
        tipLen * 0.52,
        ox + curveX + rng.range(-12, 12),
        tipLen * 0.86,
        ox + curveX + rng.range(-20, 20),
        tipLen + rng.range(4, 24),
        3.2,
        1.5,
        0.3,
        withCoral && i === 2 ? PALETTE.skinSalmon : PALETTE.hairVoid,
        rng.range(0.55, 0.9)
      );
    }
    return l;
  };

  // 0..5: Layered asymmetrical sweeping bangs (swept organically right & left, NO even teeth!)
  layers.push(makeBangClump(190, 250, -48, 62, 174, true));
  layers.push(makeBangClump(180, 240, -30, 56, 138, false));
  layers.push(makeBangClump(180, 225, 22, 52, 126, false));
  layers.push(makeBangClump(190, 245, 34, 62, 152, true));
  layers.push(makeBangClump(190, 245, 42, 54, 146, false));
  layers.push(makeBangClump(195, 260, 50, 62, 184, true));

  // 6..7: Signature fine looping ink curls floating gracefully across the forehead & brows!
  for (const dir of [-1, 1]) {
    const l = createOffscreenLayer(220, 180, 110, 14);
    const { ctx } = l;
    const ox = l.originX;
    taperedHairCurve(
      ctx,
      ox,
      0,
      ox + dir * 34,
      58,
      ox - dir * 36,
      118,
      ox - dir * 74,
      86,
      3.6,
      2.2,
      0.4,
      PALETTE.hairVoid,
      0.92
    );
    taperedHairCurve(
      ctx,
      ox + dir * 14,
      4,
      ox + dir * 52,
      52,
      ox - dir * 12,
      132,
      ox - dir * 64,
      102,
      2.4,
      1.6,
      0.35,
      PALETTE.hairNavy,
      0.86
    );
    taperedHairCurve(
      ctx,
      ox - dir * 8,
      4,
      ox + dir * 14,
      72,
      ox - dir * 24,
      108,
      ox - dir * 50,
      126,
      1.4,
      0.9,
      0.25,
      PALETTE.skinSalmon,
      0.55
    );
    layers.push(l);
  }

  // 8..11: Lush rounded side bob locks wrapping around ears & curving beneath jawline
  for (const side of [-1, 1]) {
    const lUpper = createOffscreenLayer(200, 320, 100, 20);
    taperedHairCurve(
      lUpper.ctx,
      100,
      -4,
      100 + side * 44,
      82,
      100 + side * 46,
      195,
      100 + side * 10,
      274,
      74,
      62,
      10,
      PALETTE.hairNavy,
      0.96
    );
    dryBrushStroke(lUpper.ctx, rng, 100, 12, 100 + side * 30, 150, 24, PALETTE.hairCobaltDark, 0.48, 7);
    dryBrushStroke(lUpper.ctx, rng, 100 + side * 14, 130, 100 + side * 20, 246, 18, PALETTE.hairRustMid, 0.56, 6);
    layers.push(lUpper);

    const lLower = createOffscreenLayer(200, 270, 100, 18);
    taperedHairCurve(
      lLower.ctx,
      100,
      -4,
      100 + side * 38,
      78,
      100 + side * 4,
      165,
      100 - side * 56,
      218,
      64,
      46,
      4,
      PALETTE.hairVoid,
      0.94
    );
    dryBrushStroke(lLower.ctx, rng, 100 + side * 8, 22, 100 - side * 20, 168, 20, PALETTE.hairRustMid, 0.66, 7);
    dryBrushStroke(lLower.ctx, rng, 100 - side * 4, 88, 100 - side * 44, 204, 12, PALETTE.hairRustLight, 0.56, 5);
    layers.push(lLower);
  }

  // 12..13: Delicate crown flyaways
  for (const dir of [-1, 1]) {
    const l = createOffscreenLayer(180, 120, 90, 88);
    taperedHairCurve(
      l.ctx,
      90,
      84,
      90 + dir * 24,
      34,
      90 + dir * 64,
      20,
      90 + dir * 82,
      44,
      3.0,
      1.8,
      0.35,
      PALETTE.hairNavy,
      0.86
    );
    taperedHairCurve(
      l.ctx,
      90 + dir * 8,
      80,
      90 + dir * 32,
      42,
      90 + dir * 58,
      16,
      90 + dir * 74,
      26,
      1.6,
      1.0,
      0.25,
      PALETTE.hairCobaltBright,
      0.7
    );
    layers.push(l);
  }

  return layers;
}

function buildAmbientSpecks(): AmbientSpeck[] {
  const rng = new SeededRng(15001);
  const specks: AmbientSpeck[] = [];
  for (let i = 0; i < 42; i++) {
    const side = rng.next();
    let x = rng.range(-580, 580);
    let y = rng.range(-480, 480);
    if (Math.hypot(x / 300, y / 330) < 1.05) {
      x = (side < 0.5 ? -1 : 1) * rng.range(340, 590);
    }
    specks.push({
      x,
      y,
      vx: rng.range(-4, 4),
      vy: rng.range(-7, -1.8),
      size: rng.range(1.8, 5.2),
      color: rng.pick([
        PALETTE.skinCoral,
        PALETTE.skinSalmon,
        PALETTE.bgSky,
        PALETTE.collarWhite,
      ]),
      alpha: rng.range(0.28, 0.72),
      rot: rng.range(0, Math.PI * 2),
      rotVel: rng.range(-0.5, 0.5),
      phase: rng.range(0, Math.PI * 2),
    });
  }
  return specks;
}

let cachedAssets: PortraitAssets | undefined;

export function buildPortraitAssets(includeBackground = true): PortraitAssets {
  if (cachedAssets) {
    if (includeBackground && cachedAssets.background.width === 1) cachedAssets.background = buildBackgroundLayer();
    return cachedAssets;
  }
  cachedAssets = {
    background: includeBackground ? buildBackgroundLayer() : createOffscreenLayer(1, 1),
    backHair: buildBackHairLayer(),
    neckCollar: buildNeckAndCollarLayer(),
    leftEar: buildEarLayer(-1),
    rightEar: buildEarLayer(1),
    faceBase: buildFaceBaseLayer(),
    nose: buildNoseLayer(),
    leftBrow: buildBrowLayer(-1),
    rightBrow: buildBrowLayer(1),
    leftIris: buildIrisLayer(-1),
    rightIris: buildIrisLayer(1),
    upperLip: buildUpperLipLayer(),
    lowerLip: buildLowerLipLayer(),
    frontCrown: buildFrontCrownLayer(),
    hairStrands: buildHairStrandLayers(),
    ambientSpecks: buildAmbientSpecks(),
  };
  return cachedAssets;
}
