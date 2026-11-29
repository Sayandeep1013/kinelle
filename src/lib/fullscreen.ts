/**
 * Player full screen, the way each platform can do it:
 *  - Android app: the window's (system bars hidden, landscape if asked) —
 *    Capacitor's WebView turns down element full screen
 *  - desktop app: the window goes full screen
 *  - browser: element full screen, and landscape on phones where allowed
 * Plus keeping the screen awake while a film plays.
 */
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { hasPlayerGuard } from './guard';
import { isDesktopApp } from './platform';

interface WindowPlugin {
  setFullscreen(o: { enabled: boolean; landscape: boolean }): Promise<{ enabled: boolean }>;
  setKeepAwake(o: { enabled: boolean }): Promise<void>;
  addListener(event: 'fullscreenRequest', fn: () => void): Promise<PluginListenerHandle>;
}

const Native = registerPlugin<WindowPlugin>('PlayerGuard');

const native = () => Capacitor.isNativePlatform() && hasPlayerGuard();

/** Returns whether full screen is now on. */
export async function setPlayerFullscreen(el: HTMLElement | null, on: boolean, landscape: boolean): Promise<boolean> {
  if (native()) {
    try {
      return (await Native.setFullscreen({ enabled: on, landscape })).enabled;
    } catch {
      return false;
    }
  }
  if (isDesktopApp()) {
    try {
      const { getCurrentWindow } = await import('@tauri-apps/api/window');
      await getCurrentWindow().setFullscreen(on);
      return on;
    } catch {
      // fall through to the page's own full screen
    }
  }
  try {
    if (!on) {
      if (document.fullscreenElement) await document.exitFullscreen();
      return false;
    }
    await el?.requestFullscreen({ navigationUI: 'hide' });
    const orientation = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    if (landscape) await orientation.lock?.('landscape').catch(() => {});
    return !!document.fullscreenElement;
  } catch {
    return false;
  }
}

/**
 * Desktop app: full screen can also end outside the app (macOS green button,
 * a window-manager key). Calls back with the window's real state on resize.
 */
export function watchDesktopFullscreen(fn: (on: boolean) => void): () => void {
  if (!isDesktopApp()) return () => {};
  let stop: (() => void) | null = null;
  let gone = false;
  import('@tauri-apps/api/window')
    .then(async ({ getCurrentWindow }) => {
      const w = getCurrentWindow();
      const un = await w.onResized(async () => fn(await w.isFullscreen()));
      if (gone) un();
      else stop = un;
    })
    .catch(() => {});
  return () => {
    gone = true;
    stop?.();
  };
}

/** A player's own full-screen button was pressed (Android app). */
export function onFullscreenRequest(fn: () => void): () => void {
  if (!native()) return () => {};
  const handle = Native.addListener('fullscreenRequest', fn);
  return () => {
    handle.then((h) => h.remove()).catch(() => {});
  };
}

let wakeLock: { release: () => Promise<void> } | null = null;

export async function setKeepAwake(on: boolean): Promise<void> {
  if (native()) {
    await Native.setKeepAwake({ enabled: on }).catch(() => {});
    return;
  }
  try {
    if (on && !wakeLock && 'wakeLock' in navigator) {
      wakeLock = await (navigator as Navigator & { wakeLock: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock.request('screen');
    } else if (!on && wakeLock) {
      await wakeLock.release();
      wakeLock = null;
    }
  } catch {
    wakeLock = null;
  }
}
