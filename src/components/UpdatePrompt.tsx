import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import {
  APP_VERSION, UPDATE_REPO, checkForUpdate, isCheckDue, isSnoozed, markChecked, snooze, type UpdateInfo,
} from '../lib/update';
import { applyUpdate } from '../lib/applyUpdate';

const RECHECK_EVERY_MS = 60 * 60 * 1000;

/** Checks on launch and daily, and politely offers a newer release. */
export default function UpdatePrompt() {
  const { pathname } = useLocation();
  const [update, setUpdate] = useState<UpdateInfo | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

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
    snooze(update.version);
    setUpdate(null);
    setProblem(null);
  };

  const updateNow = async () => {
    const error = await applyUpdate(update);
    if (error) setProblem(error);
  };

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
        {problem && (
          <DialogContentText variant="body2" role="alert" sx={{ mt: 1.5, color: '#FF9F0A', wordBreak: 'break-all' }}>
            {problem}
          </DialogContentText>
        )}
      </DialogContent>
      <DialogActions onKeyDown={moveFocus}>
        <Button variant="outlined" onClick={later}>Later</Button>
        <Button variant="contained" onClick={updateNow} autoFocus>
          Update now
        </Button>
      </DialogActions>
    </Dialog>
  );
}
