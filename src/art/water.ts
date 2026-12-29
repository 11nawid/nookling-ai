import type { CharacterId } from './characters';

// Light follows the curve of the crown. The caller clips to the painted hair.
export const waterColors: Record<CharacterId, string> = {
  cobalt: '#66c9ff', sunflower: '#f6c45e', ginger: '#ffa36e', blonde: '#edb85d',
  crimson: '#f390aa', sleepy: '#8bd5aa', whimi: '#77d9dc', deepface: '#b6a291',
};

export function drawCurrent(ctx: CanvasRenderingContext2D, time: number, id: CharacterId) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const crest = (time * 48) % 230;
  for (let i = -1; i < 3; i++) {
    const y = -480 + crest + i * 115;
    const bend = Math.sin(time * 0.95 + i * 1.6) * 28;
    const ribbon = new Path2D();
    ribbon.moveTo(-340, y + 93);
    ribbon.bezierCurveTo(-215, y + bend, -110, y - 30, -15, y + 4);
    ribbon.bezierCurveTo(75, y + 34, 168, y - bend, 335, y + 82);
    const glow = ctx.createLinearGradient(-325, y, 325, y + 50);
    glow.addColorStop(0, 'transparent');
    glow.addColorStop(0.36 + 0.13 * Math.sin(time * 0.7 + i), waterColors[id]);
    glow.addColorStop(0.83, waterColors[id] + '70');
    glow.addColorStop(1, 'transparent');
    ctx.strokeStyle = glow;
    for (const [width, opacity] of [[32, 0.08], [12, 0.17], [3, 0.55]]) {
      ctx.globalAlpha = opacity;
      ctx.lineWidth = width;
      ctx.stroke(ribbon);
    }
  }
  ctx.restore();
}
