// @ts-nocheck
// Community-only renderer, generated from the private master.
import { finishBust } from "./finishBust";
import { drawCurrent } from "./water";
import { SeededRng, scumbleImpasto, taperedHairCurve } from "./brushes";
import { CHARACTER_MAP } from "./characters";
import { clamp, lerp } from "./math";
import { drawAnatomicalMouth, drawEmotionAccents, drawTears } from "./renderer";
function drawStylizedEye(ctx, side, meta, rig, x, y) {
  const eb = rig.expressionBlend, flinch = side === -1 ? rig.leftWink : rig.rightWink, gaze = side === -1 ? rig.leftGaze : rig.rightGaze, wantsPlayfulWink = !!meta.playfulWinkIdle && side === 1 && (rig.expression === "smirk" || rig.expression === "happy") && rig.surprisePulse < 0.25, isSleepyBarMode = !!meta.sleepyBarEyes && rig.expression === "sleepy" && rig.surprisePulse < 0.25, isAlmond = meta.eyeStyle === "almond", rx = isAlmond ? 68 : meta.eyeStyle === "lime-teal" ? 76 : 74, ry = isAlmond ? 38 : 70;
  if (wantsPlayfulWink) {
    ctx.save(), ctx.translate(x, y + 6), ctx.strokeStyle = "#1E1410", ctx.lineWidth = 7.2, ctx.lineCap = "round", ctx.lineJoin = "round", ctx.beginPath(), ctx.moveTo(46, -24), ctx.quadraticCurveTo(0, -10, -40, 0), ctx.quadraticCurveTo(2, 12, 46, 26), ctx.stroke(), ctx.lineWidth = 4.6, ctx.beginPath(), ctx.moveTo(40, -28), ctx.lineTo(18, -36), ctx.moveTo(44, 30), ctx.lineTo(24, 38), ctx.stroke(), ctx.restore();
    return;
  }
  if (isSleepyBarMode) {
    ctx.save(), ctx.translate(x, y + 12);
    const shadeG = ctx.createRadialGradient(0, 12, 6, 0, 12, 68);
    shadeG.addColorStop(0, "rgba(218, 114, 102, 0.45)"), shadeG.addColorStop(1, "rgba(218, 114, 102, 0)"), ctx.fillStyle = shadeG, ctx.beginPath(), ctx.ellipse(0, 12, 68, 26, 0, 0, Math.PI * 2), ctx.fill(), ctx.strokeStyle = "#2B2320", ctx.lineWidth = 10.5, ctx.lineCap = "round", ctx.beginPath(), ctx.moveTo(-48, -4), ctx.lineTo(48, side === -1 ? -8 : -4), ctx.stroke(), ctx.strokeStyle = "#3D312C", ctx.lineWidth = 7.5, ctx.beginPath(), ctx.moveTo(-46, 8), ctx.lineTo(46, side === -1 ? 4 : 8), ctx.stroke(), ctx.fillStyle = "rgba(255, 245, 207, 0.42)", ctx.fillRect(-16, -2, 8, 5), ctx.fillRect(14, 0, 7, 4), ctx.restore();
    return;
  }
  const blink = clamp(Math.max(rig.blink.amount, flinch * 0.94), 0, 1), targetOpen = clamp(eb.lidOpenness + rig.surprisePulse * 0.14, 0.38, 1.24), openFrac = targetOpen * (1 - blink), squint = clamp(eb.happySquint, 0, 1), tear = clamp(eb.tearLevel, 0, 1), anger = clamp(eb.angerLevel, 0, 1), innerX = -side * rx * 0.92, outerX = side * rx * 1.02, innerY = (isAlmond ? 12 : 10) + anger * 8, outerY = (isAlmond ? -12 : 2) - (1 - blink) * 4 - anger * 6, lidMeetY = isAlmond ? 8 : 16 - squint * 10, innerMeetY = lerp(lidMeetY, innerY, 1 - blink), outerMeetY = lerp(lidMeetY, outerY, 1 - blink), upperPeakY = lerp(lidMeetY, -ry * 1.16 * targetOpen + anger * 10, 1 - blink), baseLowerDip = ry * (isAlmond ? 0.88 : 0.94) * Math.min(1.06, targetOpen) - squint * 40, lowerDipY = lerp(lidMeetY, baseLowerDip, 1 - blink), buildAperture = () => {
    ctx.beginPath(), ctx.moveTo(innerX, innerMeetY), ctx.bezierCurveTo(
      innerX + side * rx * 0.34,
      upperPeakY + anger * 12 * (1 - blink),
      outerX - side * rx * 0.28,
      upperPeakY - 6 * (1 - blink) - anger * 4 * (1 - blink),
      outerX,
      outerMeetY
    );
    const lowerCtrlY = squint > 0.35 ? lerp(lowerDipY, upperPeakY + 30, (squint - 0.35) * 0.9) : lowerDipY;
    ctx.bezierCurveTo(
      outerX - side * rx * 0.28,
      lowerCtrlY,
      innerX + side * rx * 0.32,
      lowerCtrlY + 2 * (1 - blink),
      innerX,
      innerMeetY
    ), ctx.closePath();
  };
  ctx.save(), ctx.translate(x, y), ctx.save(), ctx.strokeStyle = "rgba(116, 66, 48, 0.32)", ctx.lineWidth = 2.8, ctx.lineCap = "round", ctx.beginPath(), ctx.moveTo(innerX * 0.78, upperPeakY - 12), ctx.quadraticCurveTo(side * 4, upperPeakY - 22, outerX * 0.88, upperPeakY - 6), ctx.stroke(), ctx.restore(), ctx.save(), buildAperture(), ctx.clip();
  const scleraG = ctx.createRadialGradient(gaze.x * 8, gaze.y * 6 + 6, 8, 0, 0, rx * 1.15);
  scleraG.addColorStop(0, "#FFFFFF"), scleraG.addColorStop(0.75, "#F5F6F8"), scleraG.addColorStop(1, "#DCE4EB"), ctx.fillStyle = scleraG, ctx.fillRect(-rx * 1.25, -ry * 1.35, rx * 2.5, ry * 2.7);
  const irisX = gaze.x * (isAlmond ? 22 : 24), irisY = gaze.y * (isAlmond ? 10 : 18) + (isAlmond ? 0 : 4), irisR = isAlmond ? 35 : meta.eyeStyle === "dual-teal" ? 53 : 51;
  if (ctx.save(), ctx.translate(irisX, irisY), meta.eyeStyle === "almond") {
    const ig = ctx.createRadialGradient(0, -4, 4, 0, 0, irisR);
    ig.addColorStop(0, "#1D0F0A"), ig.addColorStop(0.72, "#341B12"), ig.addColorStop(1, "#120805"), ctx.fillStyle = ig, ctx.beginPath(), ctx.ellipse(0, 0, irisR * 1.08, irisR * 0.96, 0, 0, Math.PI * 2), ctx.fill();
  } else if (meta.eyeStyle === "dual-teal") {
    const ig = ctx.createLinearGradient(0, -irisR, 0, irisR);
    ig.addColorStop(0, "#12645D"), ig.addColorStop(0.55, "#198672"), ig.addColorStop(0.82, "#1582C6"), ig.addColorStop(1, "#0F61AA"), ctx.fillStyle = ig, ctx.beginPath(), ctx.arc(0, 0, irisR, 0, Math.PI * 2), ctx.fill(), ctx.fillStyle = "#2095D6", ctx.beginPath(), ctx.ellipse(0, irisR * 0.42, irisR * 0.72, irisR * 0.46, 0, 0, Math.PI * 2), ctx.fill(), ctx.fillStyle = "#12110E", ctx.beginPath(), ctx.arc(0, -4, 21 * rig.pupilScale, 0, Math.PI * 2), ctx.fill();
  } else if (meta.eyeStyle === "lime-teal") {
    const ig = ctx.createLinearGradient(0, -irisR, 0, irisR);
    ig.addColorStop(0, "#0D4D54"), ig.addColorStop(0.68, "#197B7D"), ig.addColorStop(1, "#1A716C"), ctx.fillStyle = ig, ctx.beginPath(), ctx.arc(0, 0, irisR, 0, Math.PI * 2), ctx.fill(), ctx.fillStyle = "#A8E23C", ctx.beginPath(), ctx.ellipse(0, irisR * 0.62, irisR * 0.62, irisR * 0.34, 0, 0, Math.PI * 2), ctx.fill(), ctx.fillStyle = "#092B30", ctx.beginPath(), ctx.arc(0, -4, 23 * rig.pupilScale, 0, Math.PI * 2), ctx.fill();
  } else {
    const ig = ctx.createRadialGradient(0, -4, 6, 0, 0, irisR);
    ig.addColorStop(0, "#2A170E"), ig.addColorStop(0.58, "#5C341D"), ig.addColorStop(0.86, "#7C4B2A"), ig.addColorStop(1, "#26140A"), ctx.fillStyle = ig, ctx.beginPath(), ctx.arc(0, 0, irisR * 0.96, 0, Math.PI * 2), ctx.fill(), ctx.fillStyle = "rgba(238, 198, 138, 0.42)", ctx.beginPath(), ctx.ellipse(0, irisR * 0.46, irisR * 0.56, irisR * 0.24, 0, 0, Math.PI * 2), ctx.fill(), ctx.fillStyle = "#140B06", ctx.beginPath(), ctx.arc(0, -3, 20 * rig.pupilScale, 0, Math.PI * 2), ctx.fill();
  }
  ctx.restore();
  const lidShadow = ctx.createLinearGradient(0, upperPeakY - 8, 0, upperPeakY + 34);
  if (lidShadow.addColorStop(0, `rgba(22, 16, 20, ${0.4 + anger * 0.16})`), lidShadow.addColorStop(1, "rgba(22, 16, 20, 0)"), ctx.fillStyle = lidShadow, ctx.fillRect(-rx * 1.2, upperPeakY - 12, rx * 2.4, 48), tear > 0.12 && openFrac > 0.15) {
    ctx.save(), ctx.globalAlpha = tear * 0.8;
    const tg = ctx.createLinearGradient(0, lowerDipY - 20, 0, lowerDipY + 6);
    tg.addColorStop(0, "rgba(195, 232, 255, 0)"), tg.addColorStop(1, "rgba(255, 255, 255, 0.95)"), ctx.fillStyle = tg, ctx.fillRect(-rx, lowerDipY - 20, rx * 2, 28), ctx.restore();
  }
  if (openFrac > 0.2) {
    ctx.fillStyle = "#FFFFFF";
    const hlX = irisX - irisR * 0.34, hlY = irisY - irisR * 0.32;
    ctx.beginPath(), ctx.ellipse(
      hlX,
      hlY,
      11,
      10,
      -0.3,
      0,
      Math.PI * 2
    ), ctx.fill(), (meta.eyeStyle === "lime-teal" || meta.eyeStyle === "dual-teal") && (ctx.beginPath(), ctx.arc(irisX + irisR * 0.28, irisY + irisR * 0.26, 5.2, 0, Math.PI * 2), ctx.fill()), eb.loveLevel > 0.35 && (ctx.save(), ctx.translate(irisX + 12, irisY + 12), ctx.scale(eb.loveLevel * 0.58, eb.loveLevel * 0.58), ctx.fillStyle = "#FFD3DE", ctx.beginPath(), ctx.moveTo(0, 6), ctx.bezierCurveTo(-12, -2, -14, -14, -5, -14), ctx.bezierCurveTo(-1, -14, 0, -9, 0, -9), ctx.bezierCurveTo(0, -9, 1, -14, 5, -14), ctx.bezierCurveTo(14, -14, 12, -2, 0, 6), ctx.fill(), ctx.restore());
  }
  ctx.restore();
  const lashColor = meta.eyeStyle === "lime-teal" ? "#6B4E24" : meta.eyeStyle === "dual-teal" ? "#3E251A" : "#150B0A";
  if (ctx.save(), ctx.strokeStyle = lashColor, ctx.fillStyle = lashColor, ctx.lineWidth = meta.eyeStyle === "almond" ? 11 : 8, ctx.lineCap = "round", ctx.beginPath(), ctx.moveTo(innerX - side * 4, innerMeetY), ctx.bezierCurveTo(
    innerX + side * rx * 0.32,
    upperPeakY - 6 * (1 - blink) + anger * 10 * (1 - blink),
    outerX - side * rx * 0.25,
    upperPeakY - 12 * (1 - blink) - anger * 4 * (1 - blink),
    outerX + side * (meta.eyeStyle === "almond" ? 22 : 14),
    outerMeetY - 2 * (1 - blink)
  ), ctx.stroke(), openFrac > 0.25) {
    ctx.lineWidth = 3.2;
    for (let i = 0; i < 3; i++) {
      const t = 0.72 + i * 0.1, lx = lerp(innerX, outerX, t), ly = lerp(upperPeakY, outerY, (t - 0.5) * 1.4);
      ctx.beginPath(), ctx.moveTo(lx, ly), ctx.quadraticCurveTo(lx + side * 12, ly - 8 - i * 3, lx + side * (16 + i * 4), ly - 16 - i * 2), ctx.stroke();
    }
  }
  if (meta.eyeStyle === "lime-teal" && openFrac > 0.25) {
    ctx.lineWidth = 1.8, ctx.globalAlpha = 0.65;
    for (let i = -2; i <= 2; i++) {
      const bx = i * 18, by = lowerDipY - Math.abs(i) * 2;
      ctx.beginPath(), ctx.moveTo(bx, by), ctx.lineTo(bx + i * 3.5, by + 9), ctx.stroke();
    }
  }
  ctx.restore(), ctx.restore();
}
function drawSimpleBrow(ctx, side, color, width, thickness, x, y, tilt) {
  ctx.save(), ctx.translate(x, y), ctx.rotate(side === -1 ? tilt : -tilt), ctx.strokeStyle = color, ctx.lineWidth = thickness, ctx.lineCap = "round", ctx.beginPath(), ctx.moveTo(-width * 0.5, 4), ctx.quadraticCurveTo(0, -10, width * 0.5, 2), ctx.stroke(), ctx.restore();
}
function drawBlushHatch(ctx, cx, cy, color, slant = 0.22, count = 5, alpha = 0.55) {
  ctx.save(), ctx.strokeStyle = color, ctx.globalAlpha = alpha, ctx.lineWidth = 3.2, ctx.lineCap = "round";
  for (let i = 0; i < count; i++) {
    const ox = cx + (i - (count - 1) / 2) * 14;
    ctx.beginPath(), ctx.moveTo(ox + slant * 16, cy - 16), ctx.lineTo(ox - slant * 16, cy + 16), ctx.stroke();
  }
  ctx.restore();
}
function drawSunflower(ctx, x, y, radius, angle, petalCount = 20) {
  ctx.save(), ctx.translate(x, y), ctx.rotate(angle);
  for (let i = 0; i < petalCount; i++) {
    const a = i / petalCount * Math.PI * 2;
    ctx.save(), ctx.rotate(a), ctx.fillStyle = i % 2 === 0 ? "#F4D844" : "#E7BC2C", ctx.beginPath(), ctx.moveTo(radius * 0.36, -radius * 0.14), ctx.quadraticCurveTo(radius * 0.78, -radius * 0.22, radius * (0.98 + i % 3 * 0.04), 0), ctx.quadraticCurveTo(radius * 0.78, radius * 0.22, radius * 0.36, radius * 0.14), ctx.closePath(), ctx.fill(), ctx.restore();
  }
  const diskG = ctx.createRadialGradient(0, -radius * 0.06, radius * 0.08, 0, 0, radius * 0.44);
  diskG.addColorStop(0, "#593A1D"), diskG.addColorStop(0.55, "#332012"), diskG.addColorStop(1, "#1E130B"), ctx.fillStyle = diskG, ctx.beginPath(), ctx.arc(0, 0, radius * 0.44, 0, Math.PI * 2), ctx.fill(), ctx.fillStyle = "#D9B13B";
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2;
    ctx.beginPath(), ctx.arc(Math.cos(a) * radius * 0.34, Math.sin(a) * radius * 0.34, Math.max(2, radius * 0.03), 0, Math.PI * 2), ctx.fill();
  }
  ctx.restore();
}
const bgCache = /* @__PURE__ */ new Map();
function getOrBuildBackground(id) {
  const cached = bgCache.get(id);
  if (cached) return cached;
  const w = 1600, h = 1100, canvas = document.createElement("canvas");
  canvas.width = w, canvas.height = h;
  const ctx = canvas.getContext("2d"), rng = new SeededRng(3e3 + id.length * 131);
  if (id === "sunflower") {
    const g = ctx.createRadialGradient(w * 0.5, h * 0.45, 120, w * 0.5, h * 0.5, w * 0.72);
    g.addColorStop(0, "#FCFBF1"), g.addColorStop(0.65, "#F6F2E0"), g.addColorStop(1, "#EAE4CC"), ctx.fillStyle = g, ctx.fillRect(0, 0, w, h), scumbleImpasto(ctx, rng, w * 0.5, h * 0.5, w * 0.52, h * 0.5, 140, ["#FAF8EB", "#F3EEDB", "#F9F6E8"], 0.2, 0.8, 70, 180, 24, 58, 0.28);
  } else if (id === "ginger") {
    ctx.fillStyle = "#FFFFFF", ctx.fillRect(0, 0, w, h);
    const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 220, w * 0.5, h * 0.5, w * 0.65);
    g.addColorStop(0, "rgba(255, 255, 255, 0)"), g.addColorStop(1, "rgba(255, 242, 232, 0.48)"), ctx.fillStyle = g, ctx.fillRect(0, 0, w, h);
  } else if (id === "blonde") {
    const g = ctx.createRadialGradient(w * 0.5, h * 0.42, 120, w * 0.5, h * 0.5, w * 0.72);
    g.addColorStop(0, "#6AD988"), g.addColorStop(0.6, "#4FC673"), g.addColorStop(1, "#39AE5D"), ctx.fillStyle = g, ctx.fillRect(0, 0, w, h), scumbleImpasto(ctx, rng, w * 0.5, h * 0.5, w * 0.52, h * 0.5, 120, ["#43BB68", "#5AD17E", "#75DE94"], -0.1, 0.8, 60, 180, 22, 60, 0.24);
  }
  return bgCache.set(id, canvas), canvas;
}
const hairTextureCache = /* @__PURE__ */ new Map();
function drawHairTextureStrokes(ctx, seed, x, y, rx, ry, colors, count) {
  const key = [seed, x, y, rx, ry, count, ...colors].join(":");
  let texture = hairTextureCache.get(key);
  const padding = 150;
  if (!texture) {
    texture = document.createElement("canvas"), texture.width = Math.ceil(rx * 2 + padding * 2), texture.height = Math.ceil(ry * 2 + padding * 2);
    const paint = texture.getContext("2d");
    paint.translate(rx + padding - x, ry + padding - y), scumbleImpasto(paint, new SeededRng(seed), x, y, rx, ry, count, colors, Math.PI * 0.5, 0.42, 34, 95, 6, 16, 0.48), hairTextureCache.size >= 12 && hairTextureCache.delete(hairTextureCache.keys().next().value), hairTextureCache.set(key, texture);
  }
  ctx.drawImage(texture, x - rx - padding, y - ry - padding);
}
function drawBackHair(ctx, characterId, rig) {
  const hairSway = rig.hairStrands[0]?.angle ?? 0;
  if (ctx.save(), ctx.translate(-rig.yaw * 10, -rig.pitch * 6), characterId === "sunflower") {
    for (const s of [-1, 1])
      ctx.save(), ctx.translate(s * 96, 185), ctx.rotate(s * (-0.16 + hairSway * 0.35)), ctx.fillStyle = "#4A281E", ctx.beginPath(), ctx.moveTo(-s * 16, -34), ctx.bezierCurveTo(s * 78, -28, s * 138, 42, s * 134, 92), ctx.quadraticCurveTo(s * 52, 86, -s * 24, 52), ctx.closePath(), ctx.fill(), taperedHairCurve(ctx, 0, -24, s * 56, 8, s * 116, 56, s * 136, 82, 16, 4, 1, "#341B13", 0.8), ctx.restore();
    ctx.fillStyle = "#43251D", ctx.beginPath(), ctx.ellipse(0, -108, 282, 266, 0, 0, Math.PI * 2), ctx.fill();
  } else if (characterId === "ginger") {
    const hg = ctx.createRadialGradient(0, -140, 80, 0, -40, 440);
    hg.addColorStop(0, "#FF7C32"), hg.addColorStop(0.55, "#F54B18"), hg.addColorStop(1, "#D8340E"), ctx.fillStyle = hg, ctx.beginPath(), ctx.moveTo(0, -420), ctx.bezierCurveTo(260, -420, 428, -200, 412, 120), ctx.bezierCurveTo(400, 260, 290, 295, 175, 296), ctx.lineTo(-175, 296), ctx.bezierCurveTo(-290, 295, -400, 260, -412, 120), ctx.bezierCurveTo(-428, -200, -260, -420, 0, -420), ctx.closePath(), ctx.fill(), ctx.save(), ctx.clip(), drawHairTextureStrokes(ctx, 9101, 0, -40, 390, 340, ["#FF8C42", "#E83B10", "#FC6222"], 95), ctx.restore();
  } else if (characterId === "blonde") {
    const hg = ctx.createLinearGradient(0, -400, 0, 460);
    hg.addColorStop(0, "#FFF29C"), hg.addColorStop(0.5, "#FDE064"), hg.addColorStop(1, "#F6CE4B"), ctx.fillStyle = hg, ctx.beginPath(), ctx.moveTo(0, -395), ctx.bezierCurveTo(280, -395, 425, -180, 412, 180), ctx.bezierCurveTo(405, 360, 435, 440, 415, 520), ctx.lineTo(-415, 520), ctx.bezierCurveTo(-435, 440, -405, 360, -412, 180), ctx.bezierCurveTo(-425, -180, -280, -395, 0, -395), ctx.closePath(), ctx.fill(), ctx.save(), ctx.clip(), drawHairTextureStrokes(ctx, 9202, 0, 20, 380, 420, ["#FFF7B8", "#F2C53A", "#FDE77C"], 110), ctx.restore(), ctx.save(), ctx.translate(-210, -310), ctx.rotate(hairSway * 0.65 + Math.sin(rig.time * 1.9) * 0.05), ctx.strokeStyle = "#FCE162", ctx.lineWidth = 8.5, ctx.lineCap = "round", ctx.beginPath(), ctx.moveTo(0, 0), ctx.bezierCurveTo(-130, -10, -150, -110, -85, -115), ctx.bezierCurveTo(-40, -115, -38, -60, -80, -65), ctx.stroke(), ctx.restore();
  }
  ctx.restore();
}
function drawAnimatedSceneEffects(ctx, id, t, yaw, expression) {
  if (id === "sunflower") {
    const sway = Math.sin(t * 0.9) * 0.04, stems = [
      { x: -495, y: 490, topY: -220, r: 58, ph: 0 },
      { x: -455, y: 490, topY: -50, r: 66, ph: 1.4 },
      { x: -435, y: 490, topY: 165, r: 108, ph: 2.3 },
      { x: 475, y: 490, topY: 45, r: 118, ph: 0.7 },
      { x: 350, y: 490, topY: 130, r: 62, ph: 1.9 }
    ];
    for (const s of stems) {
      const topX = s.x + Math.sin(t * 1.1 + s.ph) * 16 - yaw * 14;
      ctx.save(), ctx.strokeStyle = "#6C983E", ctx.lineWidth = 10, ctx.lineCap = "round", ctx.beginPath(), ctx.moveTo(s.x - yaw * 8, s.y), ctx.quadraticCurveTo(s.x - 16, (s.y + s.topY) * 0.5, topX, s.topY), ctx.stroke(), ctx.fillStyle = "#73A042";
      for (let li = 0; li < 2; li++) {
        const ly = lerp(s.y - 60, s.topY + 90, li * 0.48 + 0.2), dir = li % 2 === 0 ? -1 : 1;
        ctx.save(), ctx.translate(lerp(s.x, topX, 0.5), ly), ctx.rotate(dir * 0.7 + sway), ctx.beginPath(), ctx.ellipse(dir * 40, 0, 44, 18, 0, 0, Math.PI * 2), ctx.fill(), ctx.restore();
      }
      drawSunflower(ctx, topX, s.topY, s.r, Math.sin(t * 0.8 + s.ph) * 0.08, s.r > 90 ? 22 : 16), ctx.restore();
    }
    for (let i = 0; i < 18; i++) {
      const px = Math.sin(i * 2.4 + t * 0.4) * 540, py = ((i * 80 - t * 18) % 980 + 980) % 980 - 490;
      ctx.fillStyle = `rgba(242, 206, 72, ${0.42 + 0.28 * Math.sin(t * 2 + i)})`, ctx.beginPath(), ctx.arc(px, py, 3 + i % 3 * 1.6, 0, Math.PI * 2), ctx.fill();
    }
  } else if (id === "ginger") {
    const colors = ["#FA6B2C", "#F7A6B2", "#4AA4D8", "#F9CB2E"];
    for (let i = 0; i < 22; i++) {
      const angle = i * 1.7, dist = 395 + i % 4 * 56, px = Math.cos(angle) * dist + Math.sin(t * 0.9 + i) * 18 - yaw * 16, py = Math.sin(angle) * dist * 0.82 + Math.cos(t * 0.8 + i) * 16;
      ctx.fillStyle = colors[i % colors.length], ctx.globalAlpha = 0.55 + 0.25 * Math.sin(t * 1.8 + i), ctx.beginPath(), ctx.ellipse(px, py, 5 + i % 3 * 2, 4 + i % 2 * 2, t * 0.5 + i, 0, Math.PI * 2), ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (id === "blonde") {
    ctx.save(), ctx.strokeStyle = "#339E55", ctx.lineWidth = 6.5, ctx.lineCap = "round";
    for (let i = 0; i < 14; i++) {
      const side = i < 7 ? -1 : 1, idx = i % 7, bx = side * (360 + idx * 42) - yaw * 12, by = 460, h = 340 + idx % 3 * 180, sway = Math.sin(t * 1.2 + i * 0.7) * 26;
      ctx.beginPath(), ctx.moveTo(bx, by), ctx.quadraticCurveTo(bx + sway * 0.5, by - h * 0.5, bx + sway + side * 20, by - h), ctx.stroke();
    }
    for (let i = 0; i < 16; i++) {
      const px = Math.sin(i * 3.1 + t * 0.35) * 520, py = ((i * 75 - t * 22) % 960 + 960) % 960 - 480;
      ctx.fillStyle = `rgba(255, 250, 200, ${0.48 + 0.28 * Math.sin(t * 2 + i)})`, ctx.beginPath(), ctx.arc(px, py, 3.2 + i % 3 * 1.4, 0, Math.PI * 2), ctx.fill();
    }
    ctx.restore();
  }
}
function renderSceneCharacterFrame(ctx, width, height, characterId, rig, transparent = !1, movingLight = transparent) {
  const meta = CHARACTER_MAP[characterId], scale = Math.min(width / 860, height / 940), centerX = width * 0.5, centerY = height * 0.51;
  if (transparent && ctx.clearRect(0, 0, width, height), !transparent) {
    const bg = getOrBuildBackground(characterId);
    ctx.save();
    const bgScale = Math.max(width / bg.width, height / bg.height) * 1.04;
    ctx.translate(centerX - rig.yaw * 10, centerY - rig.pitch * 6), ctx.scale(bgScale, bgScale), ctx.drawImage(bg, -bg.width / 2, -bg.height / 2), ctx.restore();
  }
  const breath = Math.sin(rig.breathPhase), breathY = breath * 4.5, headBreathY = breath * 3, headLiftY = 0, hairSway = rig.hairStrands[0]?.angle ?? 0;
  if (ctx.save(), ctx.translate(centerX, centerY), ctx.scale(scale, scale), transparent || drawAnimatedSceneEffects(ctx, characterId, rig.time, rig.yaw, rig.expression), ctx.save(), ctx.translate(
    rig.yaw * 10 + rig.emotionOffsetX * 0.6,
    rig.pitch * 6 + headBreathY + headLiftY + rig.emotionOffsetY * 0.6
  ), ctx.rotate(rig.roll * 0.7), drawBackHair(ctx, characterId, rig), ctx.restore(), ctx.save(), ctx.translate(rig.yaw * 4, breathY * 1.15 + rig.pitch * 2 + rig.emotionOffsetY * 0.32), characterId === "sunflower")
    ctx.fillStyle = "#F2C49A", ctx.beginPath(), ctx.moveTo(-64, 195), ctx.lineTo(-76, 305), ctx.lineTo(-285, 372), ctx.lineTo(-300, 500), ctx.lineTo(300, 500), ctx.lineTo(285, 372), ctx.lineTo(76, 305), ctx.lineTo(64, 195), ctx.closePath(), ctx.fill(), ctx.fillStyle = "rgba(182, 110, 74, 0.38)", ctx.beginPath(), ctx.ellipse(0, 240, 76, 44, 0, 0, Math.PI * 2), ctx.fill(), ctx.strokeStyle = "rgba(176, 98, 64, 0.45)", ctx.lineWidth = 5, ctx.lineCap = "round", ctx.beginPath(), ctx.moveTo(-185, 368), ctx.quadraticCurveTo(-85, 398, -14, 378), ctx.moveTo(185, 368), ctx.quadraticCurveTo(85, 398, 14, 378), ctx.stroke(), ctx.fillStyle = "#FAF8F5", ctx.beginPath(), ctx.moveTo(-220, 415), ctx.quadraticCurveTo(0, 470, 220, 415), ctx.lineTo(255, 520), ctx.lineTo(-255, 520), ctx.closePath(), ctx.fill(), ctx.fillRect(-208, 336, 18, 115), ctx.fillRect(190, 336, 18, 115);
  else if (characterId === "ginger") {
    ctx.fillStyle = "#F5C4B9", ctx.beginPath(), ctx.roundRect(-78, 190, 156, 175, 42), ctx.fill(), ctx.fillStyle = "rgba(196, 128, 120, 0.45)", ctx.beginPath(), ctx.ellipse(0, 236, 82, 48, 0, 0, Math.PI * 2), ctx.fill(), ctx.fillStyle = "#F9C926", ctx.beginPath(), ctx.moveTo(-280, 520), ctx.bezierCurveTo(-240, 370, -140, 338, 0, 340), ctx.bezierCurveTo(140, 338, 240, 370, 280, 520), ctx.closePath(), ctx.fill(), ctx.fillStyle = "#E63322";
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2;
      ctx.beginPath(), ctx.arc(-148 + Math.cos(a) * 32, 410 + Math.sin(a) * 28, 26, 0, Math.PI * 2), ctx.fill();
    }
    ctx.fillStyle = "#2F8245", ctx.beginPath(), ctx.arc(-148, 410, 20, 0, Math.PI * 2), ctx.fill(), ctx.fillStyle = "#68B4E0";
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2;
      ctx.beginPath(), ctx.arc(10 + Math.cos(a) * 38, 468 + Math.sin(a) * 26, 28, 0, Math.PI * 2), ctx.fill();
    }
    ctx.fillStyle = "#E63322";
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2;
      ctx.beginPath(), ctx.arc(155 + Math.cos(a) * 26, 418 + Math.sin(a) * 24, 22, 0, Math.PI * 2), ctx.fill();
    }
  } else if (characterId === "blonde") {
    ctx.fillStyle = "#FCE6CA", ctx.beginPath(), ctx.moveTo(-62, 195), ctx.lineTo(-74, 305), ctx.lineTo(-265, 375), ctx.lineTo(-285, 520), ctx.lineTo(285, 520), ctx.lineTo(265, 375), ctx.lineTo(74, 305), ctx.lineTo(62, 195), ctx.closePath(), ctx.fill(), ctx.fillStyle = "rgba(228, 166, 128, 0.42)", ctx.beginPath(), ctx.ellipse(0, 238, 72, 42, 0, 0, Math.PI * 2), ctx.fill(), ctx.fillStyle = "#B8E0E8", ctx.beginPath(), ctx.moveTo(-195, 375), ctx.quadraticCurveTo(0, 398, 195, 375), ctx.lineTo(235, 520), ctx.lineTo(-235, 520), ctx.closePath(), ctx.fill(), ctx.strokeStyle = "#FFFFFF", ctx.lineWidth = 10;
    for (let x = -165; x <= 165; x += 48)
      ctx.beginPath(), ctx.moveTo(x, 382), ctx.lineTo(x + x * 0.08, 520), ctx.stroke();
    ctx.fillStyle = "#FFFFFF", ctx.fillRect(-172, 330, 16, 68), ctx.fillRect(156, 330, 16, 68);
  }
  ctx.restore(), ctx.save(), ctx.translate(
    rig.yaw * 14 + rig.emotionOffsetX,
    rig.pitch * 10 + headBreathY + headLiftY + rig.emotionOffsetY
  ), ctx.rotate(rig.roll);
  const earX = characterId === "ginger" ? 248 : characterId === "blonde" ? 246 : 230, earColor = characterId === "sunflower" ? "#EEB48A" : characterId === "ginger" ? "#F48C8E" : characterId === "blonde" ? "#F7C2A2" : "#EEB08D";
  for (const s of [-1, 1]) {
    if (ctx.save(), ctx.translate(s * earX - rig.yaw * 8, 32 - rig.pitch * 4), ctx.fillStyle = earColor, ctx.beginPath(), ctx.ellipse(0, 0, characterId === "ginger" ? 54 : 38, characterId === "ginger" ? 60 : 52, s * 0.14, 0, Math.PI * 2), ctx.fill(), ctx.fillStyle = "rgba(182, 86, 72, 0.34)", ctx.beginPath(), ctx.ellipse(-s * 6, 8, 18, 26, s * 0.12, 0, Math.PI * 2), ctx.fill(), characterId === "sunflower") {
      const eSway = Math.sin(rig.time * 2.2) * 0.08 + rig.roll * 0.8;
      s === 1 && (ctx.strokeStyle = "#E8EEF2", ctx.lineWidth = 4.5, ctx.beginPath(), ctx.arc(28, -22, 11, 0, Math.PI * 1.6), ctx.stroke()), ctx.save(), ctx.translate(s * 6, 48), ctx.rotate(eSway), ctx.strokeStyle = "#EED4A2", ctx.lineWidth = 3.5, ctx.beginPath(), ctx.moveTo(0, 0), ctx.lineTo(0, 56), ctx.stroke(), ctx.fillStyle = "#B82C26", ctx.beginPath(), ctx.moveTo(-18, 56), ctx.bezierCurveTo(-22, 88, 0, 108, 0, 108), ctx.bezierCurveTo(0, 108, 22, 88, 18, 56), ctx.closePath(), ctx.fill(), ctx.fillStyle = "#538E38", ctx.beginPath(), ctx.ellipse(0, 56, 17, 7, 0, 0, Math.PI * 2), ctx.fill(), ctx.fillStyle = "#FCEFB4";
      for (const [sx, sy] of [
        [-8, 70],
        [4, 72],
        [-2, 86],
        [8, 84]
      ])
        ctx.beginPath(), ctx.arc(sx, sy, 2.2, 0, Math.PI * 2), ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  const faceW = characterId === "ginger" ? 248 : 232, faceH = 254;
  ctx.save(), ctx.beginPath(), ctx.moveTo(0, -faceH), ctx.bezierCurveTo(faceW * 0.78, -faceH, faceW, -faceH * 0.42, faceW, -16), ctx.bezierCurveTo(faceW, faceH * 0.56, faceW * 0.65, faceH * 0.9, 0, faceH), ctx.bezierCurveTo(-faceW * 0.65, faceH * 0.9, -faceW, faceH * 0.56, -faceW, -16), ctx.bezierCurveTo(-faceW, -faceH * 0.42, -faceW * 0.78, -faceH, 0, -faceH), ctx.closePath();
  const skinG = ctx.createLinearGradient(0, -faceH, 0, faceH);
  characterId === "sunflower" ? (skinG.addColorStop(0, "#F6CD9D"), skinG.addColorStop(0.55, "#F9DBAE"), skinG.addColorStop(1, "#EBB789")) : characterId === "ginger" ? (skinG.addColorStop(0, "#FAD0C4"), skinG.addColorStop(0.6, "#F7C2B7"), skinG.addColorStop(1, "#EFA89C")) : characterId === "blonde" ? (skinG.addColorStop(0, "#FEEED4"), skinG.addColorStop(0.6, "#FCE6C9"), skinG.addColorStop(1, "#F6CFAF")) : (skinG.addColorStop(0, "#FCE7D4"), skinG.addColorStop(0.6, "#F6DEC8"), skinG.addColorStop(1, "#EBC0A2")), ctx.fillStyle = skinG, ctx.fill(), ctx.restore();
  const blushBoost = 0.72 + rig.expressionBlend.blushBoost * 0.48;
  for (const s of [-1, 1]) {
    const bx = s * 132, by = characterId === "ginger" ? 88 : 68, bg = ctx.createRadialGradient(bx, by, 10, bx, by, 86);
    bg.addColorStop(0, `rgba(${meta.blushRgb}, ${clamp(0.42 * blushBoost, 0, 0.85)})`), bg.addColorStop(1, `rgba(${meta.blushRgb}, 0)`), ctx.fillStyle = bg, ctx.beginPath(), ctx.ellipse(bx, by, 86, 56, 0, 0, Math.PI * 2), ctx.fill();
  }
  if (characterId === "sunflower") {
    ctx.fillStyle = "rgba(182, 92, 52, 0.55)";
    for (const [fx, fy] of [
      [-92, 34],
      [-74, 48],
      [-108, 56],
      [-46, 38],
      [-28, 52],
      [26, 44],
      [48, 36],
      [78, 48],
      [96, 34],
      [110, 54],
      [0, 32]
    ])
      ctx.beginPath(), ctx.arc(fx, fy, 3, 0, Math.PI * 2), ctx.fill();
  } else characterId === "blonde" && (drawBlushHatch(ctx, -138, 72, "#EC8070", 0.2, 6, 0.58), drawBlushHatch(ctx, 138, 72, "#EC8070", -0.2, 6, 0.58));
  const featX = rig.yaw * 14, featY = rig.pitch * 10, eyeY = characterId === "sunflower" ? -42 : characterId === "ginger" ? -30 : -14, eyeX = 114;
  drawStylizedEye(ctx, -1, meta, rig, -eyeX + featX * 0.85, eyeY + featY * 0.85), drawStylizedEye(ctx, 1, meta, rig, eyeX + featX * 0.85, eyeY + featY * 0.85);
  const eb = rig.expressionBlend, gazeLift = rig.leftGaze.y * -5 - rig.pitch * 4 + rig.surprisePulse * 12, browColor = characterId === "sunflower" ? "#6B4834" : characterId === "ginger" ? "#E84A1A" : characterId === "blonde" ? "#B89748" : "#1C1410";
  if (drawSimpleBrow(ctx, -1, browColor, characterId === "ginger" ? 58 : 74, 10, -eyeX + featX * 0.85, eyeY - 96 - eb.browLiftL - gazeLift, eb.browTiltL), drawSimpleBrow(ctx, 1, browColor, characterId === "ginger" ? 58 : 74, 10, eyeX + featX * 0.85, eyeY - 96 - eb.browLiftR - gazeLift, eb.browTiltR), drawTears(ctx, rig), ctx.save(), ctx.translate(featX * 1.4, (characterId === "sunflower" ? 52 : 48) + featY * 1.1), characterId === "ginger") {
    const ng = ctx.createRadialGradient(0, -6, 4, 0, 0, 26);
    ng.addColorStop(0, "#F5552A"), ng.addColorStop(1, "rgba(245, 85, 42, 0)"), ctx.fillStyle = ng, ctx.beginPath(), ctx.ellipse(0, 0, 24, 30, 0, 0, Math.PI * 2), ctx.fill();
  } else if (characterId === "blonde") {
    const ng = ctx.createRadialGradient(0, 0, 4, 0, 0, 26);
    ng.addColorStop(0, "rgba(238, 128, 114, 0.72)"), ng.addColorStop(1, "rgba(238, 128, 114, 0)"), ctx.fillStyle = ng, ctx.beginPath(), ctx.arc(0, 0, 26, 0, Math.PI * 2), ctx.fill();
  } else {
    const ng = ctx.createRadialGradient(0, -2, 6, 0, 4, 28);
    ng.addColorStop(0, "rgba(232, 152, 114, 0.65)"), ng.addColorStop(1, "rgba(232, 152, 114, 0)"), ctx.fillStyle = ng, ctx.beginPath(), ctx.ellipse(0, 0, 26, 28, 0, 0, Math.PI * 2), ctx.fill(), ctx.fillStyle = "rgba(138, 66, 44, 0.55)", ctx.beginPath(), ctx.ellipse(-12, 14, 5.5, 3.2, 0.25, 0, Math.PI * 2), ctx.ellipse(12, 14, 5.5, 3.2, -0.25, 0, Math.PI * 2), ctx.fill();
  }
  ctx.restore(), ctx.save(), ctx.translate(featX * 0.25, featY * 0.25);
  const mouthOffsetY = characterId === "sunflower" ? -46 : -38;
  if (drawAnatomicalMouth(ctx, rig, meta.mouth, mouthOffsetY, 1), ctx.restore(), ctx.save(), ctx.translate(rig.yaw * 10, rig.pitch * 7), characterId === "sunflower") {
    ctx.fillStyle = "#522C23", ctx.beginPath(), ctx.moveTo(-245, -120), ctx.bezierCurveTo(-240, -300, -100, -355, 0, -355), ctx.bezierCurveTo(100, -355, 240, -300, 245, -120), ctx.bezierCurveTo(145, -210, 55, -230, 0, -215), ctx.bezierCurveTo(-55, -230, -145, -210, -245, -120), ctx.closePath(), ctx.fill(), movingLight && (ctx.save(), ctx.clip(), drawCurrent(ctx, rig.time, characterId), ctx.restore()), ctx.save(), ctx.fillStyle = "#ECC74A", ctx.beginPath(), ctx.moveTo(-266, -155), ctx.bezierCurveTo(-245, -385, 245, -385, 266, -155), ctx.bezierCurveTo(220, -245, 130, -298, 0, -308), ctx.bezierCurveTo(-130, -298, -220, -245, -266, -155), ctx.closePath(), ctx.fill(), ctx.save(), ctx.clip(), ctx.fillStyle = "#DFE6D8";
    for (const [dx, dy, dr] of [
      [-214, -224, 18],
      [-120, -308, 22],
      [6, -338, 22],
      [126, -308, 21],
      [216, -220, 18]
    ])
      ctx.beginPath(), ctx.arc(dx, dy, dr, 0, Math.PI * 2), ctx.fill();
    ctx.restore(), ctx.fillStyle = "#E6BD3B", ctx.beginPath(), ctx.ellipse(-56, -372, 62, 28, -0.34, 0, Math.PI * 2), ctx.ellipse(94, -366, 78, 32, 0.24, 0, Math.PI * 2), ctx.fill(), ctx.fillStyle = "#D5A82C", ctx.beginPath(), ctx.ellipse(14, -356, 26, 22, 0, 0, Math.PI * 2), ctx.fill(), ctx.restore();
    const locks = [
      { ox: -52, len: 108, w: 18, c: -16 },
      { ox: -16, len: 142, w: 22, c: -6 },
      { ox: 12, len: 126, w: 16, c: 12 },
      { ox: 46, len: 96, w: 14, c: 18 }
    ];
    for (const l of locks)
      ctx.save(), ctx.translate(l.ox, -238), ctx.rotate(hairSway * 0.42), ctx.fillStyle = "#4C281E", ctx.beginPath(), ctx.moveTo(-l.w * 0.5, 0), ctx.quadraticCurveTo(l.c - l.w * 0.15, l.len * 0.55, l.c * 0.85, l.len), ctx.quadraticCurveTo(l.c + l.w * 0.35, l.len * 0.5, l.w * 0.5, 0), ctx.closePath(), ctx.fill(), ctx.restore();
  } else if (characterId === "ginger") {
    const bg = ctx.createLinearGradient(0, -360, 0, -110);
    bg.addColorStop(0, "#FF8038"), bg.addColorStop(1, "#F24814"), ctx.fillStyle = bg, ctx.beginPath(), ctx.moveTo(-290, -140), ctx.bezierCurveTo(-260, -345, -90, -385, 0, -385), ctx.bezierCurveTo(90, -385, 260, -345, 290, -140), ctx.lineTo(220, -112), ctx.lineTo(155, -148), ctx.lineTo(95, -118), ctx.lineTo(42, -145), ctx.lineTo(-10, -114), ctx.lineTo(-78, -148), ctx.lineTo(-142, -118), ctx.lineTo(-215, -142), ctx.closePath(), ctx.fill(), ctx.save(), ctx.clip(), drawHairTextureStrokes(ctx, 9505, 0, -220, 260, 120, ["#FF964F", "#E23A0E", "#FA6622"], 75), movingLight && drawCurrent(ctx, rig.time, characterId), ctx.restore();
  } else if (characterId === "blonde") {
    ctx.fillStyle = "#FCE162", ctx.beginPath(), ctx.moveTo(-295, -95), ctx.bezierCurveTo(-270, -345, -110, -370, 0, -370), ctx.bezierCurveTo(110, -370, 270, -345, 295, -95), ctx.bezierCurveTo(185, -135, 85, -165, 28, -95), ctx.bezierCurveTo(-18, -145, -108, -185, -295, -95), ctx.closePath(), ctx.fill(), ctx.save(), ctx.clip(), drawHairTextureStrokes(ctx, 9606, 0, -220, 260, 120, ["#FFF8C4", "#F2C63B", "#FDE980"], 65), movingLight && drawCurrent(ctx, rig.time, characterId), ctx.restore();
    const drawClip = (cx, cy, rot) => {
      ctx.save(), ctx.translate(cx, cy), ctx.rotate(rot), ctx.strokeStyle = "#FF7292", ctx.lineWidth = 18, ctx.lineJoin = "round", ctx.beginPath(), ctx.moveTo(-36, -16), ctx.lineTo(38, 0), ctx.lineTo(-28, 22), ctx.closePath(), ctx.stroke(), ctx.restore();
    };
    drawClip(-170, -210, 0.95), drawClip(192, -182, -0.42);
  }
  return ctx.restore(), drawEmotionAccents(ctx, rig), ctx.restore(), ctx.restore(), transparent && finishBust(ctx, width, height), { centerX, centerY, scale };
}
export {
  renderSceneCharacterFrame
};

export function disposeSceneCharacterFrame(_ctx:CanvasRenderingContext2D){}
