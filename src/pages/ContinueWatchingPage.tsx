import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import DeleteSweepIcon from '@mui/icons-material/DeleteSweep';
import StaticNoise from '../components/StaticNoise';
import PixelIcon from '../components/PixelIcons';
import PosterCard from '../components/PosterCard';
import { useWatchHistory } from '../hooks/useWatchHistory';
import { useLibrary } from '../hooks/useLibrary';
import { continueLink, imdbFor } from '../lib/continueWatching';
import { clearRecent, posterFor, timeAgo, titleQuery, toggleMyList, type SavedTitle } from '../lib/library';

const GRID = {
  display: 'grid',
  gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(auto-fill, minmax(156px, 1fr))', lg: 'repeat(auto-fill, minmax(172px, 1fr))' },
  gap: { xs: 1.5, sm: 2.25 },
} as const;

function Section({ heading, count, children }: { heading: string; count: number; children: ReactNode }) {
  return (
    <Box component="section" aria-label={heading} sx={{ mb: { xs: 4, sm: 5 } }}>
      <Typography variant="h6" component="h2" sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5, textTransform: 'none', letterSpacing: '-0.01em' }}>
        <Box component="span" aria-hidden sx={{ width: 4, height: 18, borderRadius: 2, bgcolor: 'var(--accent)', boxShadow: '0 0 8px var(--accent-glow)' }} />
        {heading}
        <Typography component="span" variant="caption" sx={{ ml: 0.5 }}>{count}</Typography>
      </Typography>
      <Box sx={GRID}>{children}</Box>
    </Box>
  );
}

export default function ContinueWatchingPage() {
  const navigate = useNavigate();
  const { clearAll } = useWatchHistory();
  const { continuing, recent: allRecent, myList } = useLibrary();
  const [confirmOpen, setConfirmOpen] = useState(false);

  // Recently opened, minus titles already shown with real progress
  const withProgress = new Set(continuing.map((e) => e.tmdbId));
  const recent = allRecent.filter((t) => !withProgress.has(t.tmdb ?? t.id));
  const openTitle = (t: SavedTitle) => navigate(`/watch/${t.type}/${t.id}?${titleQuery(t)}`);
  const openDetail = (t: SavedTitle) => navigate(`/detail/${t.type}/${t.id}?${titleQuery(t)}`);

  const handleClear = () => {
    clearAll();
    clearRecent();
    setConfirmOpen(false);
  };

  if (continuing.length === 0 && recent.length === 0 && myList.length === 0) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '62vh', p: 3, textAlign: 'center', position: 'relative', overflow: 'hidden' }}>
        <StaticNoise />
        <Box sx={{ color: 'var(--accent)', filter: 'drop-shadow(0 0 18px var(--accent-glow))', mb: 2.5, lineHeight: 0 }}>
          <PixelIcon name="watching" size={64} />
        </Box>
        <Typography variant="h5" component="h1" gutterBottom>
          No watch history
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 3, maxWidth: 420, fontFamily: 'var(--font-mono)' }}>
          Start watching something and your progress will be saved here for quick resume.
        </Typography>
        <Button variant="contained" onClick={() => navigate('/')}>
          Search for something to watch
        </Button>
      </Box>
    );
  }

  return (
    <Box sx={{ maxWidth: 1600, mx: 'auto', px: { xs: 2, sm: 3 }, pt: { xs: 2.5, sm: 3.5 } }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, flexWrap: 'wrap', mb: 3 }}>
        <Typography variant="h4" component="h1" className="px-cursor" sx={{ textTransform: 'none', letterSpacing: '-0.01em' }}>
          Watching
        </Typography>
        {(continuing.length > 0 || recent.length > 0) && (
          <Button variant="outlined" color="error" size="small" startIcon={<DeleteSweepIcon />} onClick={() => setConfirmOpen(true)}>
            Clear History
          </Button>
        )}
      </Box>

      {continuing.length > 0 && (
        <Section heading="Continue watching" count={continuing.length}>
          {continuing.map((e, i) => (
            <PosterCard
              key={e.tmdbId}
              index={i}
              title={e.title}
              image={e.image || posterFor(imdbFor(e.tmdbId))}
              progress={e.percent}
              playable
              caption={e.type === 'tv' && e.episode ? `S${e.season ?? 1}:E${e.episode} · ${Math.round(e.percent)}%` : `${Math.round(e.percent)}% watched`}
              onOpen={() => navigate(continueLink(e, imdbFor(e.tmdbId)))}
            />
          ))}
        </Section>
      )}

      {recent.length > 0 && (
        <Section heading="Recently opened" count={recent.length}>
          {recent.map((t, i) => (
            <PosterCard
              key={`${t.type}:${t.id}`}
              index={i}
              title={t.title}
              image={posterFor(t.imdb)}
              playable
              caption={`${t.type === 'tv' && t.episode ? `S${t.season ?? 1}:E${t.episode} · ` : ''}${timeAgo(t.at)}`}
              onOpen={() => openTitle(t)}
            />
          ))}
        </Section>
      )}

      {myList.length > 0 && (
        <Section heading="My List" count={myList.length}>
          {myList.map((t, i) => (
            <PosterCard
              key={`${t.type}:${t.id}`}
              index={i}
              title={t.title}
              image={posterFor(t.imdb)}
              caption={t.type === 'tv' ? 'Series' : 'Movie'}
              onOpen={() => openDetail(t)}
              onRemove={() => toggleMyList(t)}
            />
          ))}
        </Section>
      )}

      <Dialog open={confirmOpen} onClose={() => setConfirmOpen(false)} aria-labelledby="clear-history-title">
        <DialogTitle id="clear-history-title">Clear watch history?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Progress and Recently opened will be deleted from this device. My List stays. This can't be undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setConfirmOpen(false)} autoFocus>Cancel</Button>
          <Button onClick={handleClear} color="error" variant="contained">Delete</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
