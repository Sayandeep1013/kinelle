import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import { CaretLeft, CaretRight } from './icons';

interface EpisodeDialProps {
  episode: number;
  onPrevious: () => void;
  onNext: () => void;
}

/** Episode stepper for TV and for shows with no episode list: big number, two round buttons. */
export default function EpisodeDial({ episode, onPrevious, onNext }: EpisodeDialProps) {
  const arrow = {
    width: { xs: 52, tv: 60 },
    height: { xs: 52, tv: 60 },
    bgcolor: 'rgba(255,255,255,0.1)',
    '& svg': { fontSize: 22 },
    '&:hover': { bgcolor: 'rgba(255,255,255,0.16)' },
    '&:focus-visible': { outline: '2px solid var(--accent)', outlineOffset: '3px' },
    '&.Mui-disabled': { opacity: 0.3 },
  };

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, px: 1, py: 1, borderRadius: 999, bgcolor: 'rgba(255,255,255,0.05)' }}>
      <IconButton aria-label="Previous episode" onClick={onPrevious} disabled={episode <= 1} sx={arrow}>
        <CaretLeft weight="bold" />
      </IconButton>
      <Box sx={{ textAlign: 'center' }}>
        <Typography variant="caption" sx={{ display: 'block', lineHeight: 1 }}>Episode</Typography>
        <Typography
          key={episode}
          aria-live="polite"
          aria-label={`Episode ${episode}`}
          sx={{ fontWeight: 700, fontSize: { xs: '2rem', tv: '2.4rem' }, letterSpacing: '-0.03em', lineHeight: 1.1, fontFeatureSettings: '"tnum"', animation: 'rise-in 260ms var(--ease-out) both' }}
        >
          {episode}
        </Typography>
      </Box>
      <IconButton aria-label="Next episode" onClick={onNext} sx={arrow}>
        <CaretRight weight="bold" />
      </IconButton>
    </Box>
  );
}
