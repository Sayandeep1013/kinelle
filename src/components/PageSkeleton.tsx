import Box from '@mui/material/Box';
import { POSTER_GRID } from '../lib/glass';

/** One shimmering block */
export function Bone({ w = '100%', h = 14, r = 8, sx }: { w?: number | string; h?: number | string; r?: number | string; sx?: object }) {
  // Numbers are pixels (MUI would multiply a bare number by the theme radius)
  return <Box className="shimmer" sx={{ width: w, height: h, borderRadius: typeof r === 'number' ? `${r}px` : r, flexShrink: 0, ...sx }} />;
}

/** A poster card while it loads: same shape as PosterCard, so nothing jumps */
export function PosterBone() {
  return (
    <Box aria-hidden>
      <Bone h="auto" r={16} sx={{ aspectRatio: '2 / 3' }} />
      <Bone w="80%" h={13} sx={{ mt: 1.25 }} />
      <Bone w="45%" h={11} sx={{ mt: 0.75 }} />
    </Box>
  );
}

/**
 * What a page looks like before its code arrives (rare: pages are fetched
 * right after launch). Shaped like the page, never a lone spinner, and it
 * fades in late so a quick load shows nothing at all.
 */
export default function PageSkeleton({ variant = 'grid' }: { variant?: 'grid' | 'detail' | 'player' | 'list' }) {
  const late = { animation: 'fade-in 300ms ease 180ms both' };
  if (variant === 'player') {
    return <Box role="status" aria-label="Loading" sx={{ position: 'fixed', inset: 0, bgcolor: '#000' }} />;
  }
  if (variant === 'detail') {
    return (
      <Box role="status" aria-label="Loading" sx={{ ...late, maxWidth: 1100, mx: 'auto', px: { xs: 2, sm: 3 }, pt: { xs: 9, sm: 4 } }}>
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 4, alignItems: { xs: 'center', sm: 'flex-start' } }}>
          <Bone w={210} h="auto" r={20} sx={{ aspectRatio: '2 / 3' }} />
          <Box sx={{ flex: 1, width: '100%', display: 'grid', gap: 1.5, justifyItems: { xs: 'center', sm: 'start' } }}>
            <Bone w="70%" h={34} r={10} />
            <Bone w="40%" h={14} />
            <Bone w={180} h={52} r={999} sx={{ mt: 1.5 }} />
            <Bone h={90} r={20} sx={{ mt: 1.5 }} />
          </Box>
        </Box>
      </Box>
    );
  }
  if (variant === 'list') {
    return (
      <Box role="status" aria-label="Loading" sx={{ ...late, maxWidth: 760, mx: 'auto', px: 2, pt: 4, display: 'grid', gap: 2 }}>
        <Bone w={180} h={36} r={10} />
        {[0, 1, 2].map((i) => (
          <Bone key={i} h={140} r={22} />
        ))}
      </Box>
    );
  }
  return (
    <Box role="status" aria-label="Loading" sx={{ ...late, maxWidth: 1600, mx: 'auto', px: { xs: 2, sm: 3 }, pt: 4 }}>
      <Bone w={200} h={34} r={10} sx={{ mb: 3 }} />
      <Box sx={POSTER_GRID}>
        {Array.from({ length: 8 }, (_, i) => (
          <PosterBone key={i} />
        ))}
      </Box>
    </Box>
  );
}
