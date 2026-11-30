import { useEffect, useRef, useState } from 'react';
import TextField from '@mui/material/TextField';
import InputAdornment from '@mui/material/InputAdornment';
import IconButton from '@mui/material/IconButton';
import CircularProgress from '@mui/material/CircularProgress';
import { innerButton } from '../lib/glass';
import VoiceSearchButton from './VoiceSearchButton';
import { MagnifyingGlass, X } from './icons';

/** Phone keyboards fire mid-word, so search waits for a short pause */
const TYPE_PAUSE_MS = 650;

const fieldSx = {
  '& .MuiOutlinedInput-root': { height: 44, pr: 1 },
  '& input': { caretColor: 'var(--accent)', py: 0, fontSize: '0.98rem' },
  '& input::-webkit-search-cancel-button': { display: 'none' },
} as const;

const searchIcon = (
  <InputAdornment position="start" sx={{ ml: 0.5, color: 'text.secondary', fontSize: 19 }}>
    <MagnifyingGlass weight="bold" />
  </InputAdornment>
);

/**
 * The header's search box on phones and computers. It searches after a
 * typing pause (or on Enter), shows a small spinner while it waits, and a
 * clear button once there is text. Mounted per page visit (keyed by the
 * location), so its state always matches the address.
 */
export default function SearchField({ query, onSearch }: { query: string; onSearch: (q: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [hasText, setHasText] = useState(!!query);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const run = (value: string) => {
    if (timer.current) clearTimeout(timer.current);
    setWaiting(false);
    onSearch(value);
  };

  const change = (value: string) => {
    setHasText(!!value);
    if (timer.current) clearTimeout(timer.current);
    if (value.trim() === query) {
      setWaiting(false);
      return;
    }
    setWaiting(true);
    timer.current = setTimeout(() => run(value), TYPE_PAUSE_MS);
  };

  const clear = () => {
    if (inputRef.current) inputRef.current.value = '';
    setHasText(false);
    run('');
    inputRef.current?.focus();
  };

  const voice = (text: string) => {
    if (inputRef.current) inputRef.current.value = text;
    setHasText(true);
    run(text);
  };

  return (
    <>
      <TextField
        fullWidth
        size="small"
        inputRef={inputRef}
        defaultValue={query}
        onChange={(e) => change(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return;
          run((e.target as HTMLInputElement).value);
          (e.target as HTMLInputElement).blur();
        }}
        placeholder="Movies and shows"
        autoComplete="off"
        slotProps={{
          htmlInput: { 'aria-label': 'Search movies and shows', enterKeyHint: 'search', type: 'search' },
          input: {
            startAdornment: searchIcon,
            endAdornment:
              waiting || hasText ? (
                <InputAdornment position="end" sx={{ mr: -0.75 }}>
                  {waiting ? (
                    <CircularProgress size={16} sx={{ mx: 1.25, color: 'text.secondary' }} aria-label="Waiting to search" />
                  ) : (
                    <IconButton aria-label="Clear search" onClick={clear} size="small" sx={{ ...innerButton, minWidth: 36, minHeight: 36, color: 'text.secondary', '& svg': { fontSize: 16 } }}>
                      <X weight="bold" />
                    </IconButton>
                  )}
                </InputAdornment>
              ) : undefined,
          },
        }}
        sx={fieldSx}
      />
      <VoiceSearchButton onText={voice} />
    </>
  );
}

/**
 * TV: searches on the button or Enter only (the on-screen keyboard is slow).
 * The mic comes first: focusing the field opens the keyboard, which takes
 * over the D-pad.
 */
export function TvSearchField({ query, onSearch }: { query: string; onSearch: (q: string) => void }) {
  const [value, setValue] = useState(query);
  return (
    <>
      <VoiceSearchButton
        onText={(text) => {
          setValue(text);
          onSearch(text);
        }}
      />
      <TextField
        fullWidth
        size="small"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            onSearch(value);
          }
        }}
        placeholder="Movies and shows"
        autoComplete="off"
        slotProps={{ htmlInput: { 'aria-label': 'Search movies and shows', enterKeyHint: 'search' }, input: { startAdornment: searchIcon } }}
        sx={fieldSx}
      />
      <IconButton aria-label="Search" onClick={() => onSearch(value)} sx={{ ...innerButton, bgcolor: 'rgba(255,255,255,0.08)' }}>
        <MagnifyingGlass />
      </IconButton>
    </>
  );
}
