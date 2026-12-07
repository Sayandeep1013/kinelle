import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import LinearProgress from '@mui/material/LinearProgress';
import {
  APP_VERSION, UPDATE_REPO, checkForUpdate, isCheckDue, isSnoozed, markChecked, snooze, type UpdateInfo,
} from '../lib/update';
import { describeInstall, installPercent, useUpdateInstall } from '../hooks/useUpdateInstall';

const RECHECK_EVERY_MS = 60 * 60 * 1000;

/** Checks on launch and daily, and politely offers a newer release. */
export default function UpdatePrompt() {
  const { pathname } = useLocation();
  const [update, setUpdate] = useState<UpdateInfo | null>(null);
  const { state, install, busy } = useUpdateInstall();

  const check = useCallback(async () => {
    markChecked();
    const result = await checkForUpdate();
    if (result.status === 'update' && !isSnoozed(result.update.version)) setUpdate(result.update);
  }, []);

  useEffect(() => {
    if (!UPDATE_REPO) return;
    const launch = setTimeout(check, 1500);
    const daily = setInterval(() => {
      if (isCheckDue()) check();
    }, RECHECK_EVERY_MS);
    return () => {
      clearTimeout(launch);
      clearInterval(daily);
    };
  }, [check]);

  // Never interrupt playback: wait until the user leaves the player
  if (!update || pathname.startsWith('/watch/')) return null;

  const later = () => {
    if (busy) return;
    snooze(update.version);
    setUpdate(null);
  };

  const status = describeInstall(state);
  const percent = installPercent(state);

  // TV remote: left and right move between the two buttons
  const moveFocus = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const buttons = [...e.currentTarget.querySelectorAll('button')];
    const next = buttons[(buttons.indexOf(document.activeElement as HTMLButtonElement) + 1) % buttons.length];
    e.preventDefault();
    next?.focus();
  };

  return (
    <Dialog open onClose={later} aria-labelledby="update-title" maxWidth="xs" fullWidth>
      <DialogTitle id="update-title">A new version of Kinelle is available</DialogTitle>
      <DialogContent>
        <DialogContentText sx={{ mb: update.notes ? 1.5 : 0 }}>
          Version {update.version} is ready. You have {APP_VERSION}.
        </DialogContentText>
        {update.notes && (
          <DialogContentText variant="body2" sx={{ whiteSpace: 'pre-line', maxHeight: 160, overflow: 'auto' }}>
            {update.notes}
          </DialogContentText>
        )}
        {state.step === 'working' && (
          <LinearProgress
            variant={percent === null ? 'indeterminate' : 'determinate'}
            value={percent ?? 0}
            aria-label="Update progress"
            sx={{ mt: 2, height: 6, borderRadius: 3 }}
          />
        )}
        {status && (
          <DialogContentText
            variant="body2"
            role={state.step === 'failed' ? 'alert' : 'status'}
            sx={{ mt: 1.5, color: state.step === 'failed' ? '#FF9F0A' : undefined, overflowWrap: 'anywhere' }}
          >
            {status}
          </DialogContentText>
        )}
      </DialogContent>
      <DialogActions onKeyDown={moveFocus}>
        <Button variant="outlined" onClick={later} disabled={busy}>Later</Button>
        <Button variant="contained" onClick={() => install(update)} disabled={busy} autoFocus>
          {busy ? 'Updating…' : 'Update now'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
