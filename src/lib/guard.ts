/**
 * The Android app's player guard (see PlayerGuardPlugin.java): what the player
 * has requested (video manifests and segments) and what the ad guard stopped,
 * plus the ad-blocking switch. The web version has no such view into the
 * player, so everything here returns null / false there.
 */
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

export interface GuardStatus {
  mediaRequests: number;
  lastMediaAt: number;
  blockedRequests: number;
  blockedNavigations: number;
  blockedPopups: number;
  blockAds: boolean;
}

/** The Android app's PlayerGuard plugin (PlayerGuardPlugin.java); registered once, here */
export interface PlayerGuardPlugin {
  status(): Promise<GuardStatus>;
  reset(): Promise<void>;
  setBlockAds(options: { enabled: boolean }): Promise<{ blockAds: boolean }>;
  /** The in-frame player bridge: on or not, and its token */
  bridge(): Promise<{ available: boolean; token: string }>;
  setFullscreen(o: { enabled: boolean; landscape: boolean }): Promise<{ enabled: boolean }>;
  setKeepAwake(o: { enabled: boolean }): Promise<void>;
  addListener(event: 'fullscreenRequest', fn: () => void): Promise<PluginListenerHandle>;
}

export const NativeGuard = registerPlugin<PlayerGuardPlugin>('PlayerGuard');

/** True where the app can see the player's requests (the Android app). */
export const hasPlayerGuard = (): boolean => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('PlayerGuard');

export async function getGuardStatus(): Promise<GuardStatus | null> {
  if (!hasPlayerGuard()) return null;
  try {
    return await NativeGuard.status();
  } catch {
    return null;
  }
}

export async function resetGuard(): Promise<void> {
  if (!hasPlayerGuard()) return;
  try {
    await NativeGuard.reset();
  } catch {
    // Counting is best effort; playback doesn't depend on it
  }
}

export async function setBlockAds(enabled: boolean): Promise<boolean | null> {
  if (!hasPlayerGuard()) return null;
  try {
    return (await NativeGuard.setBlockAds({ enabled })).blockAds;
  } catch {
    return null;
  }
}

export type StallVerdict = 'playing' | 'waiting' | 'stalled';

/**
 * Video requests seen → playing. Players fetch no video until play is pressed
 * (checked on the emulator), so the clock only starts when the viewer first
 * presses inside the player: none by `stallMs` after that → stalled.
 */
export function stallVerdict(
  status: Pick<GuardStatus, 'mediaRequests'> | null,
  msSincePlayPressed: number | null,
  stallMs: number,
): StallVerdict {
  if (!status) return 'waiting';
  if (status.mediaRequests > 0) return 'playing';
  return msSincePlayPressed !== null && msSincePlayPressed >= stallMs ? 'stalled' : 'waiting';
}
