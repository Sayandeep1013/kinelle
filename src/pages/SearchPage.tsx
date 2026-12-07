import { useEffect, useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import LinearProgress from '@mui/material/LinearProgress';
import PosterCard, { PosterTag } from '../components/PosterCard';
import { PosterBone } from '../components/PageSkeleton';
import { POSTER_GRID } from '../lib/glass';
import EmptyState from '../components/EmptyState';
import BrandMark from '../components/BrandMark';
import { Rail, RailItem } from '../components/TitleRow';
import { ArrowClockwise, ClockCounterClockwise, MagnifyingGlass, WifiSlash } from '../components/icons';
import { useIMDbSearch, peekSearch } from '../hooks/useIMDbSearch';
import { useJustWatch } from '../hooks/useJustWatch';
import { useLibrary } from '../hooks/useLibrary';
import { useSmoothNavigate } from '../hooks/useSmoothNavigate';
import { getTmdbIdFromCinemeta } from '../lib/cinemeta';
import { continueLink, imdbFor } from '../lib/continueWatching';
import { posterFor, titleQuery, type SavedTitle } from '../lib/library';
import { loadRecentSearches, rememberSearch } from '../lib/recentSearches';
import type { SearchResult, JustWatchTitle } from '../types/api';

/** Streaming info already fetched, kept across visits so Back shows badges at once */
const infoCache = new Map<string, JustWatchTitle>();

/** MOVIE / SHOW for a card: from the search source, else from its JustWatch match */
function kindOf(result: SearchResult, info?: JustWatchTitle): 'MOVIE' | 'SHOW' | null {
  if (result.mediaType) return result.mediaType === 'tv' ? 'SHOW' : 'MOVIE';
  return info?.type ?? null;
}

function Rating({ info }: { info?: JustWatchTitle }) {
  if (!info?.tomatoMeter) return null;
  return (
    <Box component="span" title="Rotten Tomatoes" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.4, fontWeight: 600, color: 'var(--halo-white)' }}>
      <Box component="span" aria-hidden sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: info.tomatoCertifiedFresh ? '#FF453A' : info.tomatoMeter >= 60 ? '#FF9F0A' : '#8E8E93' }} />
      {info.tomatoMeter}%
    </Box>
  );
}

