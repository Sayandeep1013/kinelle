import { useEffect, useRef } from 'react';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import { Play } from './icons';
import type { EpisodeInfo } from '../lib/details';

/** Episode titles for the chosen season; the playing one is marked and scrolled into view. */
export default function EpisodeList({ episodes, current, onPick }: { episodes: EpisodeInfo[]; current: number; onPick: (n: number) => void }) {
  const playing = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    playing.current?.scrollIntoView({ block: 'nearest' });
  }, [current, episodes]);

  return (
    <Box component="ol" aria-label="Episodes in this season" sx={{ listStyle: 'none', m: 0, px: 1.25, pb: 2, pt: 0.5, display: 'grid', gap: 0.25, overflowY: 'auto', flex: 1, minHeight: 0 }}>
      {episodes.map((e) => {
        const active = e.episode === current;
        return (
          <li key={e.episode}>
            <ButtonBase
              ref={active ? playing : undefined}
              onClick={() => onPick(e.episode)}
              aria-current={active ? 'true' : undefined}
              sx={{
                width: '100%', justifyContent: 'flex-start', gap: 1.5, px: 1.25, py: 1.1, borderRadius: '14px', textAlign: 'left',
                bgcolor: active ? 'rgba(255,255,255,0.12)' : 'transparent',
                transition: 'background-color 160ms ease',
                '&:hover, &.Mui-focusVisible': { bgcolor: 'rgba(255,255,255,0.08)' },
                '&.Mui-focusVisible': { outline: '2px solid var(--accent)', outlineOffset: '-2px' },
              }}
            >
              <Box component="span" sx={{ minWidth: 24, display: 'grid', placeItems: 'center', color: active ? 'var(--accent)' : 'var(--text-secondary)', fontWeight: 600, fontSize: '0.88rem', fontFeatureSettings: '"tnum"' }}>
                {active ? <Play weight="fill" /> : e.episode}
              </Box>
              <Typography component="span" variant="body2" sx={{ fontWeight: active ? 650 : 500, flex: 1, minWidth: 0 }}>
                {e.name || `Episode ${e.episode}`}
              </Typography>
            </ButtonBase>
          </li>
        );
      })}
    </Box>
  );
}
