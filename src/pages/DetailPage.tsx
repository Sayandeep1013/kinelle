import { useEffect, useRef, useState } from 'react';
import { useLocation, useParams, useSearchParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Dialog from '@mui/material/Dialog';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import { ArrowCounterClockwise, ArrowLeft, BookmarkSimple, FilmStrip, Play, Star, X } from '../components/icons';
import BrandMark from '../components/BrandMark';
import { Bone } from '../components/PageSkeleton';
import { isInMyList, toggleMyList, type SavedTitle } from '../lib/library';
import { genreColour, getSeasons, getTitleDetails, initials, type SeasonMap, type TitleDetails } from '../lib/details';
import { getPeachifyProgress } from '../lib/storage';
import { lastEpisodeOf } from '../lib/continueWatching';
import { formatTime } from '../lib/playerBridge';
import { glassIconButton, sectionTitle } from '../lib/glass';
import { useGoBack } from '../hooks/useBackNavigation';
import { useSmoothNavigate } from '../hooks/useSmoothNavigate';
import { isAndroidTV } from '../lib/platform';

/** Where this title was left: a show's episode, a film's time. */
function resumePoint(tmdb: string, id: string, type: 'movie' | 'tv') {
  const entry = getPeachifyProgress()[tmdb];
  if (type === 'tv') {
    const s = Number(entry?.season ?? entry?.last_season_watched) || 0;
    const e = Number(entry?.episode ?? entry?.last_episode_watched) || 0;
    const fromRecent = lastEpisodeOf(id) ?? lastEpisodeOf(tmdb);
    const at = s && e ? { season: s, episode: e } : fromRecent;
    return at ? { ...at, time: 0 } : null;
  }
  const watched = entry?.progress?.watched ?? 0;
  const duration = entry?.progress?.duration ?? 0;
  return watched > 30 && (!duration || watched < duration * 0.97) ? { season: 0, episode: 0, time: watched } : null;
}

/** Secondary action: icon over a short label on phones, a glass capsule on wider screens */
function Action({ icon, label, onClick, pressed }: { icon: React.ReactNode; label: string; onClick: () => void; pressed?: boolean }) {
  return (
    <Button
      variant="outlined"
      size="large"
      className="liquid"
      aria-pressed={pressed}
      startIcon={icon}
      onClick={onClick}
      sx={{
        flex: { xs: '1 1 0', sm: '0 0 auto' },
        minWidth: 0,
        whiteSpace: 'nowrap',
        flexDirection: { xs: 'column', sm: 'row' },
        height: { xs: 64, sm: 52 },
        borderRadius: { xs: '20px', sm: 999 },
        fontSize: { xs: '0.75rem', sm: '0.98rem' },
        px: { xs: 1, sm: 2.5 },
        '& .MuiButton-startIcon': { m: { xs: '0 0 4px', sm: '0 6px 0 0' }, '& svg': { fontSize: { xs: 22, sm: 20 } } },
      }}
    >
      {label}
    </Button>
  );
}

export default function DetailPage() {
  const { type, mediaId } = useParams<{ type: 'movie' | 'tv'; mediaId: string }>();
  const [params] = useSearchParams();
  const location = useLocation();
  const go = useSmoothNavigate();
  const goBack = useGoBack();
  const mediaType = type === 'tv' ? 'tv' : 'movie';
  const imdbId = params.get('imdb') ?? '';
  const tmdbId = params.get('tmdb') ?? mediaId ?? '';
  const title = params.get('title') || 'Untitled';
  /** The poster the previous screen already showed: drawn at once, before details arrive */
  const handedPoster = (location.state as { poster?: string } | null)?.poster;

  // Keyed by title, so a result for the previous one is never shown
  const [loaded, setLoaded] = useState<{ key: string; details: TitleDetails | null } | null>(null);
  const key = `${mediaType}:${imdbId}`;
  const loading = loaded?.key !== key;
  const details = loading ? null : loaded.details;
  const [seasons, setSeasons] = useState<{ key: string; map: SeasonMap | null } | null>(null);
  const seasonMap = seasons?.key === key ? seasons.map : null;

  const [trailerOpen, setTrailerOpen] = useState(false);
  const saved: Omit<SavedTitle, 'at'> = { id: mediaId ?? '', type: mediaType, title, imdb: imdbId || undefined, tmdb: params.get('tmdb') || undefined };
  const [inList, setInList] = useState(() => isInMyList(saved));
  const [resume] = useState(() => resumePoint(tmdbId, mediaId ?? '', mediaType));
  const [pickSeason, setPickSeason] = useState<number | null>(null);
  const [moreText, setMoreText] = useState(false);
  const heroRef = useRef<HTMLDivElement>(null);
  const [backdropReady, setBackdropReady] = useState('');
  const [posterBroken, setPosterBroken] = useState('');

  useEffect(() => {
    let current = true;
    getTitleDetails(imdbId, mediaType).then((d) => current && setLoaded({ key, details: d }));
    if (mediaType === 'tv' && imdbId) getSeasons(imdbId).then((m) => current && setSeasons({ key, map: m }));
    return () => {
      current = false;
    };
  }, [imdbId, mediaType, key]);

  // The backdrop drifts slower than the page (cheap: one transform per frame)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    const on = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const y = Math.min(window.scrollY, 700);
        heroRef.current?.style.setProperty('transform', `translate3d(0, ${y * 0.35}px, 0) scale(${1 + y / 4000})`);
      });
    };
    window.addEventListener('scroll', on, { passive: true });
    return () => {
      window.removeEventListener('scroll', on);
      cancelAnimationFrame(frame);
    };
  }, []);

  const playAt = (season?: number, episode?: number, startOver = false) => {
    const p = new URLSearchParams(params);
    if (season && episode) {
      p.set('season', String(season));
      p.set('episode', String(episode));
    }
    if (startOver) p.set('startAt', '1');
    go(`/watch/${mediaType}/${mediaId}?${p.toString()}`);
  };

  const poster = details?.poster && posterBroken !== details.poster ? details.poster : handedPoster;
  const tint = genreColour(details?.genres ?? []);
  const facts = [details?.year, details?.runtime].filter(Boolean);
  const seasonNumbers = seasonMap ? [...seasonMap.keys()] : [];
  const shownSeason = pickSeason ?? (resume?.season && seasonMap?.has(resume.season) ? resume.season : seasonNumbers[0]);
  const episodes = (shownSeason && seasonMap?.get(shownSeason)) || [];
  const description = details?.description || '';
  const longText = description.length > 260;

  return (
    <Box sx={{ position: 'relative', minHeight: '85vh', mt: { xs: -9, sm: -10 } }}>
      {/* Full-bleed backdrop: the content layer the glass bars float over */}
      <Box
        aria-hidden="true"
        sx={{
          position: 'absolute', top: 0, left: 0, right: 0, height: { xs: '62vh', md: '80vh' }, overflow: 'hidden', zIndex: -1,
          // Fades into whatever is behind (the ambient light), so there is no seam
          maskImage: 'linear-gradient(180deg, #000 45%, transparent)',
          WebkitMaskImage: 'linear-gradient(180deg, #000 45%, transparent)',
        }}
      >
        <Box ref={heroRef} sx={{ position: 'absolute', inset: 0, willChange: 'transform' }}>
          {details?.backdrop ? (
            <Box
              component="img"
              src={details.backdrop}
              alt=""
              onLoad={() => setBackdropReady(details.backdrop)}
              sx={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 20%', opacity: backdropReady === details.backdrop ? 0.9 : 0, transition: 'opacity 600ms ease' }}
            />
          ) : (
            // No backdrop yet (or none at all): the poster, blurred, carries the colour
            poster && <Box component="img" src={poster} alt="" sx={{ width: '100%', height: '100%', objectFit: 'cover', filter: 'blur(40px) saturate(1.4)', opacity: 0.55, transform: 'scale(1.2)' }} />
          )}
        </Box>
        <Box sx={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(6,6,9,0.55) 0%, rgba(6,6,9,0.1) 30%, rgba(6,6,9,0.6) 75%)' }} />
        <Box sx={{ position: 'absolute', inset: 0, background: { md: 'linear-gradient(90deg, rgba(6,6,9,0.85), transparent 65%)' } }} />
      </Box>

      <Box sx={{ maxWidth: { xs: 1100, tv: 1400 }, mx: 'auto', px: { xs: 2, sm: 3 }, pt: { xs: 'calc(88px + env(safe-area-inset-top, 0px))', sm: 13 } }}>
        <IconButton aria-label="Back" onClick={goBack} className="liquid" sx={{ ...glassIconButton, width: 44, height: 44, mb: { xs: 2, md: 3 } }}>
          <ArrowLeft weight="bold" />
        </IconButton>

        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: { xs: 2.5, sm: 4.5 }, alignItems: { xs: 'center', sm: 'flex-end' }, pt: { xs: '14vh', sm: '18vh', md: '22vh' } }}>
          <Box
            sx={{
              flexShrink: 0, width: { xs: 148, sm: 210, md: 240, tv: 300 }, aspectRatio: '2 / 3', overflow: 'hidden', borderRadius: { xs: '18px', md: '22px' },
              bgcolor: 'rgba(255,255,255,0.06)', viewTransitionName: 'poster',
              boxShadow: '0 0 0 1px rgba(255,255,255,0.1), 0 30px 60px -20px rgba(0,0,0,0.9)',
            }}
          >
            {poster ? (
              <Box
                component="img"
                src={poster}
                alt={`${title} poster`}
                onError={() => details?.poster && setPosterBroken(details.poster)}
                sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
            ) : loading ? (
              <Bone h="100%" r={0} />
            ) : (
              <Box sx={{ display: 'grid', placeItems: 'center', height: '100%' }}>
                <BrandMark size={56} />
              </Box>
            )}
          </Box>

          <Box sx={{ flex: 1, minWidth: 0, width: '100%', textAlign: { xs: 'center', sm: 'left' } }}>
            <Typography variant="h2" component="h1" sx={{ overflowWrap: 'anywhere', textShadow: '0 2px 24px rgba(0,0,0,0.5)' }}>
              {title}
            </Typography>
            <Box sx={{ mt: 1, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: { xs: 'center', sm: 'flex-start' }, columnGap: 1, rowGap: 0.5, color: 'var(--text-secondary)', fontSize: '0.92rem', fontWeight: 500 }}>
              {loading && <Bone w={180} h={14} />}
              {facts.length > 0 && <span>{facts.join(' · ')}</span>}
              {details?.rating && (
                <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.4, color: 'var(--halo-white)' }}>
                  <Star weight="fill" color="#FFD60A" /> {details.rating}
                </Box>
              )}
              {details && details.genres.length > 0 && <span>{details.genres.join(' · ')}</span>}
            </Box>

            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.25, mt: 2.75, justifyContent: { xs: 'center', sm: 'flex-start' } }}>
              <Button
                variant="contained"
                size="large"
                startIcon={<Play weight="fill" />}
                onClick={() => (resume ? playAt(resume.season || undefined, resume.episode || undefined) : playAt())}
                autoFocus={isAndroidTV()}
                sx={{ flexBasis: { xs: '100%', sm: 'auto' }, minWidth: { sm: 180 }, height: 52 }}
              >
                {resume ? (mediaType === 'tv' ? `Resume S${resume.season} · E${resume.episode}` : `Resume ${formatTime(resume.time)}`) : 'Play'}
              </Button>
              {resume && mediaType === 'movie' && <Action icon={<ArrowCounterClockwise weight="bold" />} label="Restart" onClick={() => playAt(undefined, undefined, true)} />}
              <Action
                icon={<BookmarkSimple weight={inList ? 'fill' : 'regular'} />}
                label={inList ? 'In My List' : 'My List'}
                pressed={inList}
                onClick={() => setInList(toggleMyList(saved))}
              />
              {details?.trailerId && <Action icon={<FilmStrip />} label="Trailer" onClick={() => setTrailerOpen(true)} />}
            </Box>
          </Box>
        </Box>

        {/* Synopsis: content layer, plain text */}
        <Box sx={{ mt: { xs: 3, sm: 4 }, maxWidth: 760 }}>
          {loading ? (
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Bone />
              <Bone />
              <Bone w="60%" />
            </Box>
          ) : (
            <>
              <Typography
                variant="body1"
                sx={{
                  fontSize: { xs: '1rem', sm: '1.05rem' },
                  color: 'rgba(245,245,247,0.86)',
                  ...(longText && !moreText ? { display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical', overflow: 'hidden' } : {}),
                }}
              >
                {description || "Details for this title aren't available right now. You can still play it."}
              </Typography>
              {longText && (
                <ButtonBase onClick={() => setMoreText((v) => !v)} sx={{ mt: 0.5, fontWeight: 600, color: 'var(--halo-white)', borderRadius: 1 }}>
                  {moreText ? 'Less' : 'More'}
                </ButtonBase>
              )}
              {details && details.director.length > 0 && (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
                  Directed by <Box component="span" sx={{ color: 'var(--halo-white)' }}>{details.director.join(', ')}</Box>
                </Typography>
              )}
            </>
          )}
        </Box>

        {mediaType === 'tv' && !seasonMap && loading && (
          <Box sx={{ mt: 5, display: 'grid', gap: 1 }}>
            <Bone w={140} h={22} />
            <Bone h={56} r={16} />
            <Bone h={56} r={16} />
          </Box>
        )}

        {mediaType === 'tv' && seasonMap && seasonNumbers.length > 0 && (
          <Box component="section" aria-label="Episodes" sx={{ mt: { xs: 4, sm: 5 } }}>
            <Typography variant="h6" component="h2" sx={sectionTitle}>
              Episodes
            </Typography>
            <Box role="tablist" aria-label="Seasons" className="rail" sx={{ gridAutoColumns: 'max-content', gap: 1, mb: 1.5 }}>
              {seasonNumbers.map((n) => {
                const on = n === shownSeason;
                return (
                  <ButtonBase
                    key={n}
                    role="tab"
                    aria-selected={on}
                    onClick={() => setPickSeason(n)}
                    sx={{
                      height: 38, px: 1.75, borderRadius: 999, fontWeight: 600, fontSize: '0.9rem',
                      color: on ? '#0b0b0f' : 'var(--halo-white)', bgcolor: on ? '#fff' : 'rgba(255,255,255,0.08)',
                      transition: 'background-color 200ms ease, color 200ms ease, transform 160ms var(--ease-out)',
                      '&:hover': { bgcolor: on ? '#fff' : 'rgba(255,255,255,0.14)' },
                      '&:active': { transform: 'scale(0.95)' },
                      '&.Mui-focusVisible': { outline: '2px solid var(--accent)', outlineOffset: '2px' },
                    }}
                  >
                    Season {n}
                  </ButtonBase>
                );
              })}
            </Box>
            <Box component="ol" key={shownSeason} className="page-enter" sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 0.75 }}>
              {episodes.map((e) => {
                const here = resume?.season === shownSeason && resume?.episode === e.episode;
                return (
                  <li key={e.episode}>
                    <ButtonBase
                      onClick={() => playAt(shownSeason, e.episode)}
                      aria-label={`Play season ${shownSeason} episode ${e.episode}${e.name ? `: ${e.name}` : ''}`}
                      sx={{
                        width: '100%', justifyContent: 'flex-start', gap: 1.5, px: 1.75, py: 1.5, textAlign: 'left', borderRadius: '16px',
                        bgcolor: here ? 'rgba(var(--accent-rgb), 0.14)' : 'rgba(255,255,255,0.04)',
                        boxShadow: here ? 'inset 0 0 0 1px rgba(var(--accent-rgb), 0.4)' : 'inset 0 0 0 1px rgba(255,255,255,0.05)',
                        transition: 'background-color 160ms ease, transform 160ms var(--ease-out)',
                        '&:hover, &.Mui-focusVisible': { bgcolor: 'rgba(255,255,255,0.09)' },
                        '&:active': { transform: 'scale(0.985)' },
                        '&.Mui-focusVisible': { outline: '2px solid var(--accent)', outlineOffset: '2px' },
                        '& .ep-play': { opacity: { xs: 1, md: here ? 1 : 0.5 } },
                        '&:hover .ep-play': { opacity: 1, color: 'var(--accent)' },
                      }}
                    >
                      <Box component="span" sx={{ fontWeight: 600, color: 'var(--text-secondary)', minWidth: 26, fontFeatureSettings: '"tnum"' }}>
                        {e.episode}
                      </Box>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography component="span" variant="body2" sx={{ display: 'block', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {e.name || `Episode ${e.episode}`}
                        </Typography>
                        {here && (
                          <Typography component="span" variant="caption" sx={{ color: 'var(--accent)', fontWeight: 600 }}>
                            Last watched
                          </Typography>
                        )}
                      </Box>
                      <Box className="ep-play" sx={{ display: 'grid', placeItems: 'center', width: 32, height: 32, borderRadius: '50%', bgcolor: 'rgba(255,255,255,0.08)', fontSize: 14, transition: 'opacity 160ms ease, color 160ms ease' }}>
                        <Play weight="fill" />
                      </Box>
                    </ButtonBase>
                  </li>
                );
              })}
            </Box>
          </Box>
        )}

        {details && details.cast.length > 0 && (
          <Box component="section" aria-label="Cast" sx={{ mt: { xs: 4, sm: 5 } }}>
            <Typography variant="h6" component="h2" sx={sectionTitle}>
              Cast
            </Typography>
            <Box component="ul" className="rail" sx={{ gridAutoColumns: '92px', listStyle: 'none' }}>
              {details.cast.map((name) => (
                <Box component="li" key={name} sx={{ textAlign: 'center' }}>
                  <Box
                    aria-hidden="true"
                    sx={{
                      width: 72, height: 72, mx: 'auto', display: 'grid', placeItems: 'center', borderRadius: '50%',
                      fontWeight: 600, fontSize: '1.3rem', letterSpacing: '-0.02em', color: '#fff',
                      background: `linear-gradient(150deg, rgba(255,255,255,0.22), rgba(255,255,255,0.02)), ${tint}`,
                      boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.3), inset 0 0 0 1px rgba(255,255,255,0.1)',
                    }}
                  >
                    {initials(name)}
                  </Box>
                  <Typography variant="body2" sx={{ mt: 1, lineHeight: 1.25, fontSize: '0.82rem' }}>{name}</Typography>
                </Box>
              ))}
            </Box>
          </Box>
        )}
      </Box>

      <Dialog
        open={trailerOpen}
        onClose={() => setTrailerOpen(false)}
        fullWidth
        maxWidth="md"
        aria-label={`${title} trailer`}
        slotProps={{ paper: { sx: { p: 0, overflow: 'hidden', bgcolor: '#000', background: '#000' } } }}
      >
        <IconButton aria-label="Close trailer" onClick={() => setTrailerOpen(false)} className="liquid" sx={{ ...glassIconButton, position: 'absolute', top: 10, right: 10, zIndex: 1, width: 40, height: 40 }}>
          <X weight="bold" />
        </IconButton>
        {trailerOpen && details?.trailerId && (
          <Box
            component="iframe"
            src={`https://www.youtube-nocookie.com/embed/${details.trailerId}?autoplay=1&rel=0`}
            title={`${title} trailer`}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            sx={{ width: '100%', aspectRatio: '16/9', border: 0, bgcolor: '#000', display: 'block' }}
          />
        )}
      </Dialog>
    </Box>
  );
}
