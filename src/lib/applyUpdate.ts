import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { snooze, type UpdateInfo, type UpdateProgress } from './update';
import { isDesktopApp } from './platform';

interface AppUpdatePlugin {
  /** Opens a GitHub link in the device's browser or downloader (builds before 2.0.2 only had this). */
  openDownload(options: { url: string }): Promise<void>;
  /**
   * Downloads the APK inside the app and hands it to Android's installer.
   * Resolves once the install is under way: Android then closes Kinelle to
   * replace it. Rejects with code NEEDS_PERMISSION when the viewer declined
   * "Install unknown apps" for Kinelle.
   */
  downloadAndInstall(options: { url: string }): Promise<void>;
  addListener(event: 'updateProgress', fn: (p: UpdateProgress) => void): Promise<PluginListenerHandle>;
}

const NativeUpdate = registerPlugin<AppUpdatePlugin>('AppUpdate');

type OnProgress = (p: UpdateProgress) => void;

/** True where the app can replace itself without the browser. */
export function canUpdateInApp(): boolean {
  return isDesktopApp() || Capacitor.isNativePlatform();
}

async function desktopUpdate(update: UpdateInfo, onProgress?: OnProgress): Promise<string | null> {
  try {
    const { check } = await import('@tauri-apps/plugin-updater');
    const found = await check();
    if (found) {
      let received = 0;
      let total = 0;
      await found.downloadAndInstall((e) => {
        if (e.event === 'Started') total = e.data.contentLength ?? 0;
        else if (e.event === 'Progress') {
          received += e.data.chunkLength;
          onProgress?.({ phase: 'download', received, total });
        } else if (e.event === 'Finished') onProgress?.({ phase: 'install' });
      });
      // Windows closes the app to run the installer, which opens it again;
      // elsewhere the new version starts here
      const { relaunch } = await import('@tauri-apps/plugin-process');
      await relaunch();
      return null;
    }
  } catch {
    // No signed update for this system (or offline): the release page has the installer
  }
  try {
    const { openUrl } = await import('@tauri-apps/plugin-opener');
    await openUrl(update.pageUrl);
    return "This version couldn't be installed from inside the app, so its download page is open in your browser.";
  } catch {
    return `Couldn't open the browser. Visit ${update.pageUrl}`;
  }
}

async function androidUpdate(update: UpdateInfo, onProgress?: OnProgress): Promise<string | null> {
  if (!update.apkUrl) return `This release has no Android download yet. Visit ${update.pageUrl}`;
  let listener: PluginListenerHandle | null = null;
  try {
    listener = await NativeUpdate.addListener('updateProgress', (p) => onProgress?.(p));
    await NativeUpdate.downloadAndInstall({ url: update.apkUrl });
    return null;
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === 'NEEDS_PERMISSION') return 'Allow Kinelle to install apps (Android just asked), then tap Update again.';
    if (code === 'CANCELLED') return 'The update was cancelled. Tap Update to try again.';
    // Builds before 2.0.2 have only the browser route
    if (code === 'UNIMPLEMENTED' || /not implemented/i.test(String((err as Error)?.message))) {
      try {
        await NativeUpdate.openDownload({ url: update.apkUrl });
        return null;
      } catch {
        /* fall through */
      }
    }
    return `The update couldn't be installed${(err as Error)?.message ? `: ${(err as Error).message}` : ''}. Visit ${update.pageUrl}`;
  } finally {
    listener?.remove();
  }
}

/** Start the update. @returns a message to show if it couldn't be done in the app. */
export async function applyUpdate(update: UpdateInfo, onProgress?: OnProgress): Promise<string | null> {
  if (isDesktopApp()) return desktopUpdate(update, onProgress);
  if (!Capacitor.isNativePlatform()) {
    // The site may not be redeployed yet; don't ask again straight after reloading
    snooze(update.version);
    window.location.reload();
    return null;
  }
  return androidUpdate(update, onProgress);
}
