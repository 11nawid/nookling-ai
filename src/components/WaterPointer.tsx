import { useEffect, useRef } from 'react';

export function WaterPointer({ paused }: { paused: boolean }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (paused) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let last = 0;
    const ripple = (event: PointerEvent) => {
      if (motion.matches || !layer.current) return;
      const press = event.type === 'pointerdown';
      if (!press && performance.now() - last < 125) return;
      last = performance.now();
      const drop = document.createElement('i');
      drop.className = press ? 'water-drop pressed' : 'water-drop';
      drop.style.left = event.clientX + 'px';
      drop.style.top = event.clientY + 'px';
      layer.current.append(drop);
      if (layer.current.childElementCount > 8) layer.current.firstElementChild?.remove();
      drop.onanimationend = () => drop.remove();
    };
    window.addEventListener('pointermove', ripple);
    window.addEventListener('pointerdown', ripple);
    return () => {
      window.removeEventListener('pointermove', ripple);
      window.removeEventListener('pointerdown', ripple);
      layer.current?.replaceChildren();
    };
  }, [paused]);
  return <div className="water-pointer" aria-hidden="true" ref={layer} />;
}
