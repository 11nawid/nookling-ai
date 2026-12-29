/**
 * Procedural acrylic/oil painting brushes: layered scumble dabs, jagged dry-brush
 * palette-knife scrapes, ink-tapered curling hair ribbons, and canvas tooth grain.
 */

export class SeededRng {
  private s: number;
  constructor(seed: number) {
    this.s = seed >>> 0;
  }
  next(): number {
    let t = (this.s += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }
  int(min: number, max: number): number {
    return Math.floor(this.range(min, max + 1));
  }
  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }
}

export interface CanvasLayer {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  originX: number;
  originY: number;
  width: number;
  height: number;
}

export function createOffscreenLayer(
  width: number,
  height: number,
  originX = width / 2,
  originY = height / 2
): CanvasLayer {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width);
  canvas.height = Math.ceil(height);
  const ctx = canvas.getContext('2d')!;
  return { canvas, ctx, originX, originY, width, height };
}

/**
 * Draw an expressive broken dry-brush palette-knife stroke with irregular bristled edge
 * and dense center body — ideal for acrylic skin blending, hair highlights, and cobalt washes.
 */
export function dryBrushStroke(
  ctx: CanvasRenderingContext2D,
  rng: SeededRng,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  width: number,
  color: string,
  alpha = 0.85,
  bristles = 10
): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  if (len < 1) return;
  const nx = -dy / len;
  const ny = dx / len;
  const curveAmp = rng.range(-width * 0.24, width * 0.24);

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';

  for (let i = 0; i < bristles; i++) {
    const frac = bristles === 1 ? 0 : i / (bristles - 1) - 0.5;
    const offset = frac * width + rng.range(-width * 0.06, width * 0.06);
    const t0 = rng.range(0, 0.2);
    const t1 = rng.range(0.75, 1.0);
    const sx = x0 + dx * t0 + nx * offset;
    const sy = y0 + dy * t0 + ny * offset;
    const ex = x0 + dx * t1 + nx * offset;
    const ey = y0 + dy * t1 + ny * offset;
    const cx = (sx + ex) * 0.5 + nx * curveAmp;
    const cy = (sy + ey) * 0.5 + ny * curveAmp;

    // Slight broken center emphasis so strokes read like real thick bristle drags
    const edgeFade = 1 - Math.abs(frac) * 0.55;
    ctx.globalAlpha = alpha * edgeFade * rng.range(0.42, 1.0);
    ctx.lineWidth = Math.max(0.8, (width / bristles) * rng.range(1.15, 2.5));
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(cx, cy, ex, ey);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Dense painterly scumble/impasto mass: overlaps directional jagged flat-brush smears
 * and soft broken stipples to build cohesive acrylic planes (NOT sparse floating confetti!).
 */
export function scumbleImpasto(
  ctx: CanvasRenderingContext2D,
  rng: SeededRng,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  count: number,
  palette: readonly string[],
  angleBase = 0,
  angleSpread = 0.45,
  lenMin = 12,
  lenMax = 38,
  wMin = 5,
  wMax = 16,
  alpha = 0.48
): void {
  ctx.save();
  for (let i = 0; i < count; i++) {
    const r = Math.pow(rng.next(), 0.58);
    const th = rng.range(0, Math.PI * 2);
    const px = cx + Math.cos(th) * rx * r;
    const py = cy + Math.sin(th) * ry * r;
    const a = angleBase + rng.range(-angleSpread, angleSpread);
    const len = rng.range(lenMin, lenMax);
    const w = rng.range(wMin, wMax);
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const edgeSoft = 1 - Math.pow(r, 2.2) * 0.55;

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(a);
    ctx.fillStyle = rng.pick(palette);
    ctx.globalAlpha = alpha * edgeSoft * rng.range(0.45, 1.0);

    // Jagged palette-knife smudge strip with torn edges
    const hl = len * 0.5;
    const hw = w * 0.5;
    ctx.beginPath();
    ctx.moveTo(-hl, rng.range(-hw, -hw * 0.2));
    ctx.lineTo(-hl * 0.3, -hw * rng.range(0.8, 1.2));
    ctx.lineTo(hl * 0.4, -hw * rng.range(0.65, 1.15));
    ctx.lineTo(hl, rng.range(-hw * 0.4, hw * 0.3));
    ctx.lineTo(hl * 0.55, hw * rng.range(0.6, 1.15));
    ctx.lineTo(-hl * 0.25, hw * rng.range(0.75, 1.2));
    ctx.lineTo(-hl * 0.9, hw * rng.range(0.15, 0.7));
    ctx.closePath();
    ctx.fill();

    // Occasional trailing bristle whisker for authentic dragged acrylic feel
    if (rng.next() < 0.35) {
      ctx.globalAlpha *= 0.6;
      ctx.fillRect(hl * 0.2, rng.range(-hw * 0.7, hw * 0.7), hl * rng.range(0.3, 0.9), rng.range(0.8, 1.9));
    }
    ctx.restore();
    // Avoid unused cos/sin warning if optimized
    void cos;
    void sin;
  }
  ctx.restore();
}

/**
 * Fine acrylic paint spatter edge / crust clusters used around margins, paint breaks,
 * and hair/shoulder dissolve transitions.
 */
export function splatterEdge(
  ctx: CanvasRenderingContext2D,
  rng: SeededRng,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  count: number,
  palette: readonly string[],
  minSize = 1.5,
  maxSize = 9,
  alpha = 0.72
): void {
  ctx.save();
  for (let i = 0; i < count; i++) {
    const r = Math.pow(rng.next(), 0.72);
    const th = rng.range(0, Math.PI * 2);
    const px = cx + Math.cos(th) * rx * r;
    const py = cy + Math.sin(th) * ry * r;
    const w = rng.range(minSize, maxSize);
    const h = w * rng.range(0.35, 1.1);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rng.range(0, Math.PI));
    ctx.globalAlpha = alpha * rng.range(0.35, 0.95);
    ctx.fillStyle = rng.pick(palette);
    ctx.beginPath();
    ctx.moveTo(-w * 0.55, -h * 0.1);
    ctx.lineTo(-w * 0.1, -h * 0.58);
    ctx.lineTo(w * 0.52, -h * 0.2);
    ctx.lineTo(w * 0.42, h * 0.52);
    ctx.lineTo(-w * 0.35, h * 0.44);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/** Organic dry-ink curved hair strand with variable taper. */
export function taperedHairCurve(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  cx1: number,
  cy1: number,
  cx2: number,
  cy2: number,
  x1: number,
  y1: number,
  wStart: number,
  wMid: number,
  wEnd: number,
  color: string,
  alpha = 0.94,
  segments = 24
): void {
  const pts: Array<{ x: number; y: number; w: number }> = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const it = 1 - t;
    const x =
      it * it * it * x0 +
      3 * it * it * t * cx1 +
      3 * it * t * t * cx2 +
      t * t * t * x1;
    const y =
      it * it * it * y0 +
      3 * it * it * t * cy1 +
      3 * it * t * t * cy2 +
      t * t * t * y1;
    const w =
      t < 0.5
        ? wStart + (wMid - wStart) * (t * 2)
        : wMid + (wEnd - wMid) * ((t - 0.5) * 2);
    pts.push({ x, y, w });
  }

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i <= segments; i++) {
    const p = pts[i];
    const next = pts[Math.min(segments, i + 1)];
    const prev = pts[Math.max(0, i - 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    if (i === 0) ctx.moveTo(p.x + nx * p.w * 0.5, p.y + ny * p.w * 0.5);
    else ctx.lineTo(p.x + nx * p.w * 0.5, p.y + ny * p.w * 0.5);
  }
  for (let i = segments; i >= 0; i--) {
    const p = pts[i];
    const next = pts[Math.min(segments, i + 1)];
    const prev = pts[Math.max(0, i - 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    ctx.lineTo(p.x - nx * p.w * 0.5, p.y - ny * p.w * 0.5);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Generate a very subtle seamless painted-paper tooth data URL for zero-cost CSS overlay. */
export function createCanvasGrainDataUrl(size = 200): string {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const rng = new SeededRng(88421);

  for (let y = 0; y < size; y++) {
    const weaveY = Math.sin((y / size) * Math.PI * 52) * 0.5;
    for (let x = 0; x < size; x++) {
      const weaveX = Math.sin((x / size) * Math.PI * 52) * 0.5;
      const noise = rng.range(-1, 1);
      const v = Math.max(0, Math.min(255, 130 + (weaveX + weaveY) * 16 + noise * 40));
      const idx = (y * size + x) * 4;
      d[idx] = v;
      d[idx + 1] = v;
      d[idx + 2] = v + 4;
      d[idx + 3] = 20;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL('image/png');
}
