import { invoke, isTauri } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow, LogicalSize } from '@tauri-apps/api/window';
import { canvasPoint, validCharacter } from './preferences';
import {settings} from './graphics';

export const IS_DESKTOP = typeof window !== 'undefined' && isTauri();
export const desktopWindow = () => getCurrentWindow();

export function initialCharacter() {
  if (!IS_DESKTOP) return 'cobalt' as const;
  try { return validCharacter(localStorage.getItem('avatar.character')); } catch { return 'cobalt' as const; }
}

export async function resizeAvatar(scale: number) {
  await desktopWindow().setSize(new LogicalSize(Math.round(206 * scale), Math.round(242 * scale)));
  localStorage.setItem('avatar.size', String(scale));
}

export async function hideAvatar() {
  window.dispatchEvent(new Event('avatar-sleep'));
  try { await desktopWindow().hide(); }
  catch (error) { window.dispatchEvent(new Event('avatar-wake')); throw error; }
}

export function installDesktopPointer(canvas: HTMLCanvasElement, onPointer: (x: number, y: number, hovering: boolean) => void) {
  let disposed = false;
  let sleeping = false;
  let ignored = false;
  let hoveredUntil = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let saveTimer: ReturnType<typeof setTimeout> | undefined;
  let lastX = NaN, lastY = NaN, lastPixelCheck = 0, hit = false;
  const ctx = canvas.getContext('2d')!;
  const sleep = () => { sleeping = true; clearTimeout(timer); };
  const wake = () => { sleeping = false; ignored = false; clearTimeout(timer); void poll(); };
  const poll = async () => {
    if (disposed || sleeping) return;
    try {
      const cursor = await invoke<{ x: number; y: number }>('desktop_cursor');
      if (disposed || sleeping) return;
      const element = document.elementFromPoint(cursor.x, cursor.y);
      const overControls = Boolean(element?.closest('[data-desktop-ui]'));
      const pixel = canvasPoint(cursor.x, cursor.y, canvas.clientWidth, canvas.clientHeight, canvas.width, canvas.height);
      const now = performance.now();
      if (!pixel) { hit = false; lastX=lastY=NaN; }
      else if (!Number.isFinite(lastX) || (now-lastPixelCheck>=90 && (pixel.x!==lastX || pixel.y!==lastY || now-lastPixelCheck>350))) {
        hit = ctx.getImageData(pixel.x, pixel.y, 1, 1).data[3] > 16;
        lastX=pixel.x; lastY=pixel.y; lastPixelCheck=now;
      }
      const overAvatar = pixel !== null && hit;
      const over = !settings().clickThrough || overControls || overAvatar;
      if (over) hoveredUntil = performance.now() + 500;
      onPointer(cursor.x, cursor.y, over || performance.now() < hoveredUntil);
      if (ignored === over) {
        await invoke('desktop_passthrough', { ignore: !over });
        ignored = !over;
      }
    } catch (error) {
      if (ignored) { await invoke('desktop_passthrough', { ignore: false }).catch(() => {}); ignored = false; }
      console.warn('Desktop pointer:', error);
    }
    if (!disposed && !sleeping) timer = setTimeout(() => void poll(), ignored ? 65 : 45);
  };
  const unlisten = listen('desktop-restored', () => window.dispatchEvent(new Event('avatar-wake')));
  const unlistenMoved = desktopWindow().onMoved(() => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => void invoke('desktop_save_position').catch(console.warn), 300);
  });
  window.addEventListener('avatar-sleep', sleep);
  window.addEventListener('avatar-wake', wake);
  void poll();
  return () => {
    disposed = true;
    clearTimeout(timer);
    clearTimeout(saveTimer);
    window.removeEventListener('avatar-sleep', sleep);
    window.removeEventListener('avatar-wake', wake);
    void unlisten.then((stop) => stop());
    void unlistenMoved.then((stop) => stop());
    void invoke('desktop_passthrough', { ignore: false }).catch(() => {});
  };
}

export async function showAvatar() {
  const size = Number(localStorage.getItem('avatar.size'));
  if ([0.75, 1, 1.25].includes(size)) await resizeAvatar(size);
  await invoke('desktop_ready');
}
