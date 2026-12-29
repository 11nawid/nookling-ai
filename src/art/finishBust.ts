export function finishBust(ctx: CanvasRenderingContext2D, width: number, height: number) {
  ctx.save();
  // An elliptical falloff lets the outer shoulders disappear before the collar.
  ctx.translate(width * 0.5, height * 0.32);
  ctx.scale(width * 0.78, height * 0.66);
  const fade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  fade.addColorStop(0.65, 'rgba(0,0,0,0)');
  fade.addColorStop(0.72, 'rgba(0,0,0,0.08)');
  fade.addColorStop(0.81, 'rgba(0,0,0,0.48)');
  fade.addColorStop(0.90, 'rgba(0,0,0,0.88)');
  fade.addColorStop(0.97, 'rgba(0,0,0,0.99)');
  fade.addColorStop(1, 'rgba(0,0,0,1)');
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = fade;
  ctx.fillRect(-1, 0, 2, 1.1);
  ctx.restore();
}
