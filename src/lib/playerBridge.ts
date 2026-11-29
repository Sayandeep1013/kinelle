/**
 * The app's side of the player bridge (public/player-bridge.js), which the
 * Android and desktop apps run inside every player frame. Through it the app
 * can see and drive the player's <video>; in a plain browser it doesn't exist
 * and every control that needs it stays hidden.
 */
import { Capacitor, registerPlugin } from '@capacitor/core';
import { hasPlayerGuard } from './guard';

export const BRIDGE_NS = 'kinelle-bridge';

export interface BridgeTrack {
  /** Index in the video's textTracks */
  i: number;
  label: string;
  lang: string;
  mode: 'disabled' | 'hidden' | 'showing';
  /** A track the app loaded from a subtitle file */
  ours: boolean;
}

export interface BridgeVideo {
  paused: boolean;
  ended: boolean;
  time: number;
  duration: number;
  buffered: number;
  rate: number;
  /** 0 to 2; above 1 is a Web Audio boost */
  volume: number;
  muted: boolean;
  ready: number;
  waiting: boolean;
  width: number;
  height: number;
  tracks: BridgeTrack[];
  /** Subtitles: -3 the player's own (default), -1 off, -2 a loaded file, else a track the bridge draws */
  sub: number;
  /** Name of the loaded file, when sub is -2 */
  subLabel: string;
  /** Whether volume above 100% is possible for this video */
  boost: boolean;
  loop: { a: number; b: number } | null;
  area: number;
  /** Heights the stream's playlist offers, tallest first; empty if unknown */
  qualities: number[];
  /** Height the player was asked to start at; 0 = automatic */
  quality: number;
  /** The player's own controls are hidden (Kinelle's are the only ones) */
  hidingControls: boolean;
}

export interface BridgePage {
  fid: string;
  depth: number;
  origin: string;
  status: number;
  notFound: boolean;
  hasVideo: boolean;
  title: string;
  snippet?: string;
}

/** Messages from the bridge in a frame to the app. */
export type BridgeMessage =
  | { t: 'hello'; fid: string; depth: number; origin: string }
  | { t: 'bye'; fid: string }
  | ({ t: 'page' } & BridgePage)
  | { t: 'state'; fid: string; depth: number; origin: string; v: BridgeVideo }
  | { t: 'event'; fid: string; name: 'ended' | 'playing' }
  | { t: 'key'; fid: string; key: string; shift: boolean; alt: boolean }
  | { t: 'activity'; fid: string; press: boolean }
  | { t: 'result'; fid: string; id: string; cmd: string; out: string };

interface BridgePlugin {
  bridge(): Promise<{ available: boolean; token: string }>;
}

const NativeGuard = registerPlugin<BridgePlugin>('PlayerGuard');

declare global {
  interface Window {
    __KINELLE_BRIDGE__?: { token: string; version: number };
  }
}

let tokenPromise: Promise<string | null> | null = null;

/** The bridge's token, or null where there is no bridge (the web version). */
export function getBridgeToken(): Promise<string | null> {
  if (!tokenPromise) {
    tokenPromise = (async () => {
      // Desktop app (and tests): the script announces itself in the app's page
      if (typeof window !== 'undefined' && window.__KINELLE_BRIDGE__?.token) return window.__KINELLE_BRIDGE__.token;
      if (Capacitor.isNativePlatform() && hasPlayerGuard()) {
        try {
          const b = await NativeGuard.bridge();
          return b.available && b.token ? b.token : null;
        } catch {
          return null;
        }
      }
      return null;
    })();
  }
  return tokenPromise;
}

/** Synchronous best guess, for the first render. */
export function bridgeTokenNow(): string | null {
  return typeof window !== 'undefined' ? window.__KINELLE_BRIDGE__?.token ?? null : null;
}

/** True if `source` is the iframe's window or any frame inside it. */
export function isInside(source: MessageEventSource | null, frame: Window | null | undefined): boolean {
  if (!source || !frame) return false;
  let w = source as Window;
  for (let i = 0; i < 12 && w; i++) {
    if (w === frame) return true;
    let parent: Window;
    try {
      parent = w.parent;
    } catch {
      return false;
    }
    if (!parent || parent === w) return false;
    w = parent;
  }
  return false;
}

export function parseBridgeMessage(data: unknown, token: string): BridgeMessage | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  if (d.ns !== BRIDGE_NS || d.token !== token || typeof d.t !== 'string' || typeof d.fid !== 'string') return null;
  return d as unknown as BridgeMessage;
}

/** Which frame's video is the film: long ones first, then the biggest. */
export function videoScore(v: BridgeVideo): number {
  return (v.duration > 120 ? 1e9 : 0) + (v.ready > 0 ? 1e8 : 0) + v.area;
}

/** A video long enough to be the title, not an ad clip. */
export const isTitleVideo = (v: BridgeVideo | null | undefined): boolean => !!v && v.duration > 120 && v.ready >= 1;

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) seconds = 0;
  const s = Math.floor(seconds % 60);
  const m = Math.floor((seconds / 60) % 60);
  const h = Math.floor(seconds / 3600);
  const mm = h > 0 ? String(m).padStart(2, '0') : String(m);
  return `${h > 0 ? `${h}:` : ''}${mm}:${String(s).padStart(2, '0')}`;
}

/** "1:02:03", "62:03", "75" (seconds) or "1h2m3s" → seconds; null when unreadable. */
export function parseTime(text: string): number | null {
  const t = text.trim();
  if (!t) return null;
  if (/^\d+(\.\d+)?$/.test(t)) return Number(t);
  const hms = t.match(/^(?:(\d+)h)?\s*(?:(\d+)m)?\s*(?:(\d+)s)?$/i);
  if (hms && (hms[1] || hms[2] || hms[3])) return (Number(hms[1] ?? 0) * 3600) + (Number(hms[2] ?? 0) * 60) + Number(hms[3] ?? 0);
  const parts = t.split(':');
  if (parts.length < 2 || parts.length > 3 || parts.some((p) => !/^\d+$/.test(p))) return null;
  return parts.reduce((acc, p) => acc * 60 + Number(p), 0);
}