function greeting(): string {
  const h = new Date().getHours();
  if (h < 5) return 'Up late';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

/** Capsule chips that run a search */
function QueryChips({ items, onPick }: { items: string[]; onPick: (q: string) => void }) {
  if (!items.length) return null;
  return (
    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
      {items.map((q) => (
        <ButtonBase
          key={q}
          onClick={() => onPick(q)}
          sx={{
            gap: 0.75, height: 36, px: 1.5, borderRadius: 999, fontSize: '0.88rem', fontWeight: 500, color: 'var(--halo-white)',
            bgcolor: 'rgba(255,255,255,0.08)',
            transition: 'background-color 160ms ease, transform 160ms var(--ease-out)',
            '&:hover': { bgcolor: 'rgba(255,255,255,0.12)' },
            '&:active': { transform: 'scale(0.95)' },
            '& svg': { color: 'var(--text-secondary)', fontSize: 15 },
            '&.Mui-focusVisible': { outline: '2px solid var(--accent)', outlineOffset: 2 },
          }}
        >
          <ClockCounterClockwise />
          {q}
        </ButtonBase>
      ))}
    </Box>
  );
}

export default function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const go = useSmoothNavigate();
  const { setQuery, results, resultsFor, loading, error, search } = useIMDbSearch();
  const { fetchStreamingInfo } = useJustWatch();
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [streamingInfo, setStreamingInfo] = useState<Map<string, JustWatchTitle>>(() => new Map(infoCache));
  const { continuing, recent, myList } = useLibrary();
  const [recentQueries] = useState(loadRecentSearches);

  const urlQuery = searchParams.get('q') || '';

  useEffect(() => {
    setQuery(urlQuery);
  }, [urlQuery, setQuery]);

  // What to draw: this query's results, else ones remembered for it, else
  // the previous query's results (dimmed) while the new ones arrive
  const fresh = resultsFor === urlQuery;
  const shown = fresh ? results : peekSearch(urlQuery) ?? results;
  const pending = !fresh && !peekSearch(urlQuery);
  const settled = fresh && !loading;

  useEffect(() => {
    if (settled && results.length) rememberSearch(urlQuery);
  }, [settled, results.length, urlQuery]);

  useEffect(() => {
    shown.forEach(async (result) => {
      if (infoCache.has(result.imdbId)) return;
      try {
        const info = await fetchStreamingInfo(result.title, result.imdbId, { year: result.year, mediaType: result.mediaType });
        if (info) {
          infoCache.set(result.imdbId, info);
          setStreamingInfo((prev) => new Map(prev).set(result.imdbId, info));
        }
      } catch {
        // fetchStreamingInfo handles its own errors internally, this catches any unexpected failure
      }
    });
  }, [shown, fetchStreamingInfo]);

  const handleCardClick = async (result: SearchResult) => {
    setResolvingId(result.imdbId);
    try {
      const info = streamingInfo.get(result.imdbId);
      // The kind the search source gave, else JustWatch's (only ever the same title)
      const isTv = result.mediaType ? result.mediaType === 'tv' : info?.type === 'SHOW';
      // Pass both IDs so the player can pick the right one for the active server;
      // the result's own IMDb id comes first
      const imdbId = result.imdbId || info?.imdbId || '';
      // Most players need a TMDB id; look it up if JustWatch didn't provide one.
      const tmdbId = info?.tmdbId || (await getTmdbIdFromCinemeta(imdbId, isTv ? 'tv' : 'movie'));
      const params = new URLSearchParams();
      params.set('title', result.title);
      if (imdbId) params.set('imdb', imdbId);
      if (tmdbId) params.set('tmdb', tmdbId);
      // The detail screen first; its Play button opens the player with the same ids.
      // The poster we already have goes along, so the detail page shows it at once.
      go(`/detail/${isTv ? 'tv' : 'movie'}/${tmdbId || imdbId}?${params.toString()}`, { state: { poster: result.poster } });
    } finally {
      setResolvingId(null);
    }
  };

  const sortedResults = useMemo(() => [...shown].sort((a, b) => (b.rank || 0) - (a.rank || 0)), [shown]);
  const openDetail = (t: SavedTitle) => go(`/detail/${t.type}/${t.id}?${titleQuery(t)}`, { state: { poster: posterFor(t.imdb) } });
  const runQuery = (q: string) => setSearchParams({ q });

  if (!urlQuery) {
    const hasLibrary = continuing.length > 0 || recent.length > 0 || myList.length > 0;
    return (
      <Box sx={{ position: 'relative', zIndex: 1, maxWidth: 1600, mx: 'auto', px: { xs: 2, sm: 3 } }}>
        {hasLibrary ? (
          <Box sx={{ pt: { xs: 2, sm: 4 }, pb: { xs: 2.5, sm: 3.5 } }}>
            <Typography sx={{ color: 'var(--text-secondary)', fontWeight: 600, fontSize: { xs: '0.95rem', sm: '1.05rem' } }}>{greeting()}</Typography>
            <Typography variant="h2" component="h1" sx={{ mt: 0.25, mb: 2 }}>
              What do you want to watch?
            </Typography>
            <QueryChips items={recentQueries.slice(0, 6)} onPick={runQuery} />
          </Box>
        ) : (
          <Box
            sx={{
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', minHeight: '62vh', py: 4,
              '@media (max-height: 500px)': { minHeight: 'auto', py: 2.5, '& .hero-mark': { display: 'none' } },
            }}
          >
            <Box className="hero-mark" sx={{ position: 'relative', mb: 3, '&::before': { content: '""', position: 'absolute', inset: -40, borderRadius: '50%', background: 'radial-gradient(circle, rgba(var(--accent-rgb),0.35), transparent 65%)', zIndex: -1 } }}>
              <BrandMark size={76} />
            </Box>
            <Typography variant="h2" component="h1" sx={{ maxWidth: 720, mb: 1.25 }}>
              What do you want to watch?
            </Typography>
            <Typography color="text.secondary" sx={{ maxWidth: 460, fontSize: { xs: '1rem', sm: '1.08rem' }, mb: 3 }}>
              Search any movie or show above and start watching. Your progress and saved titles will appear here.
            </Typography>
            <QueryChips items={recentQueries.slice(0, 6)} onPick={runQuery} />
          </Box>
        )}

        {continuing.length > 0 && (
          <Rail heading="Continue Watching">
            {continuing.slice(0, 20).map((e, i) => (
              <RailItem key={e.tmdbId}>
                <PosterCard
                  index={i}
                  title={e.title}
                  image={e.image || posterFor(imdbFor(e.tmdbId))}
                  progress={e.percent}
                  playable
                  caption={e.type === 'tv' && e.episode ? `S${e.season ?? 1} · E${e.episode}` : `${Math.round(e.percent)}% watched`}
                  onOpen={() => go(continueLink(e, imdbFor(e.tmdbId)))}
                />
              </RailItem>
            ))}
          </Rail>
        )}
        {recent.length > 0 && (
          <Rail heading="Recently Opened">
            {recent.map((t, i) => (
              <RailItem key={`${t.type}:${t.id}`}>
                <PosterCard
                  index={i}
                  morph
                  title={t.title}
                  image={posterFor(t.imdb)}
                  caption={t.type === 'tv' && t.episode ? `S${t.season ?? 1} · E${t.episode}` : t.type === 'tv' ? 'Series' : 'Movie'}
                  onOpen={() => openDetail(t)}
                />
              </RailItem>
            ))}
          </Rail>
        )}
        {myList.length > 0 && (
          <Rail heading="My List">
            {myList.map((t, i) => (
              <RailItem key={`${t.type}:${t.id}`}>
                <PosterCard index={i} morph title={t.title} image={posterFor(t.imdb)} caption={t.type === 'tv' ? 'Series' : 'Movie'} onOpen={() => openDetail(t)} />
              </RailItem>
            ))}
          </Rail>
        )}
      </Box>
    );
  }

  const failed = settled && !!error;
  const empty = settled && !error && sortedResults.length === 0;

  return (
    <Box sx={{ position: 'relative', zIndex: 1, maxWidth: 1600, mx: 'auto', px: { xs: 2, sm: 3 }, pt: { xs: 1.5, sm: 3 } }}>
      {/* A thin bar while a new query runs over the old results */}
      <Box sx={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 1200, opacity: !fresh && sortedResults.length > 0 ? 1 : 0, transition: 'opacity 200ms ease' }}>
        <LinearProgress aria-hidden sx={{ height: 2, borderRadius: 0, bgcolor: 'transparent' }} />
      </Box>

      {!failed && !empty && (
        <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1.25, flexWrap: 'wrap', mb: 2.5 }}>
          <Typography variant="h4" component="h1" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
            {urlQuery}
          </Typography>
          <Typography variant="body2" color="text.secondary" aria-live="polite">
            {pending ? 'Searching…' : `${sortedResults.length} ${sortedResults.length === 1 ? 'title' : 'titles'}`}
          </Typography>
        </Box>
      )}

      {failed && (
        <EmptyState
          icon={<WifiSlash weight="duotone" />}
          title="Couldn't reach the catalog"
          body="Check your connection. The search service may also be busy for a moment."
          actions={
            <Button variant="contained" startIcon={<ArrowClockwise weight="bold" />} onClick={() => search(urlQuery)}>
              Try again
            </Button>
          }
        />
      )}

      {empty && (
        <EmptyState
          testId="no-results"
          icon={<MagnifyingGlass weight="duotone" />}
          title={<>No matches for “{urlQuery}”</>}
          body="Check the spelling, or try fewer words, such as just the title."
          actions={<QueryChips items={recentQueries.filter((q) => q.toLowerCase() !== urlQuery.toLowerCase()).slice(0, 5)} onPick={runQuery} />}
        />
      )}

      {!failed && !empty && (
        <Box sx={{ ...POSTER_GRID, opacity: !fresh && sortedResults.length > 0 ? 0.55 : 1, transition: 'opacity 200ms ease' }}>
          {sortedResults.map((result, index) => {
            const info = streamingInfo.get(result.imdbId);
            return (
              <PosterCard
                key={result.imdbId}
                index={index}
                morph
                title={result.title}
                image={result.poster}
                busy={resolvingId === result.imdbId}
                tag={kindOf(result, info) ? <PosterTag>{kindOf(result, info) === 'SHOW' ? 'Series' : 'Movie'}</PosterTag> : undefined}
                caption={
                  <>
                    {result.year && <span>{result.year}</span>}
                    {result.year && info?.tomatoMeter ? <span aria-hidden>·</span> : null}
                    <Rating info={info} />
                  </>
                }
                onOpen={() => handleCardClick(result)}
              />
            );
          })}
          {pending && sortedResults.length === 0 && Array.from({ length: 12 }, (_, i) => <PosterBone key={`bone-${i}`} />)}
        </Box>
      )}
    </Box>
  );
}
