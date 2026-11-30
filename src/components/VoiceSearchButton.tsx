import { useCallback, useEffect, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Popper from '@mui/material/Popper';
import Typography from '@mui/material/Typography';
import { Microphone } from './icons';
import { innerButton } from '../lib/glass';
import { isVoiceAvailable, startVoiceSession, voiceErrorMessage, type VoiceSession } from '../lib/voice';

const MESSAGE_MS = 5000;

/** Mic button beside the search bar. Renders nothing where speech isn't available. */
export default function VoiceSearchButton({ onText }: { onText: (text: string) => void }) {
  const [available, setAvailable] = useState(false);
  const [listening, setListening] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const session = useRef<VoiceSession | null>(null);
  // The latest callback: the page may have changed while the user was speaking
  const deliver = useRef(onText);
  useEffect(() => {
    deliver.current = onText;
  }, [onText]);

  useEffect(() => {
    let mounted = true;
    isVoiceAvailable().then((ok) => mounted && setAvailable(ok));
    return () => {
      mounted = false;
      session.current?.cancel();
      session.current = null;
    };
  }, []);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), MESSAGE_MS);
    return () => clearTimeout(timer);
  }, [message]);

  const toggle = useCallback(async () => {
    if (session.current) {
      session.current.cancel();
      return;
    }
    const button = document.activeElement;
    setMessage(null);
    setListening(true);
    const current = startVoiceSession();
    session.current = current;
    try {
      const text = await current.result;
      if (session.current === current) deliver.current(text);
    } catch (e) {
      if (session.current === current) setMessage(voiceErrorMessage((e as Error).message));
    } finally {
      if (session.current === current) {
        session.current = null;
        setListening(false);
        // The system dialog drops focus; give it back so a TV remote keeps its place
        if (document.activeElement === document.body && button instanceof HTMLElement && button.isConnected) {
          button.focus();
        }
      }
    }
  }, []);

  if (!available) return null;
  const status = listening ? 'Listening… say a movie or TV show' : message;

  return (
    <>
      <IconButton
        ref={setAnchor}
        onClick={toggle}
        aria-label={listening ? 'Stop voice search' : 'Search by voice'}
        aria-pressed={listening}
        sx={{
          ...innerButton,
          flexShrink: 0,
          width: 44,
          height: 44,
          bgcolor: listening ? 'var(--accent)' : 'rgba(255,255,255,0.08)',
          color: listening ? 'var(--on-accent)' : 'var(--halo-white)',
          // A soft ring that breathes while it listens
          boxShadow: listening ? '0 0 0 0 rgba(var(--accent-rgb), 0.5)' : 'none',
          animation: listening ? 'mic-ring 1.4s ease-out infinite' : 'none',
          '@keyframes mic-ring': { to: { boxShadow: '0 0 0 12px rgba(var(--accent-rgb), 0)' } },
          '&:hover': { bgcolor: listening ? 'var(--accent)' : 'rgba(255,255,255,0.14)' },
          '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
        }}
      >
        <Microphone weight={listening ? 'fill' : 'regular'} />
      </IconButton>
      <Popper open={Boolean(status)} anchorEl={anchor} placement="bottom-end" sx={{ zIndex: 1300 }}>
        <Paper className="glass" sx={{ mt: 1.5, px: 2, py: 1.25, maxWidth: 'min(320px, 90vw)', borderRadius: '18px', bgcolor: 'transparent', animation: 'materialize 260ms var(--ease-out) both' }}>
          <Box role="status" aria-live="polite">
            <Typography variant="body2">{status}</Typography>
          </Box>
        </Paper>
      </Popper>
    </>
  );
}
