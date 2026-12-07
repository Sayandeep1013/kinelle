import { useRef, useState, type ReactNode } from 'react';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import BrandMark from './BrandMark';
import { Play, X } from './icons';
import { glassSurface } from '../lib/glass';
import { markShared } from '../lib/transitions';
import { CARD_ATTR } from '../lib/cardFocus';

interface PosterCardProps {
  title: string;
  image?: string;
  /** Small line under the title (year, episode, "2 h ago") */
  caption?: ReactNode;
  /** Top-left tag (Show / Movie) */
  tag?: ReactNode;
  /** 0-100: a progress bar along the bottom of the picture */
  progress?: number;
  onOpen: () => void;
  onRemove?: () => void;
  /** Position in a list, for the staggered entrance */
  index?: number;
  busy?: boolean;
  /** A play badge (resume cards) */
  playable?: boolean;
  /** The poster flies to the detail page when opened */
  morph?: boolean;
}

/**
 * A title as a poster. Content layer: no glass on the card itself, just the
 * art with a hairline edge; the small controls on it are glass.
 */
export default function PosterCard({ title, image, caption, tag, progress, onOpen, onRemove, index = 0, busy, playable, morph }: PosterCardProps) {
  const [state, setState] = useState<'loading' | 'ready' | 'broken'>('loading');
  const art = useRef<HTMLDivElement>(null);
  const showImage = image && state !== 'broken';
  const open = () => {
    if (morph) markShared(art.current);
    onOpen();
  };

  return (
    <Card
      className="poster-card"
      {...{ [CARD_ATTR]: title }}
      style={{ animationDelay: `${Math.min(index, 12) * 40}ms` }}
      sx={{ position: 'relative', height: '100%', opacity: busy ? 0.75 : 1, transition: 'opacity 200ms ease' }}
    >
      <CardActionArea
        onClick={open}
        onKeyDown={(e: React.KeyboardEvent) => {
          // TV remotes send Enter, which a CDP/WebView button may not turn into a click
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            open();
          }
        }}
        sx={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'stretch', justifyContent: 'flex-start' }}
      >
        <Box
          ref={art}
          className={`poster-art${showImage && state === 'loading' ? ' shimmer' : ''}`}
          sx={{
            position: 'relative',
            aspectRatio: '2 / 3',
            overflow: 'hidden',
            borderRadius: '16px',
            bgcolor: 'rgba(255,255,255,0.05)',
            boxShadow: '0 12px 28px -16px rgba(0,0,0,0.9)',
            display: 'grid',
            placeItems: 'center',
            // keeps the radius while the image scales (Safari/WebView)
            isolation: 'isolate',
          }}
        >
          {showImage ? (
            <Box
              component="img"
              src={image}
              alt=""
              loading="lazy"
              decoding="async"
              onLoad={() => setState('ready')}
              onError={() => setState('broken')}
              sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: state === 'ready' ? 1 : 0, transition: 'opacity 320ms ease' }}
            />
          ) : (
            <Box sx={{ textAlign: 'center', px: 1.5, color: 'var(--text-secondary)', display: 'grid', justifyItems: 'center', gap: 1 }}>
              <BrandMark size={34} />
              <Typography sx={{ fontWeight: 600, fontSize: '0.9rem', lineHeight: 1.2, color: 'var(--halo-white)' }}>{title}</Typography>
            </Box>
          )}
          {/* a soft top sheen, like light on a print */}
          <Box aria-hidden sx={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: 'linear-gradient(160deg, rgba(255,255,255,0.10), transparent 35%)' }} />
          {tag && <Box sx={{ position: 'absolute', top: 8, left: 8 }}>{tag}</Box>}
          {(playable || progress !== undefined) && (
            <Box aria-hidden sx={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '45%', background: 'linear-gradient(0deg, rgba(0,0,0,0.75), transparent)', pointerEvents: 'none' }} />
          )}
          {playable && (
            <Box
              aria-hidden
              className="liquid"
              sx={{
                ...glassSurface,
                position: 'absolute', right: 8, bottom: progress !== undefined ? 18 : 8, width: 36, height: 36, borderRadius: '50%',
                display: 'grid', placeItems: 'center', color: '#fff', fontSize: 16,
              }}
            >
              <Play weight="fill" />
            </Box>
          )}
          {progress !== undefined && (
            <Box sx={{ position: 'absolute', left: 10, right: playable ? 52 : 10, bottom: 10, height: 4, borderRadius: 4, bgcolor: 'rgba(255,255,255,0.25)', overflow: 'hidden' }}>
              <Box sx={{ height: '100%', width: `${Math.max(4, Math.min(100, progress))}%`, borderRadius: 4, bgcolor: 'var(--accent)' }} />
            </Box>
          )}
          {busy && (
            <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', bgcolor: 'rgba(0,0,0,0.45)', animation: 'fade-in 200ms ease both' }}>
              <CircularProgress size={30} sx={{ color: '#fff' }} aria-label="Opening" />
            </Box>
          )}
        </Box>
        <Box sx={{ pt: 1.1, px: 0.25, minWidth: 0 }}>
          {/* Two lines: "El Camino: A Breaking Bad Movie" keeps the part that tells it apart */}
          <Typography
            variant="subtitle2"
            title={title}
            sx={{ fontWeight: 600, fontSize: '0.9rem', lineHeight: 1.25, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', overflowWrap: 'anywhere' }}
          >
            {title}
          </Typography>
          {caption && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mt: 0.35, minHeight: 18, fontSize: '0.78rem', color: 'var(--text-secondary)', overflow: 'hidden', whiteSpace: 'nowrap', fontFeatureSettings: '"tnum"' }}>
              {caption}
            </Box>
          )}
        </Box>
      </CardActionArea>
      {onRemove && (
        <IconButton
          aria-label={`Remove ${title}`}
          data-card-remove=""
          onClick={onRemove}
          size="small"
          className="liquid"
          sx={{ ...glassSurface, position: 'absolute', top: 6, right: 6, minWidth: 34, minHeight: 34, width: 34, height: 34, color: '#fff', '& svg': { fontSize: 15 }, '&:hover': { background: 'rgba(255,69,58,0.7)' } }}
        >
          <X weight="bold" />
        </IconButton>
      )}
    </Card>
  );
}

/** Small tag for the top-left of a poster */
export function PosterTag({ children }: { children: ReactNode }) {
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-block', px: 0.9, py: '3px', fontWeight: 600, fontSize: '0.66rem', letterSpacing: '0.04em', textTransform: 'uppercase',
        color: '#fff', bgcolor: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', borderRadius: 999,
      }}
    >
      {children}
    </Box>
  );
}
