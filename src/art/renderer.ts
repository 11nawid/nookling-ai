import { finishBust } from './finishBust';
import { crownOutline } from './layers';
import { drawCurrent } from './water';
import { CanvasLayer } from './brushes';
import { CHARACTER_MAP, MouthStyle } from './characters';
import { PALETTE, PortraitAssets } from './layers';
import { RIG_ANCHORS, RigState, clamp, lerp } from './math';

function drawLayer(ctx: CanvasRenderingContext2D, layer: CanvasLayer, x = 0, y = 0): void {
  ctx.drawImage(layer.canvas, x - layer.originX, y - layer.originY);
}

/**
 * Draw one deeply expressive painterly eye supporting:
 * - Real-time tracking iris & dilating/shrinking pupil
 * - Smooth blinking eyelids
 * - Happy crinkled smiling lower-lid crescent (laugh / happy / excited / love)
 * - Glistening watery lower-lid pool (sad / cry / laugh)
 * - Angry upper-lid tension & glare
 */
function drawEye(
  ctx: CanvasRenderingContext2D,
  side: -1 | 1,
  assets: PortraitAssets,
  rig: RigState,
  x: number,
  y: number
): void {
  const rx = RIG_ANCHORS.leftEye.rx * 1.07;
  const ry = RIG_ANCHORS.leftEye.ry * 1.08;
  const gaze = side === -1 ? rig.leftGaze : rig.rightGaze;
  const flinch = side === -1 ? rig.leftWink : rig.rightWink;
  const blink = clamp(Math.max(rig.blink.amount, flinch * 0.92), 0, 1);

  const eb = rig.expressionBlend;
  const targetOpen = clamp(eb.lidOpenness + rig.surprisePulse * 0.14, 0.36, 1.24);
  const openFrac = targetOpen * (1 - blink);
  const squint = clamp(eb.happySquint, 0, 1);
  const tear = clamp(eb.tearLevel, 0, 1);
  const anger = clamp(eb.angerLevel, 0, 1);

  const innerX = -side * rx * 0.92;
  const outerX = side * rx * 1.02;
  const innerY = 12 + anger * 8;
  const outerY = 4 - (1 - blink) * 4 - anger * 6;

  const lidMeetY = 19 - squint * 10;
  const upperPeakY = lerp(lidMeetY, -ry * 1.24 * targetOpen + anger * 10, 1 - blink);
  // Happy squint lifts the lower lid into a joyful upward smiling crescent!
  const baseLowerDip = ry * 0.92 * Math.min(1.06, targetOpen) - squint * 46;
  const lowerDipY = lerp(lidMeetY, baseLowerDip, 1 - blink);

  const buildAperturePath = () => {
    ctx.beginPath();
    ctx.moveTo(innerX, lerp(lidMeetY, innerY, 1 - blink * 0.5));
    ctx.bezierCurveTo(
      innerX + side * rx * 0.34,
      upperPeakY + anger * 12 * (1 - blink),
      outerX - side * rx * 0.30,
      upperPeakY - 6 * (1 - blink) - anger * 4 * (1 - blink),
      outerX,
      lerp(lidMeetY, outerY, 1 - blink * 0.5)
    );
    // Curve lower lid gently UP when laughing/smiling!
    const lowerCtrlY = squint > 0.35 ? lerp(lowerDipY, upperPeakY + 34, (squint - 0.35) * 0.9) : lowerDipY;
    ctx.bezierCurveTo(
      outerX - side * rx * 0.28,
      lowerCtrlY,
      innerX + side * rx * 0.32,
      lowerCtrlY + 2 * (1 - blink),
      innerX,
      lerp(lidMeetY, innerY, 1 - blink * 0.5)
    );
    ctx.closePath();
  };

  ctx.save();
  ctx.translate(x, y);

  // Soft painterly eyelid crease
  ctx.save();
  ctx.strokeStyle = 'rgba(28, 36, 52, 0.32)';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(innerX * 0.85, upperPeakY - 14);
  ctx.quadraticCurveTo(side * 6, upperPeakY - 24, outerX * 0.9, upperPeakY - 8);
  ctx.stroke();
  ctx.restore();

  // Clip eyeball contents inside live animated eyelid opening
  ctx.save();
  buildAperturePath();
  ctx.clip();

  // 1) Cool off-white curved sclera
  const scleraG = ctx.createRadialGradient(gaze.x * 10, gaze.y * 8 + 8, 12, 0, 0, rx * 1.15);
  scleraG.addColorStop(0, '#EDF2F7');
  scleraG.addColorStop(0.66, '#D5DFE9');
  scleraG.addColorStop(1, '#98A8BD');
  ctx.fillStyle = scleraG;
  ctx.fillRect(-rx * 1.25, -ry * 1.4, rx * 2.5, ry * 2.8);

  // Inner tear-duct coral tint (slightly warmer when crying)
  const tdG = ctx.createRadialGradient(innerX + side * 6, innerY, 2, innerX + side * 6, innerY, 24);
  tdG.addColorStop(0, `rgba(218, 86, 68, ${0.52 + tear * 0.35})`);
  tdG.addColorStop(1, 'rgba(218, 86, 68, 0)');
  ctx.fillStyle = tdG;
  ctx.beginPath();
  ctx.arc(innerX + side * 6, innerY, 24, 0, Math.PI * 2);
  ctx.fill();

  // 2) Live tracking cobalt-cerulean painted iris
  const irisX = gaze.x * 26;
  const irisY = gaze.y * 19 + 4;
  const irisLayer = side === -1 ? assets.leftIris : assets.rightIris;
  const squashX = 1 - Math.abs(gaze.x) * 0.14;
  const squashY = 1 - Math.abs(gaze.y) * 0.08;

  ctx.save();
  ctx.translate(irisX, irisY);
  ctx.scale(squashX * 1.05, squashY * 1.05);
  drawLayer(ctx, irisLayer, 0, 0);

  // 3) Deep ink-black dilated/shrunk pupil
  const pupilR = 37.5 * rig.pupilScale;
  const pg = ctx.createRadialGradient(0, 0, pupilR * 0.78, 0, 0, pupilR + 3);
  pg.addColorStop(0, '#02070D');
  pg.addColorStop(0.86, '#040B14');
  pg.addColorStop(1, 'rgba(4, 11, 20, 0)');
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.arc(0, 0, pupilR + 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 4) Soft upper-eyelid shadow cast across upper sclera & iris
  const lidShadowG = ctx.createLinearGradient(0, upperPeakY - 12, 0, upperPeakY + 38);
  lidShadowG.addColorStop(0, `rgba(6, 18, 36, ${0.56 + anger * 0.18})`);
  lidShadowG.addColorStop(0.56, 'rgba(16, 36, 62, 0.22)');
  lidShadowG.addColorStop(1, 'rgba(16, 36, 62, 0)');
  ctx.fillStyle = lidShadowG;
  ctx.fillRect(-rx * 1.25, upperPeakY - 22, rx * 2.5, 62);

  // 5) Watery glistening tear meniscus along lower lid when sad/cry/laugh!
  if (tear > 0.12 && openFrac > 0.15) {
    ctx.save();
    ctx.globalAlpha = tear * 0.78;
    const tearG = ctx.createLinearGradient(0, lowerDipY - 22, 0, lowerDipY + 6);
    tearG.addColorStop(0, 'rgba(190, 226, 255, 0)');
    tearG.addColorStop(0.5, 'rgba(205, 236, 255, 0.65)');
    tearG.addColorStop(1, 'rgba(255, 255, 255, 0.92)');
    ctx.fillStyle = tearG;
    ctx.fillRect(-rx, lowerDipY - 22, rx * 2, 32);
    ctx.restore();
  }

  // 6) Crisp painterly catchlights (+ shimmering tear sparkle & heart gleam in love!)
  if (openFrac > 0.18) {
    const hlX = irisX - 18 + gaze.x * 2.5;
    const hlY = irisY - 20 + gaze.y * 2;
    ctx.save();
    ctx.globalAlpha = clamp(openFrac * 1.15, 0, 1);
    ctx.fillStyle = '#F7FBFF';
    ctx.beginPath();
    ctx.ellipse(hlX, hlY, 10.5 + tear * 2.5, 8.2 + tear * 1.5, -0.35, 0, Math.PI * 2);
    ctx.fill();

    // Secondary sky-blue glint (grows brighter & wobbles subtly when tearing up!)
    const wobble = tear > 0.2 ? Math.sin(rig.time * 9 + side) * 1.6 : 0;
    ctx.fillStyle = tear > 0.35 ? '#E6F5FF' : '#C6E2FA';
    ctx.beginPath();
    ctx.ellipse(irisX + 20 + wobble, irisY + 19, 4.4 + tear * 4.2, 3.4 + tear * 2.2, 0.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(244, 250, 255, 0.8)';
    ctx.beginPath();
    ctx.arc(hlX + 14, hlY - 5, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Tiny subtle pink heart gleam in iris during Love emotion
    if (eb.loveLevel > 0.35) {
      ctx.save();
      ctx.translate(irisX + 16, irisY + 12);
      ctx.scale(eb.loveLevel * 0.65, eb.loveLevel * 0.65);
      ctx.fillStyle = '#FFD3DE';
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.bezierCurveTo(-12, -2, -14, -14, -5, -14);
      ctx.bezierCurveTo(-1, -14, 0, -9, 0, -9);
      ctx.bezierCurveTo(0, -9, 1, -14, 5, -14);
      ctx.bezierCurveTo(14, -14, 12, -2, 0, 6);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  ctx.restore(); // end aperture clip

  // 7) Closing eyelid fold visible above the upper lash during blinks
  if (blink > 0.04) {
    ctx.save();
    const lidGrad = ctx.createLinearGradient(0, -ry * 1.15, 0, upperPeakY + 12);
    lidGrad.addColorStop(0, PALETTE.shadowMid);
    lidGrad.addColorStop(0.7, PALETTE.shadowLight);
    lidGrad.addColorStop(1, '#58647A');
    ctx.fillStyle = lidGrad;
    ctx.beginPath();
    ctx.moveTo(innerX - side * 6, -ry * 1.05);
    ctx.bezierCurveTo(innerX + side * rx * 0.3, -ry * 1.3, outerX - side * rx * 0.3, -ry * 1.3, outerX + side * 6, -ry * 1.0);
    ctx.lineTo(outerX + side * 4, lerp(lidMeetY, outerY, 1 - blink * 0.5) + 2);
    ctx.bezierCurveTo(
      outerX - side * rx * 0.32,
      upperPeakY + 2,
      innerX + side * rx * 0.34,
      upperPeakY + 4,
      innerX - side * 4,
      lerp(lidMeetY, innerY, 1 - blink * 0.5) + 2
    );
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 8) Thick velvety ink-black upper eyelash band
  ctx.save();
  ctx.fillStyle = PALETTE.hairVoid;
  ctx.strokeStyle = PALETTE.hairVoid;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(innerX - side * 4, lerp(lidMeetY, innerY, 1 - blink * 0.5) + 2);
  ctx.bezierCurveTo(
    innerX + side * rx * 0.3,
    upperPeakY - 19 * (1 - blink * 0.6) + anger * 12 * (1 - blink),
    outerX - side * rx * 0.24,
    upperPeakY - 24 * (1 - blink * 0.6) - anger * 4 * (1 - blink),
    outerX + side * 14,
    lerp(lidMeetY + 4, outerY - 2, 1 - blink * 0.5)
  );
  ctx.bezierCurveTo(
    outerX - side * rx * 0.26,
    upperPeakY + 6 - anger * 4 * (1 - blink),
    innerX + side * rx * 0.34,
    upperPeakY + 5 + anger * 12 * (1 - blink),
    innerX - side * 4,
    lerp(lidMeetY, innerY, 1 - blink * 0.5) + 2
  );
  ctx.closePath();
  ctx.fill();

  const tufts = [
    { t: 0.62, len: 14, tilt: 0.56, w: 6.5 },
    { t: 0.74, len: 19, tilt: 0.78, w: 8.0 },
    { t: 0.86, len: 23, tilt: 0.98, w: 8.5 },
    { t: 0.95, len: 19, tilt: 1.18, w: 7.0 },
  ];
  for (const tf of tufts) {
    const px = lerp(innerX, outerX, tf.t);
    const py =
      lerp(lerp(lidMeetY, innerY, 1 - blink * 0.5), upperPeakY - 6, Math.sin(tf.t * Math.PI)) -
      tf.t * 2 * (1 - blink);
    const a = -Math.PI / 2 + side * (tf.tilt + blink * 0.55);
    const tipX = px + Math.cos(a) * tf.len * (1 - blink * 0.18);
    const tipY = py + Math.sin(a) * tf.len * (1 - blink * 0.48);
    const nx = -Math.sin(a) * tf.w * 0.5;
    const ny = Math.cos(a) * tf.w * 0.5;
    ctx.beginPath();
    ctx.moveTo(px + nx, py + ny + 4);
    ctx.quadraticCurveTo((px + tipX) * 0.5 + side * 3, (py + tipY) * 0.5 + 1, tipX, tipY);
    ctx.quadraticCurveTo((px + tipX) * 0.5, (py + tipY) * 0.5 + 2, px - nx, py - ny + 4);
    ctx.closePath();
    ctx.fill();
  }

  // Soft lower lash line
  ctx.lineWidth = 2.8;
  ctx.globalAlpha = 0.62;
  ctx.beginPath();
  ctx.moveTo(innerX + side * 14, lerp(lidMeetY, innerY + 12, 1 - blink * 0.5));
  ctx.quadraticCurveTo(side * 8, lowerDipY + 4, outerX - side * 8, lerp(lidMeetY, outerY + 10, 1 - blink * 0.5));
  ctx.stroke();

  ctx.restore();
  ctx.restore();
}

/**
 * Anatomically grounded living painterly mouth driven by real 2nd-order muscle springs:
 * - Fixed upper maxilla teeth vs. mandible lower teeth riding downward with jawDrop
 * - Subtle hinging chin / mentolabial fold shading when the mandible opens
 * - Articulated painted tongue (back dorsum lift for K/G/R, tip behind ridge for L/T/D/N, protruding tip for TH)
 * - Firm bilabial seal compression (M/B/P) with pressed crease
 * - Labiodental tuck (F/V) drawing the lower lip visibly under/against the upper incisors
 * - Rounded orbicularis oris funnel (OO/W/SH/CH) & expressive smile/frown/smirk shapes
 */
export function drawAnatomicalMouth(
  ctx: CanvasRenderingContext2D,
  rig: RigState,
  style: MouthStyle = CHARACTER_MAP.cobalt.mouth,
  offsetY = 0,
  scaleFactor = 1
): void {
  const a = rig.articulators.pos;
  const mx = RIG_ANCHORS.mouth.x + rig.yaw * 10 + rig.mouthSkew * 14;
  const my = RIG_ANCHORS.mouth.y + offsetY + rig.pitch * 6;

  const open = clamp(rig.mouthOpen, 0, 1);
  const widthScale = clamp(rig.mouthWidth, 0.66, 1.32);
  const curve = clamp(rig.mouthCurve, -1, 1);
  const skew = clamp(rig.mouthSkew, -1, 1);
  const round = clamp(Math.max(rig.mouthRound, a.lipRound), 0, 1);
  const spread = clamp(a.lipSpread, 0, 1);
  const seal = clamp(a.bilabialClose, 0, 1);
  const lipTuck = clamp(Math.max(rig.mouthLipTuck, a.lipTuck), 0, 1);
  const teethShow = clamp(rig.mouthTeeth, 0, 1);

  // Physical mandible displacement (reduced firmly by bilabial M/B/P seal)
  const jawPx = clamp(a.jawDrop * (1 - seal * 0.94), 0, 1) * 40;
  const chinShift = jawPx * 0.34;

  // Commissure width responds to spread vs. orbicularis rounding
  const halfW = clamp(
    style.baseHalfW * widthScale * (1 - round * 0.34) * (1 + spread * 0.08 - seal * 0.04),
    24,
    84
  );

  // Subtle corner movement & asymmetric smirk/thinking skew
  const cornerLift = -curve * 22;
  const leftCornerY = cornerLift + skew * 11 - round * 2;
  const rightCornerY = cornerLift - skew * 14 - round * 2;
  const midCornerY = (leftCornerY + rightCornerY) * 0.5;

  // Upper lip stays closer to maxilla (lifts slightly on upperLipRaise / wide vowels)
  const upperLift = a.upperLipRaise * 8.5 + (rig.isSpeaking ? 0 : Math.max(0, curve) * 3.5);
  const idleDefaultGap = !rig.isSpeaking && rig.expression === 'wonder' && !style.petite ? 9.5 : 0;
  const idleDamp =
    !rig.isSpeaking &&
    style.petite &&
    (rig.expression === 'sleepy' ||
      rig.expression === 'smirk' ||
      rig.expression === 'wonder' ||
      rig.expression === 'happy')
      ? 0.08
      : 1.0;
  const rawOpenGap = Math.max(
    open * (38 + round * 12) * (1 - seal * 0.97) * idleDamp,
    jawPx * 0.85 * idleDamp,
    idleDefaultGap
  );
  const openGap = seal > 0.72 ? rawOpenGap * (1 - (seal - 0.72) * 3.4) : rawOpenGap;
  const effGap = Math.max(0, openGap);

  // Lip inner-vermilion boundaries
  const upperMidY = clamp(-effGap * 0.24 - upperLift * 0.55 + seal * 2.2 + lipTuck * 1.2, -16, 4);
  const lowerMidY =
    lipTuck > 0.25
      ? lerp(effGap * 0.68, upperMidY + 5.5, clamp((lipTuck - 0.25) / 0.6, 0, 1))
      : Math.max(upperMidY + effGap * 0.95 - seal * 2.2, upperMidY);

  // Fixed maxillary incisor edge (anchored to skull, NOT dropping with mandible)
  const upperTeethAnchorY = -3.5 - upperLift * 0.32;
  const upperTeethBottomY = upperTeethAnchorY + 12.5;
  // Mandibular lower teeth ride downward with the dropping jawbone
  const lowerTeethTopY = Math.max(upperTeethAnchorY + 3, upperTeethBottomY + a.teethGap * 11 + jawPx * 0.42 - 12);

  ctx.save();
  ctx.translate(mx, my);
  if (scaleFactor !== 1) ctx.scale(scaleFactor, scaleFactor);

  // 0) Subtle hinging chin / mentolabial shadow moving downward with mandible drop
  if (chinShift > 0.8) {
    const chinShadeAlpha = clamp(chinShift / 18, 0, 0.34);
    const chinG = ctx.createRadialGradient(0, lowerMidY + 34 + chinShift * 0.45, 8, 0, lowerMidY + 34 + chinShift * 0.45, halfW * 1.25);
    chinG.addColorStop(0, `rgba(${style.chinShadeRgb}, ${chinShadeAlpha * 0.65})`);
    chinG.addColorStop(0.58, `rgba(${style.underShadowRgb}, ${chinShadeAlpha * 0.36})`);
    chinG.addColorStop(1, `rgba(${style.underShadowRgb}, 0)`);
    ctx.fillStyle = chinG;
    ctx.beginPath();
    ctx.ellipse(0, lowerMidY + 34 + chinShift * 0.45, halfW * 1.18, 22 + chinShift * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft mentolabial under-lip depression shadow (tracks lower lip + jaw)
  const underG = ctx.createRadialGradient(0, lowerMidY + 25 + chinShift * 0.18, 6, 0, lowerMidY + 25 + chinShift * 0.18, halfW * 0.94);
  underG.addColorStop(0, `rgba(${style.underShadowRgb}, ${0.30 + seal * 0.12 + lipTuck * 0.14})`);
  underG.addColorStop(1, `rgba(${style.underShadowRgb}, 0)`);
  ctx.fillStyle = underG;
  ctx.beginPath();
  ctx.ellipse(0, lowerMidY + 25 + chinShift * 0.18, halfW * 0.92, 14 + round * 3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle cheek/corner tension lines during strong lip spread (E/I/S/laugh) or round pucker (O/W)
  const tension = clamp(Math.max(spread * 0.8, round * 0.55, Math.max(0, curve) * 0.45), 0, 1);
  if (tension > 0.25) {
    ctx.save();
    ctx.strokeStyle = `rgba(182, 78, 62, ${(tension - 0.25) * 0.28})`;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-halfW - 10, leftCornerY * 0.65 - 12);
    ctx.quadraticCurveTo(-halfW - 14 - spread * 4, leftCornerY * 0.72 + 2, -halfW - 7, leftCornerY * 0.8 + 14);
    ctx.moveTo(halfW + 10, rightCornerY * 0.65 - 12);
    ctx.quadraticCurveTo(halfW + 14 + spread * 4, rightCornerY * 0.72 + 2, halfW + 7, rightCornerY * 0.8 + 14);
    ctx.stroke();
    ctx.restore();
  }

  // 1) Shaded inner oral cavity + articulated tongue + maxilla/mandible teeth
  const buildCavityPath = () => {
    ctx.beginPath();
    ctx.moveTo(-halfW + 5, leftCornerY * 0.72 + midCornerY * 0.08);
    ctx.bezierCurveTo(
      -halfW * (0.48 - round * 0.1),
      upperMidY - effGap * 0.1 - curve * 4,
      halfW * (0.48 - round * 0.1),
      upperMidY - effGap * 0.1 - curve * 4,
      halfW - 5,
      rightCornerY * 0.72 + midCornerY * 0.08
    );
    ctx.bezierCurveTo(
      halfW * (0.48 - round * 0.18),
      lowerMidY + effGap * 0.12 + curve * 8,
      -halfW * (0.48 - round * 0.18),
      lowerMidY + effGap * 0.12 + curve * 8,
      -halfW + 5,
      leftCornerY * 0.72 + midCornerY * 0.08
    );
    ctx.closePath();
  };

  if (effGap > 1.8 && seal < 0.86) {
    ctx.save();
    buildCavityPath();

    const cavG = ctx.createLinearGradient(0, upperMidY, 0, lowerMidY + 8);
    cavG.addColorStop(0, '#050205');
    cavG.addColorStop(0.52, '#1A0608');
    cavG.addColorStop(1, '#4C1514');
    ctx.fillStyle = cavG;
    ctx.fill();

    ctx.save();
    ctx.clip();

    // 1a) Posterior tongue dorsum (lifts for K/G/NG/R inside deep cavity)
    if (effGap > 6 || a.tongueBack > 0.2) {
      const backLift = a.tongueBack * 13;
      const tongueCenterY = lerp(lowerMidY + 9, upperTeethBottomY + 5, clamp(a.tongueBack * 0.65, 0, 0.72));
      const tongueG = ctx.createRadialGradient(0, tongueCenterY - backLift * 0.25, 4, 0, tongueCenterY, halfW * 0.72);
      tongueG.addColorStop(0, '#DF6659');
      tongueG.addColorStop(0.65, '#B7433A');
      tongueG.addColorStop(1, '#6E201C');
      ctx.fillStyle = tongueG;
      ctx.beginPath();
      ctx.ellipse(
        0,
        tongueCenterY,
        halfW * (0.58 + a.tongueBack * 0.08),
        Math.max(10, effGap * 0.48 + backLift * 0.55),
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    // 1b) Mandible lower teeth (ride downward with jawDrop!)
    const showLowerTeeth =
      (rig.expression === 'angry' || (effGap > 14 && (a.teethGap > 0.25 || rig.expression === 'laugh')) || a.tongueProtrude > 0.2) &&
      lipTuck < 0.35;
    if (showLowerTeeth && lowerTeethTopY < lowerMidY + 2) {
      const ltH = 10;
      const ltAlpha = rig.expression === 'angry' ? 0.84 : clamp(0.45 + a.teethGap * 0.45, 0, 0.82);
      ctx.fillStyle = `rgba(240, 228, 224, ${ltAlpha})`;
      ctx.beginPath();
      ctx.roundRect(-halfW * 0.58, lowerTeethTopY, halfW * 1.16, ltH, [4, 4, 1, 1]);
      ctx.fill();
      ctx.strokeStyle = `rgba(176, 146, 140, ${ltAlpha * 0.42})`;
      ctx.lineWidth = 1;
      for (const tx of [-halfW * 0.28, -halfW * 0.09, halfW * 0.09, halfW * 0.28]) {
        ctx.beginPath();
        ctx.moveTo(tx, lowerTeethTopY + 1);
        ctx.lineTo(tx, lowerTeethTopY + ltH - 1);
        ctx.stroke();
      }
    }

    // 1c) Articulated tongue tip (raises behind upper ridge for L/T/D/N)
    if (a.tongueTip > 0.16 && effGap > 4) {
      const tipY = lerp(lowerMidY + 2, upperTeethBottomY - 1.5, clamp(a.tongueTip, 0, 1));
      const tipW = halfW * lerp(0.42, 0.30, a.tongueProtrude);
      const tipG = ctx.createRadialGradient(0, tipY, 2, 0, tipY + 4, tipW);
      tipG.addColorStop(0, '#F08376');
      tipG.addColorStop(0.65, '#C95248');
      tipG.addColorStop(1, '#842A24');
      ctx.fillStyle = tipG;
      ctx.beginPath();
      ctx.ellipse(0, tipY + 3, tipW, 8.5 + a.tongueTip * 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle central tongue furrow highlight
      ctx.strokeStyle = 'rgba(255, 198, 188, 0.36)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, tipY - 2);
      ctx.lineTo(0, tipY + 6);
      ctx.stroke();
    }

    // 1d) Fixed maxillary upper teeth (anchored to skull; revealed by upperLipRaise!)
    const teethAlpha = clamp(
      Math.max(
        teethShow,
        a.upperLipRaise * 0.9,
        lipTuck * 0.92,
        effGap > 10 ? 0.58 : 0
      ) * (1 - seal * 0.95),
      0,
      0.95
    );
    if (teethAlpha > 0.12 && effGap > 3.5) {
      const th = upperTeethBottomY - upperTeethAnchorY;
      ctx.fillStyle = `rgba(248, 240, 236, ${teethAlpha})`;
      ctx.beginPath();
      ctx.roundRect(-halfW * 0.66, upperTeethAnchorY, halfW * 1.32, th, [0, 0, 5.5, 5.5]);
      ctx.fill();
      // Subtle curved bottom tooth-edge contour & enamel shading
      ctx.fillStyle = `rgba(176, 146, 140, ${teethAlpha * 0.25})`;
      ctx.fillRect(-halfW * 0.66, upperTeethAnchorY, halfW * 1.32, 3.2);
      ctx.strokeStyle = `rgba(172, 140, 134, ${teethAlpha * 0.44})`;
      ctx.lineWidth = 1.0;
      for (const tx of [-halfW * 0.36, -halfW * 0.13, halfW * 0.13, halfW * 0.36]) {
        ctx.beginPath();
        ctx.moveTo(tx, upperTeethAnchorY + 1);
        ctx.lineTo(tx, upperTeethBottomY - 1);
        ctx.stroke();
      }
    }

    ctx.restore();
    ctx.restore();
  }

  // 1e) Protruding tongue tip for TH (peeks visibly BETWEEN upper incisors and lower lip!)
  if (a.tongueProtrude > 0.22 && seal < 0.5) {
    const prot = clamp((a.tongueProtrude - 0.22) / 0.78, 0, 1);
    const protY = upperTeethBottomY + 0.5;
    const protW = halfW * 0.34;
    const protH = 5.5 + prot * 6.5;
    ctx.save();
    ctx.fillStyle = '#EB7C6F';
    ctx.beginPath();
    ctx.ellipse(0, protY + protH * 0.25, protW, protH * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(138, 42, 34, 0.52)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    // Soft wet tongue tip highlight
    ctx.fillStyle = 'rgba(255, 212, 204, 0.55)';
    ctx.beginPath();
    ctx.ellipse(-2, protY + protH * 0.12, protW * 0.45, protH * 0.25, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 1f) Optional playful tongue-out smirk when idle (Mimi's signature cheeky grin!)
  const showPlayfulTongue =
    Boolean(style.allowPlayfulTongue) &&
    !rig.isSpeaking &&
    (rig.expression === 'smirk' || rig.expression === 'happy' || rig.expression === 'excited') &&
    effGap < 18;
  if (showPlayfulTongue) {
    ctx.save();
    ctx.translate(halfW * 0.22, lowerMidY + 4);
    ctx.rotate(-0.18);
    ctx.fillStyle = '#B84438';
    ctx.beginPath();
    ctx.moveTo(-20, -4);
    ctx.bezierCurveTo(-18, 20, -4, 24, 10, 20);
    ctx.bezierCurveTo(22, 16, 22, 0, 14, -4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(110, 32, 26, 0.72)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    // Little tongue center crease
    ctx.beginPath();
    ctx.moveTo(0, -1);
    ctx.quadraticCurveTo(2, 7, 1, 12);
    ctx.stroke();
    ctx.restore();
  }

  // 2) Painted Upper Lip with expressive cupid's bow
  const upperThickness = style.upperThickness + round * 3.4 + seal * 2.0;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-halfW, leftCornerY * 0.78);
  ctx.bezierCurveTo(
    -halfW * 0.62,
    upperMidY - upperThickness * 0.85,
    -halfW * 0.24,
    upperMidY - upperThickness * 1.25 - round * 2,
    -halfW * 0.12,
    upperMidY - upperThickness * 0.92 - round * 1.5
  );
  ctx.quadraticCurveTo(0, upperMidY - upperThickness * 0.65, halfW * 0.12, upperMidY - upperThickness * 0.92 - round * 1.5);
  ctx.bezierCurveTo(
    halfW * 0.24,
    upperMidY - upperThickness * 1.25 - round * 2,
    halfW * 0.62,
    upperMidY - upperThickness * 0.85,
    halfW,
    rightCornerY * 0.78
  );
  // Inner lip edge
  ctx.bezierCurveTo(halfW * 0.45, upperMidY - curve * 4, -halfW * 0.45, upperMidY - curve * 4, -halfW, leftCornerY * 0.78);
  ctx.closePath();

  const uGrad = ctx.createLinearGradient(0, upperMidY - upperThickness, 0, upperMidY + 4);
  uGrad.addColorStop(0, style.lipUpperLight);
  uGrad.addColorStop(0.55, style.lipUpper);
  uGrad.addColorStop(1, style.lipUpperDeep);
  ctx.fillStyle = uGrad;
  ctx.fill();

  // Subtle peach cupid's-bow edge highlight
  ctx.strokeStyle = 'rgba(255, 240, 234, 0.34)';
  ctx.lineWidth = style.petite ? 1.5 : 2.2;
  ctx.beginPath();
  ctx.moveTo(-halfW * 0.45, upperMidY - upperThickness * 0.72);
  ctx.quadraticCurveTo(0, upperMidY - upperThickness * 1.05, halfW * 0.45, upperMidY - upperThickness * 0.72);
  ctx.stroke();
  ctx.restore();

  // 2b) On strong F/V labiodental tuck, render upper maxillary incisors slightly overlapping the tucked lower lip!
  if (lipTuck > 0.38 && seal < 0.6) {
    const tuckToothAlpha = clamp((lipTuck - 0.38) / 0.45, 0, 0.92);
    const toothDrop = 7.5 + lipTuck * 3.5;
    ctx.save();
    ctx.fillStyle = `rgba(249, 242, 238, ${tuckToothAlpha})`;
    ctx.beginPath();
    ctx.roundRect(-halfW * 0.56, upperMidY - 1.5, halfW * 1.12, toothDrop, [0, 0, 4.5, 4.5]);
    ctx.fill();
    ctx.strokeStyle = `rgba(170, 138, 132, ${tuckToothAlpha * 0.5})`;
    ctx.lineWidth = 1;
    for (const tx of [-halfW * 0.28, 0, halfW * 0.28]) {
      ctx.beginPath();
      ctx.moveTo(tx, upperMidY - 0.5);
      ctx.lineTo(tx, upperMidY + toothDrop - 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 3) Painted Lower Lip (rolls under on F/V, presses out on M/B/P, rounds on O/W!)
  const lowerThickness = (style.lowerThickness + round * 4.2 + seal * 2.0) * (1 - lipTuck * 0.26);
  const lowerRimY = lipTuck > 0.38 ? upperMidY + 6.5 : lowerMidY;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-halfW * 0.96, leftCornerY * 0.78);
  ctx.bezierCurveTo(
    -halfW * 0.44,
    lowerRimY + curve * 6,
    halfW * 0.44,
    lowerRimY + curve * 6,
    halfW * 0.96,
    rightCornerY * 0.78
  );
  ctx.bezierCurveTo(
    halfW * (0.6 - round * 0.08),
    lowerRimY + lowerThickness * 1.15 + curve * 8,
    -halfW * (0.6 - round * 0.08),
    lowerRimY + lowerThickness * 1.15 + curve * 8,
    -halfW * 0.96,
    leftCornerY * 0.78
  );
  ctx.closePath();

  const lGrad = ctx.createLinearGradient(0, lowerRimY - 2, 0, lowerRimY + lowerThickness * 1.1);
  lGrad.addColorStop(0, style.lipUpperDeep);
  lGrad.addColorStop(0.28, style.lipLower);
  lGrad.addColorStop(0.84, style.lipLowerLight);
  lGrad.addColorStop(1, style.skinBlend);
  ctx.fillStyle = lGrad;
  ctx.fill();

  // Soft warm specular sheen on center lower lip
  const specA = style.specularAlpha ?? 0.72;
  if (specA > 0.08) {
    const hlG = ctx.createRadialGradient(-3, lowerRimY + lowerThickness * 0.46, 2, -3, lowerRimY + lowerThickness * 0.46, halfW * 0.36);
    hlG.addColorStop(0, `rgba(255, 244, 240, ${specA})`);
    hlG.addColorStop(1, 'rgba(255, 244, 240, 0)');
    ctx.fillStyle = hlG;
    ctx.beginPath();
    ctx.ellipse(-3, lowerRimY + lowerThickness * 0.46, halfW * 0.36, 5.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 4) Delicate closed lip seam — firmer & slightly pressed on bilabial M/B/P seal!
  if (effGap <= 2.4 || seal > 0.48) {
    const press = clamp(seal, 0, 1);
    ctx.strokeStyle = style.seamColor;
    ctx.lineWidth = (style.petite ? 2.8 : 2.4) + press * 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-halfW * 0.94, leftCornerY * 0.78);
    ctx.bezierCurveTo(
      -halfW * 0.42,
      upperMidY - curve * 4,
      halfW * 0.42,
      upperMidY - curve * 4,
      halfW * 0.94,
      rightCornerY * 0.78
    );
    ctx.stroke();
  }

  // Soft subtle mouth corner dimples
  ctx.fillStyle = `rgba(${style.dimpleColor ?? '92, 34, 26'}, ${0.28 + seal * 0.22})`;
  ctx.beginPath();
  ctx.arc(-halfW * 0.96, leftCornerY * 0.78, 1.8 + seal * 0.7, 0, Math.PI * 2);
  ctx.arc(halfW * 0.96, rightCornerY * 0.78, 1.8 + seal * 0.7, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/** Render animated rolling translucent blue-white teardrops & damp cheek trail! */
export function drawTears(ctx: CanvasRenderingContext2D, rig: RigState): void {
  const featX = rig.yaw * 12;
  const featY = rig.pitch * 9;

  for (const t of rig.tears) {
    if (!t.active || t.alpha <= 0.02) continue;
    const baseX = (t.side === -1 ? RIG_ANCHORS.leftEye.x : RIG_ANCHORS.rightEye.x) + t.x + featX;
    const baseY = RIG_ANCHORS.leftEye.y + t.y + featY;

    ctx.save();
    ctx.globalAlpha = clamp(t.alpha, 0, 1);

    // Subtle damp trailing streak behind falling drop
    const trailG = ctx.createLinearGradient(baseX, baseY - 38, baseX, baseY);
    trailG.addColorStop(0, 'rgba(180, 224, 255, 0)');
    trailG.addColorStop(1, 'rgba(210, 238, 255, 0.45)');
    ctx.strokeStyle = trailG;
    ctx.lineWidth = t.size * 0.55;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(baseX, Math.max(RIG_ANCHORS.leftEye.y + 42, baseY - 38));
    ctx.lineTo(baseX, baseY);
    ctx.stroke();

    // Teardrop glass bulb
    ctx.fillStyle = '#D9F1FF';
    ctx.beginPath();
    ctx.moveTo(baseX, baseY - t.size * 1.4);
    ctx.bezierCurveTo(baseX + t.size, baseY - t.size * 0.2, baseX + t.size, baseY + t.size, baseX, baseY + t.size);
    ctx.bezierCurveTo(baseX - t.size, baseY + t.size, baseX - t.size, baseY - t.size * 0.2, baseX, baseY - t.size * 1.4);
    ctx.closePath();
    ctx.fill();

    // Crisp bright white droplet highlight
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(baseX - t.size * 0.28, baseY + t.size * 0.05, t.size * 0.22, t.size * 0.34, -0.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

/** Draw subtle expressive emotion accents (angry brow furrow, floating soft love hearts). */
export function drawEmotionAccents(ctx: CanvasRenderingContext2D, rig: RigState): void {
  const eb = rig.expressionBlend;

  // Angry brow-bridge furrow crease & tiny painterly crimson temple mark
  if (eb.angerLevel > 0.2) {
    ctx.save();
    ctx.globalAlpha = eb.angerLevel * 0.72;
    ctx.strokeStyle = '#3B1F24';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-14, -126);
    ctx.quadraticCurveTo(-18, -108, -10, -96);
    ctx.moveTo(14, -126);
    ctx.quadraticCurveTo(18, -108, 10, -96);
    ctx.stroke();

    // Classic stylized anime-painterly anger vein mark tucked near upper right hair temple
    if (eb.angerLevel > 0.55) {
      ctx.save();
      ctx.translate(215, -182);
      ctx.rotate(Math.sin(rig.time * 16) * 0.06);
      ctx.scale(0.85 + Math.sin(rig.time * 12) * 0.1, 0.85 + Math.sin(rig.time * 12) * 0.1);
      ctx.strokeStyle = '#E84A38';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(-18, -6);
      ctx.quadraticCurveTo(-6, -6, -6, -18);
      ctx.moveTo(6, -18);
      ctx.quadraticCurveTo(6, -6, 18, -6);
      ctx.moveTo(18, 6);
      ctx.quadraticCurveTo(6, 6, 6, 18);
      ctx.moveTo(-6, 18);
      ctx.quadraticCurveTo(-6, 6, -18, 6);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  // Soft painterly floating coral hearts drifting upward during Love emotion
  if (eb.loveLevel > 0.35) {
    const heartSpots = [
      { bx: -275, by: -120, s: 1.0, phase: 0.0 },
      { bx: 280, by: -175, s: 1.2, phase: 1.8 },
      { bx: -240, by: -260, s: 0.78, phase: 3.4 },
      { bx: 295, by: -35, s: 0.85, phase: 4.9 },
    ];
    for (const h of heartSpots) {
      const cycle = ((rig.time * 0.55 + h.phase) % 2.4) / 2.4;
      const hx = h.bx + Math.sin(rig.time * 2.2 + h.phase) * 18;
      const hy = h.by - cycle * 95;
      const alpha = eb.loveLevel * Math.sin(cycle * Math.PI) * 0.9;
      ctx.save();
      ctx.translate(hx, hy);
      ctx.scale(h.s, h.s);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#F27D8C';
      ctx.beginPath();
      ctx.moveTo(0, 14);
      ctx.bezierCurveTo(-24, -4, -26, -24, -10, -24);
      ctx.bezierCurveTo(-2, -24, 0, -14, 0, -14);
      ctx.bezierCurveTo(0, -14, 2, -24, 10, -24);
      ctx.bezierCurveTo(26, -24, 24, -4, 0, 14);
      ctx.fill();
      ctx.restore();
    }
  }
}

let cobaltCrown: Path2D | undefined;

export function renderPortraitFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  assets: PortraitAssets,
  rig: RigState,
  transparent = false,
  movingLight = transparent
): { centerX: number; centerY: number; scale: number } {
  const scale = Math.min(width / 820, height / 935);
  const centerX = width * 0.5;
  const centerY = height * 0.51;

  // Desktop mode keeps the exact portrait rig without its full-screen backdrop.
  if (transparent) ctx.clearRect(0, 0, width, height);
  if (!transparent) {
    ctx.save();
    const bgScale = Math.max(width / assets.background.width, height / assets.background.height) * 1.04;
    ctx.translate(centerX - rig.yaw * 10, centerY - rig.pitch * 6);
    ctx.scale(bgScale, bgScale);
    drawLayer(ctx, assets.background, 0, 0);
    ctx.restore();
  }

  const breath = Math.sin(rig.breathPhase);
  const breathY = breath * 5.0;
  const headBreathY = breath * 3.2;

  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.scale(scale, scale);

  // Neck & ruffled sky-blue collar
  ctx.save();
  ctx.translate(rig.yaw * 4, breathY * 1.15 + rig.pitch * 2 + rig.emotionOffsetY * 0.35);
  ctx.scale(1 + breath * 0.008, 1 + breath * 0.01);
  drawLayer(ctx, assets.neckCollar, 0, 0);
  ctx.restore();

  // Head assembly transform
  ctx.save();
  ctx.translate(
    rig.yaw * 14 + rig.emotionOffsetX,
    rig.pitch * 10 + headBreathY + rig.emotionOffsetY
  );
  ctx.rotate(rig.roll);

  // Back hair mass
  ctx.save();
  ctx.translate(-rig.yaw * 14, -rig.pitch * 7);
  drawLayer(ctx, assets.backHair, 0, 0);
  ctx.restore();

  // Side framing bob curls (8..11)
  for (const idx of [8, 9, 10, 11]) {
    const s = rig.hairStrands[idx];
    const layer = assets.hairStrands[idx];
    ctx.save();
    ctx.translate(s.anchorX - rig.yaw * 9, s.anchorY - rig.pitch * 5);
    ctx.rotate(s.angle);
    drawLayer(ctx, layer, 0, 0);
    ctx.restore();
  }

  // Left & Right Ears tucked anatomically
  const earOffsetX = 228;
  ctx.save();
  ctx.translate(-earOffsetX - rig.yaw * 11, RIG_ANCHORS.leftEar.y - rig.pitch * 4);
  drawLayer(ctx, assets.leftEar, 0, 0);
  ctx.restore();

  ctx.save();
  ctx.translate(earOffsetX - rig.yaw * 11, RIG_ANCHORS.rightEar.y - rig.pitch * 4);
  drawLayer(ctx, assets.rightEar, 0, 0);
  ctx.restore();

  // Face base
  drawLayer(ctx, assets.faceBase, 0, 0);

  // Reactive blush glow (strong on Shy / Love / Laugh / Cry / Angry!)
  if (rig.expressionBlend.blushBoost > 0.08) {
    const ba = rig.expressionBlend.blushBoost * 0.28;
    const isAngry = rig.expressionBlend.angerLevel > 0.4;
    const rgb = isAngry ? '210, 56, 48' : '228, 86, 72';
    for (const bx of [-135, 138]) {
      const bg = ctx.createRadialGradient(bx, 90, 12, bx, 90, 112);
      bg.addColorStop(0, `rgba(${rgb}, ${ba})`);
      bg.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.ellipse(bx, 90, 112, 66, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const featX = rig.yaw * 14;
  const featY = rig.pitch * 11;

  // Alive expressive eyes
  drawEye(ctx, -1, assets, rig, RIG_ANCHORS.leftEye.x + featX * 0.85, RIG_ANCHORS.leftEye.y + featY * 0.85);
  drawEye(ctx, 1, assets, rig, RIG_ANCHORS.rightEye.x + featX * 0.85, RIG_ANCHORS.rightEye.y + featY * 0.85);

  // Independent asymmetric left & right eyebrows!
  const eb = rig.expressionBlend;
  const gazeLift = rig.leftGaze.y * -6 - rig.pitch * 5 + rig.surprisePulse * 14;
  const browLiftL = eb.browLiftL + gazeLift;
  const browLiftR = eb.browLiftR + gazeLift;

  ctx.save();
  ctx.translate(RIG_ANCHORS.leftBrow.x + featX * 0.85, RIG_ANCHORS.leftBrow.y + featY * 0.7 - browLiftL);
  ctx.rotate(eb.browTiltL);
  drawLayer(ctx, assets.leftBrow, 0, 0);
  ctx.restore();

  ctx.save();
  ctx.translate(RIG_ANCHORS.rightBrow.x + featX * 0.85, RIG_ANCHORS.rightBrow.y + featY * 0.7 - browLiftR);
  ctx.rotate(-eb.browTiltR);
  drawLayer(ctx, assets.rightBrow, 0, 0);
  ctx.restore();

  // Animated descending tears (Cry / Laugh joy tears!)
  drawTears(ctx, rig);

  // Sculpted textured nose
  ctx.save();
  ctx.translate(RIG_ANCHORS.nose.x + featX * 1.48, RIG_ANCHORS.nose.y + featY * 1.15);
  drawLayer(ctx, assets.nose, 0, 0);
  ctx.restore();

  // Fully parametric lip-synced & emotion-driven mouth
  ctx.save();
  ctx.translate(featX * 0.25, featY * 0.25);
  drawAnatomicalMouth(ctx, rig, CHARACTER_MAP.cobalt.mouth);
  ctx.restore();

  // Front hair crown dome
  ctx.save();
  ctx.translate(rig.yaw * 10, rig.pitch * 8);
  drawLayer(ctx, assets.frontCrown, 0, -108);
  if (movingLight) {
    ctx.translate(0, -108);
    ctx.clip(cobaltCrown ??= crownOutline(0, 0));
    drawCurrent(ctx, rig.time, "cobalt");
  }
  ctx.restore();

  // Spring-animated bangs (0..5), looping brow tendrils (6..7), and crown flyaways (12..13)
  for (const idx of [0, 1, 2, 3, 4, 5, 6, 7, 12, 13]) {
    const s = rig.hairStrands[idx];
    const layer = assets.hairStrands[idx];
    ctx.save();
    ctx.translate(s.anchorX + rig.yaw * 11, s.anchorY + rig.pitch * 8);
    ctx.rotate(s.angle);
    drawLayer(ctx, layer, 0, 0);
    ctx.restore();
  }

  // Emotion atmospheric accents (anger vein, floating hearts)
  drawEmotionAccents(ctx, rig);

  ctx.restore(); // end head assembly

  // Drifting painterly aura specks
  for (const sp of transparent ? [] : assets.ambientSpecks) {
    const driftY = ((sp.y + rig.time * sp.vy) % 980 + 980) % 980 - 490;
    const driftX = sp.x + Math.sin(rig.time * 0.7 + sp.phase) * 14 - rig.yaw * 20;
    ctx.save();
    ctx.translate(driftX, driftY);
    ctx.rotate(sp.rot + rig.time * sp.rotVel);
    ctx.globalAlpha = sp.alpha * (0.75 + 0.25 * Math.sin(rig.time * 1.4 + sp.phase));
    ctx.fillStyle = sp.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, sp.size, sp.size * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();

  if (transparent) finishBust(ctx, width, height);
  return { centerX, centerY, scale };
}
