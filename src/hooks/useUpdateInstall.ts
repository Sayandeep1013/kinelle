import { useCallback, useState } from 'react';
import { applyUpdate } from '../lib/applyUpdate';
import { isDesktopApp } from '../lib/platform';
import type { UpdateInfo, UpdateProgress } from '../lib/update';

export type InstallState =
  | { step: 'idle' }
  | { step: 'working'; progress: UpdateProgress | null }
  | { step: 'failed'; message: string };

function mb(bytes: number): string {
  return (bytes / 1048576).toFixed(bytes < 10 * 1048576 ? 1 : 0);
}

/** "Downloading 12.4 of 38 MB", "Installing…" */
export function describeInstall(state: InstallState): string {
  if (state.step === 'failed') return state.message;
  if (state.step !== 'working') return '';
  const p = state.progress;
  if (!p) return 'Starting the download…';
  if (p.phase === 'install') {
    return isDesktopApp()
      ? 'Installing. Kinelle will close and open again on the new version.'
      : 'Installing. Confirm if Android asks; Kinelle closes to finish the update.';
  }
  return p.total > 0 ? `Downloading ${mb(p.received)} of ${mb(p.total)} MB` : `Downloading ${mb(p.received)} MB`;
}

/** 0-100 for a progress bar, or null while the size isn't known */
export function installPercent(state: InstallState): number | null {
  if (state.step !== 'working' || !state.progress) return null;
  if (state.progress.phase === 'install') return 100;
  return state.progress.total > 0 ? Math.min(100, (state.progress.received / state.progress.total) * 100) : null;
}

/** Downloads and installs an update inside the app, with progress for the UI. */
export function useUpdateInstall() {
  const [state, setState] = useState<InstallState>({ step: 'idle' });
  const install = useCallback(async (update: UpdateInfo) => {
    setState({ step: 'working', progress: null });
    const problem = await applyUpdate(update, (progress) => setState({ step: 'working', progress }));
    // Success usually ends with the app closing; if it's still here, say so only on failure
    setState(problem ? { step: 'failed', message: problem } : { step: 'idle' });
  }, []);
  return { state, install, busy: state.step === 'working' };
}
