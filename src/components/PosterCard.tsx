import { useState, type ReactNode } from 'react';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import CloseIcon from '@mui/icons-material/Close';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import PixelIcon from './PixelIcons';
import { pxFrame } from '../lib/pixel';

interface PosterCardProps {
  title: string;
  image?: string;
  /** Small line under the title (year, episode, "2 h ago") */
  caption?: ReactNode;
  /** Top-left tag (SHOW / MOVIE) */
  tag?: ReactNode;
  /** 0-100: a progress bar along the bottom of the picture */
  progress?: number;
  onOpen: () => void;
  onRemove?: () => void;
  /** Position in a list, for the staggered entrance and travelling rim */
  index?: number;
  busy?: boolean;
  /** Show a play badge on hover (resume cards) */
  playable?: boolean;
}

/** A title as a pixel-framed poster card; used by search results and every rail. */
export default function PosterCard({ title, image, caption, tag, progress, onOpen, onRemove, index = 0, busy, playable }: PosterCardProps) {
  const [broken, setBroken] = useState(false);
  const showImage = image && !broken;
  return (
    <Card
      className="result-card"
      style={{
        // 0.05s apart on arrival, capped so long lists don't crawl
        animationDelay: `${Math.min(index, 14) * 0.05}s`,
        ['--rim-delay' as string]: `${(index % 12) * 0.45}s`,
      }}
      sx={{ position: 'relative', height: 'calc(100% - 6px)', display: 'flex', flexDirection: 'column', opacity: busy ? 0.7 : 1 }}
    >
      <CardActionArea
        onClick={onOpen}
        onKeyDown={(e: React.KeyboardEvent) => {
          // TV remotes send Enter, which a CDP/WebView button may not turn into a click
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpen();
          }
        }}
        sx={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'stretch', justifyContent: 'flex-start' }}
      >
        <Box className="px-dither" sx={{ position: 'relative', aspectRatio: '2/3', overflow: 'hidden', bgcolor: 'var(--void-elevated)', display: 'grid', placeItems: 'center' }}>
          {showImage ? (
            <Box
              component="img"
              src={image}
              alt={title}
              loading="lazy"
              onError={() => setBroken(true)}
              sx={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                // Slight desaturation at rest, full colour on hover
                filter: 'saturate(0.85)',
                transition: 'filter 0.3s ease, transform 0.3s cubic-bezier(0.4,0,0.2,1)',
                '.MuiCardActionArea-root:hover &, .MuiCardActionArea-root.Mui-focusVisible &': { filter: 'saturate(1.05)', transform: 'scale(1.05)' },
              }}
            />
          ) : (
            <Box sx={{ textAlign: 'center', px: 1.5, color: 'var(--text-secondary)' }}>
              <PixelIcon name="mark" size={34} color="var(--accent)" />
              <Typography sx={{ mt: 1, fontFamily: 'var(--font-display)', fontSize: '0.95rem', lineHeight: 1.15 }}>{title}</Typography>
            </Box>
          )}
          {showImage && <span className="poster-title" aria-hidden="true">{title}</span>}
          {tag && <Box sx={{ position: 'absolute', top: 8, left: 8 }}>{tag}</Box>}
          {playable && (
            <Box
              aria-hidden
              sx={{
                position: 'absolute', top: '50%', left: '50%', width: 52, height: 52, ml: '-26px', mt: '-26px',
                display: 'grid', placeItems: 'center', bgcolor: 'var(--button-from)', color: 'var(--on-accent)',
                borderRadius: 'var(--r)', boxShadow: pxFrame('var(--accent-deep)'), opacity: 0, transition: 'opacity 0.2s ease',
                '.MuiCardActionArea-root:hover &, .MuiCardActionArea-root.Mui-focusVisible &': { opacity: 1 },
                '@media (hover: none)': { opacity: 0.9, width: 40, height: 40, ml: '-20px', mt: '-20px' },
              }}
            >
              <PlayArrowIcon />
            </Box>
          )}
          {progress !== undefined && (
            <Box sx={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 5, bgcolor: 'rgba(0,0,0,0.6)' }}>
              <Box sx={{ height: '100%', width: `${Math.max(3, progress)}%`, bgcolor: 'var(--accent)', boxShadow: '0 0 8px var(--accent-glow)' }} />
            </Box>
          )}
          {busy && (
            <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', bgcolor: 'rgba(5, 5, 5, 0.6)' }}>
              <CircularProgress size={34} sx={{ color: 'var(--radio-gold)' }} />
            </Box>
          )}
        </Box>
        <Box sx={{ px: 1.25, pt: 1, pb: 1.25, minWidth: 0 }}>
          {/* Two lines: "El Camino: A Breaking Bad Movie" keeps the part that tells it apart */}
          <Typography
            variant="subtitle2"
            title={title}
            sx={{ fontWeight: 600, lineHeight: 1.3, minHeight: '2.6em', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', overflowWrap: 'anywhere' }}
          >
            {title}
          </Typography>
          {caption && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mt: 0.25, minHeight: 20, fontSize: '0.78rem', color: 'var(--text-secondary)', letterSpacing: 0, overflow: 'hidden', whiteSpace: 'nowrap' }}>
              {caption}
            </Box>
          )}
        </Box>
      </CardActionArea>
      {onRemove && (
        <IconButton
          aria-label={`Remove ${title}`}
          onClick={onRemove}
          size="small"
          sx={{ position: 'absolute', top: 6, right: 6, minWidth: 40, minHeight: 40, bgcolor: 'rgba(5,5,5,0.8)', color: '#fff', borderRadius: 'var(--r)', boxShadow: pxFrame('var(--line)', 2), '&:hover': { bgcolor: 'rgba(var(--accent-rgb),0.5)' } }}
        >
          <CloseIcon fontSize="small" />
        </IconButton>
      )}
    </Card>
  );
}

/** Small pixel tag for the top-left of a poster */
export function PosterTag({ children }: { children: ReactNode }) {
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-block', px: 0.75, py: '1px', fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: '0.7rem',
        letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--radio-gold)', bgcolor: 'rgba(5,5,5,0.85)',
        borderRadius: 'var(--r)', boxShadow: pxFrame('var(--line)', 2),
      }}
    >
      {children}
    </Box>
  );
}
