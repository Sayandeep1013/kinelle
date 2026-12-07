/**
 * Server scan: when a title opens, try the embed servers one at a time until
 * one actually has it, then stop there.
 *
 * What counts as "has it" depends on what the app can see:
 *  - with the player bridge (Android and desktop apps), a real video of
 *    feature length in any frame, or a page that says "not found";
 *  - everywhere, a player's own progress messages, and a host that can't be
 *    reached at all;
 *  - in the Android app without the bridge, the player's video requests.
 * A plain browser can't look inside most players, so there the scan only
 * moves on from servers that clearly failed and asks about the rest.
 */
import { EMBED_SERVERS } from './peachify';

export interface ScoutSignals {
  /** Since this server's page started loading */
  elapsedMs: number;
  bridge: boolean;
  unreachable: boolean;
  /** Feature-length video seen by the bridge */
  titleVideo: boolean;
  /** Some frame has a <video>, still loading (slow players on phones) */
  videoPresent: boolean;
  /** MEDIA_DATA / PLAYER_EVENT from the player */
  progressMessage: boolean;
  /** Android guard counted video requests (no bridge) */
  mediaRequests: boolean;
  /** The player's own page answered with an HTTP error */
  httpError: boolean;
  /** A player page says the title isn't there */
  notFound: boolean;
  /** Since the viewer last pressed inside the player; null if never */
  sincePressMs: number | null;
}

export type ScoutVerdict =
  | { verdict: 'found' }
  | { verdict: 'missing'; reason: string }
  | { verdict: 'waiting' }
  /** Can't tell (no bridge, or the viewer is busy in the player): ask, don't move */
  | { verdict: 'unsure' };

/**
 * With the bridge, a server that shows no <video> for this long is skipped.
 * Not shorter: on a slow device (Android 14 emulator, low-end TV boxes)
 * Videasy, the default server, puts its <video> on the page only after
 * ~25-30 s, and 18 s skipped it every time.
 */
export const SCOUT_TIMEOUT_MS = 35000;
/** ...and this long once a player has put a <video> on its page (checked: Videasy on a phone starts at ~22 s) */
export const LOADING_TIMEOUT_MS = 45000;
/** Without the bridge, ask after this long */
export const ASK_AFTER_MS = 12000;
/** The viewer is using the player (picking a source, say): give them this long */
export const PRESS_GRACE_MS = 30000;

export function scoutVerdict(s: ScoutSignals): ScoutVerdict {
  if (s.titleVideo || s.progressMessage || (!s.bridge && s.mediaRequests)) return { verdict: 'found' };
  if (s.unreachable) return { verdict: 'missing', reason: "can't be reached" };
  if (s.httpError) return { verdict: 'missing', reason: 'is down' };
  if (s.notFound) return { verdict: 'missing', reason: "doesn't have it" };
  if (!s.bridge) return s.elapsedMs >= ASK_AFTER_MS ? { verdict: 'unsure' } : { verdict: 'waiting' };
  if (s.sincePressMs !== null) return s.sincePressMs >= PRESS_GRACE_MS ? { verdict: 'unsure' } : { verdict: 'waiting' };
  const limit = s.videoPresent ? LOADING_TIMEOUT_MS : SCOUT_TIMEOUT_MS;
  return s.elapsedMs >= limit ? { verdict: 'missing', reason: s.videoPresent ? "didn't start playing" : 'showed no video' } : { verdict: 'waiting' };
}

/** When the bridge asks frames to start their player during a scan */
export const PROBE_AT_MS = [3500, 7000, 11000, 15000];

// ---------- remembering which server had a title ----------

const TITLE_KEY = 'kinelle_title_servers';
const MAX_TITLES = 300;

function readTitles(): Record<string, { id: string; at: number }> {
  try {
    return JSON.parse(localStorage.getItem(TITLE_KEY) || '{}');
  } catch {
    return {};
  }
}

export function rememberServer(titleKey: string, serverIndex: number): void {
  const id = EMBED_SERVERS[serverIndex]?.id;
  if (!id) return;
  const all = readTitles();
  all[titleKey] = { id, at: Date.now() };
  const keys = Object.keys(all);
  if (keys.length > MAX_TITLES) {
    keys.sort((a, b) => all[a].at - all[b].at).slice(0, keys.length - MAX_TITLES).forEach((k) => delete all[k]);
  }
  try {
    localStorage.setItem(TITLE_KEY, JSON.stringify(all));
  } catch {
    // storage full or disabled: the scan just starts from the default
  }
}

export function rememberedServer(titleKey: string): number | null {
  const id = readTitles()[titleKey]?.id;
  if (!id) return null;
  const i = EMBED_SERVERS.findIndex((s) => s.id === id);
  return i >= 0 ? i : null;
}

/** Where a scan starts: the server that had this title before, else the default. */
export function scanStart(titleKey: string, preferred: number): number {
  return rememberedServer(titleKey) ?? preferred;
}

// ---------- the setting ----------

const AUTO_KEY = 'kinelle_auto_scan';

export function getAutoScan(): boolean {
  try {
    return localStorage.getItem(AUTO_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setAutoScan(on: boolean): void {
  try {
    localStorage.setItem(AUTO_KEY, on ? 'on' : 'off');
  } catch {
    // not saved
  }
}
