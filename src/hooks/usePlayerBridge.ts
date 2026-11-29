import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import {
  BRIDGE_NS,
  bridgeTokenNow,
  getBridgeToken,
  isInside,
  parseBridgeMessage,
  videoScore,
  type BridgePage,
  type BridgeVideo,
} from '../lib/playerBridge';
import { useLatest } from './useLatest';

export interface BridgeHandlers {
  onEnded?: () => void;
  onKey?: (key: string, shift: boolean, alt: boolean) => void;
  onActivity?: (press: boolean) => void;
}

export interface PlayerBridge {
  /** False in the web version: no in-player controls */
  available: boolean;
  /** The title's video, once a frame has one */
  video: BridgeVideo | null;
  /** What each frame's page looked like (for the server scan) */
  pages: BridgePage[];
  /** When (Date.now) the viewer last pressed inside the player */
  pressedAt: number | null;
  send: (cmd: string, arg?: unknown) => void;
  /** Ask every frame to try to start its player (server scan) */
  probe: () => void;
}

interface Seen {
  /** The page (iframe src) this was seen on */
  key: string;
  video: BridgeVideo | null;
  pages: BridgePage[];
  pressedAt: number | null;
}

const NOTHING: Omit<Seen, 'key'> = { video: null, pages: [], pressedAt: null };

/**
 * Talks to the bridge inside the player iframe. `loadKey` changes whenever the
 * iframe loads something else; everything learned about the old page is dropped.
 */
export interface BridgeConfig {
  /** Forward the player's keyboard shortcuts to the app */
  keys: boolean;
  /** Hide the player's own controls */
  hideNative: boolean;
  /** Preferred picture height for the next load; 0 = automatic */
  quality: number;
  /** Keep drawn subtitles this many px above the frame's bottom (the app's controls are there) */
  subLift?: number;
}

export function usePlayerBridge(frameRef: RefObject<HTMLIFrameElement | null>, loadKey: string, handlers: BridgeHandlers, config: BridgeConfig): PlayerBridge {
  const [token, setToken] = useState<string | null>(bridgeTokenNow);
  const [seen, setSeen] = useState<Seen>({ key: loadKey, ...NOTHING });
  const videos = useRef(new Map<string, { v: BridgeVideo; at: number }>());
  const owner = useRef<string | null>(null);
  const keyRef = useLatest(loadKey);
  const handlersRef = useLatest(handlers);

  useEffect(() => {
    let live = true;
    getBridgeToken().then((t) => live && setToken(t));
    return () => {
      live = false;
    };
  }, []);

  // A new page in the iframe: forget which frame had the video
  useEffect(() => {
    videos.current = new Map();
    owner.current = null;
  }, [loadKey]);

  const post = useCallback(
    (msg: Record<string, unknown>) => {
      const win = frameRef.current?.contentWindow;
      if (!win || !token) return;
      win.postMessage({ ns: BRIDGE_NS, token, ...msg }, '*');
    },
    [frameRef, token],
  );

  const send = useCallback((cmd: string, arg?: unknown) => post({ t: 'cmd', fid: owner.current ?? '*', cmd, arg }), [post]);
  const probe = useCallback(() => post({ t: 'cmd', fid: '*', cmd: 'probe' }), [post]);

  // Frames load at different times, so the settings go out again now and then
  const { keys, quality } = config;
  const subLift = config.subLift ?? 0;
  const pushConfigRef = useRef<() => void>(() => {});
  // Only once the film is there: before that, a player's own menus (a source
  // picker, a "click to play") are what gets it going
  const fresh = seen.key === loadKey ? seen : NOTHING;
  const hideNative = config.hideNative && !!fresh.video && fresh.video.duration > 120 && fresh.video.ready >= 1;
  useEffect(() => {
    if (!token) return;
    const push = () => post({ t: 'config', cfg: { keys, hideNative, quality, subLift } });
    pushConfigRef.current = push;
    push();
    const id = setInterval(push, 2000);
    return () => clearInterval(id);
  }, [token, keys, hideNative, quality, subLift, post, loadKey]);

  useEffect(() => {
    if (!token) return;
    // Updates for the current page only; anything older starts from nothing
    const update = (fn: (s: Omit<Seen, 'key'>) => Partial<Seen>) =>
      setSeen((prev) => {
        const base = prev.key === keyRef.current ? prev : { key: keyRef.current, ...NOTHING };
        return { ...base, ...fn(base) };
      });
    const onMessage = (e: MessageEvent) => {
      const msg = parseBridgeMessage(e.data, token);
      if (!msg || !isInside(e.source, frameRef.current?.contentWindow)) return;
      switch (msg.t) {
        case 'hello':
          // A frame just started: it gets the settings now, before its player
          // fetches anything (the quality choice must beat the playlist)
          pushConfigRef.current();
          break;
        case 'bye':
          videos.current.delete(msg.fid);
          if (owner.current === msg.fid) owner.current = null;
          break;
        case 'state': {
          const now = Date.now();
          videos.current.set(msg.fid, { v: msg.v, at: now });
          let bestFid: string | null = null;
          let bestScore = -1;
          for (const [fid, { v, at }] of videos.current) {
            // Frames send a heartbeat every 3 s; one that went quiet went away
            if (now - at > 8000) {
              videos.current.delete(fid);
              continue;
            }
            const s = videoScore(v);
            if (s > bestScore) {
              bestScore = s;
              bestFid = fid;
            }
          }
          owner.current = bestFid;
          if (bestFid === msg.fid) update(() => ({ video: msg.v }));
          break;
        }
        case 'page': {
          const { t: _t, ...page } = msg;
          void _t;
          update((s) => ({ pages: [...s.pages.filter((p) => p.fid !== page.fid), page] }));
          break;
        }
        case 'event':
          if (msg.name === 'ended' && msg.fid === owner.current) handlersRef.current.onEnded?.();
          break;
        case 'key':
          handlersRef.current.onKey?.(msg.key, msg.shift, msg.alt);
          break;
        case 'activity':
          if (msg.press) update(() => ({ pressedAt: Date.now() }));
          handlersRef.current.onActivity?.(msg.press);
          break;
        default:
          break;
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [token, frameRef, keyRef, handlersRef]);

  return { available: !!token, video: fresh.video, pages: fresh.pages, pressedAt: fresh.pressedAt, send, probe };
}
