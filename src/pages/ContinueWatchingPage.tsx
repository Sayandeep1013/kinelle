import { useState, type ReactNode } from 'react';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import PosterCard from '../components/PosterCard';
import EmptyState from '../components/EmptyState';
import { MonitorPlay, Trash } from '../components/icons';
import { useSmoothNavigate } from '../hooks/useSmoothNavigate';
import { POSTER_GRID, sectionTitle } from '../lib/glass';
import { useWatchHistory } from '../hooks/useWatchHistory';
import { useLibrary } from '../hooks/useLibrary';
import { continueLink, imdbFor } from '../lib/continueWatching';
import { clearRecent, posterFor, timeAgo, titleQuery, toggleMyList, type SavedTitle } from '../lib/library';

function Section({ heading, count, children }: { heading: string; count: number; children: ReactNode }) {
  return (
    <Box component="section" aria-label={heading} sx={{ mb: { xs: 4, sm: 5 } }}>
      <Typography variant="h6" component="h2" sx={{ ...sectionTitle, display: 'flex', alignItems: 'baseline', gap: 1 }}>
        {heading}
        <Typography component="span" sx={{ color: 'var(--text-secondary)', fontWeight: 500, fontSize: '0.95rem' }}>{count}</Typography>
      </Typography>
      <Box sx={POSTER_GRID}>{children}</Box>
    </Box>
  );
}

export default function ContinueWatchingPage() {
  const navigate = useSmoothNavigate();
  const { clearAll } = useWatchHistory();
  const { continuing, recent: allRecent, myList } = useLibrary();
  const [confirmOpen, setConfirmOpen] = useState(false);

  // Recently opened, minus titles already shown with real progress
  const withProgress = new Set(continuing.map((e) => e.tmdbId));
  const recent = allRecent.filter((t) => !withProgress.has(t.tmdb ?? t.id));
  const openTitle = (t: SavedTitle) => navigate(`/watch/${t.type}/${t.id}?${titleQuery(t)}`);
  const openDetail = (t: SavedTitle) => navigate(`/detail/${t.type}/${t.id}?${titleQuery(t)}`, { state: { poster: posterFor(t.imdb) } });

  const handleClear = () => {
    clearAll();
    clearRecent();
    setConfirmOpen(false);
  };

  if (continuing.length === 0 && recent.length === 0 && myList.length === 0) {
    return (
      <EmptyState
        icon={<MonitorPlay weight="duotone" />}
        title="Nothing here yet"
        body="Start watching something and it shows up here, ready to resume. Titles you save to My List live here too."
        actions={
          <Button variant="contained" onClick={() => navigate('/')}>
            Find something to watch
          </Button>
        }
      />
    );
  }

  return (
    <Box sx={{ maxWidth: 1600, mx: 'auto', px: { xs: 2, sm: 3 }, pt: { xs: 1.5, sm: 3 } }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, flexWrap: 'wrap', mb: 3 }}>
        <Typography variant="h2" component="h1">
          Watching
        </Typography>
        {(continuing.length > 0 || recent.length > 0) && (
          <Button variant="outlined" color="error" size="small" startIcon={<Trash />} onClick={() => setConfirmOpen(true)}>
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
              caption={e.type === 'tv' && e.episode ? `S${e.season ?? 1} · E${e.episode} · ${Math.round(e.percent)}%` : `${Math.round(e.percent)}% watched`}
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
              caption={`${t.type === 'tv' && t.episode ? `S${t.season ?? 1} · E${t.episode} · ` : ''}${timeAgo(t.at)}`}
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
              morph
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
        <DialogActions>
          <Button variant="outlined" onClick={() => setConfirmOpen(false)} autoFocus>Cancel</Button>
          <Button onClick={handleClear} color="error" variant="contained">Delete</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
