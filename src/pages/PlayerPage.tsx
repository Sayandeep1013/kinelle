import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import Tooltip from '@mui/material/Tooltip';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import { ArrowLeft, CornersIn, CornersOut, Queue, SkipBack, SkipForward, SlidersHorizontal, X } from '../components/icons';
import EpisodeDial from '../components/EpisodeDial';
import EpisodeList from '../components/EpisodeList';
import { getSeasons, type SeasonMap } from '../lib/details';
import ServerToggle from '../components/player/ServerToggle';
import ScanBanner from '../components/player/ScanBanner';
import ControlDock from '../components/player/ControlDock';
import PlayerSettings from '../components/player/PlayerSettings';
import { isAndroidTV } from '../lib/platform';
import { useGoBack } from '../hooks/useBackNavigation';
import { addRecent, posterFor } from '../lib/library';
import { openModal } from '../lib/backNav';
import { useRedirectGuard } from '../hooks/useRedirectGuard';
import { Capacitor } from '@capacitor/core';
import { getResumeTimestamp, getServerPreference, pickResumeTime, saveBridgeProgress, setServerPreference } from '../lib/storage';
import { shouldReturnToPlayer } from '../lib/tvFocus';
import { EMBED_SERVERS, PROGRESS_ORIGINS } from '../lib/peachify';
import { embedUrl } from '../lib/embedUrl';
import { handleProgressMessage, parseProgressMessage } from '../lib/progress';
import { usePlayerBridge } from '../hooks/usePlayerBridge';
import { useServerScout } from '../hooks/useServerScout';
import { getAutoScan, scanStart } from '../lib/serverScout';
import { isTitleVideo } from '../lib/playerBridge';
import { DEFAULT_PICTURE, qualityLabel, loadPrefs, savePrefs, stepSpeed, type PanelTab, type Picture, type PlayerPrefs, type SleepTimer } from '../lib/playerPrefs';
import { glassClear, glassIconButton } from '../lib/glass';
import { useLatest } from '../hooks/useLatest';
import { canFullscreen, onFullscreenRequest, setKeepAwake, setPlayerFullscreen, watchDesktopFullscreen } from '../lib/fullscreen';
import { isDesktopApp } from '../lib/platform';

/** Controls hide after this long without activity, while the video plays */
const HIDE_AFTER_MS = 4500;
/** Save progress seen through the bridge this often */
const SAVE_EVERY_MS = 10000;

const barBtn = { ...glassIconButton, background: 'var(--glass-sheen), var(--glass-clear)', width: 44, height: 44 };

/** After this long with the frame still loading, offer another server */
const SLOW_LOAD_MS = 12000;

export default function PlayerPage() {
  const { type, mediaId } = useParams<{ type: 'movie' | 'tv'; mediaId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const title = searchParams.get('title') || 'Now Playing';
  const imdbId = searchParams.get('imdb') || undefined;
  const tmdbId = searchParams.get('tmdb') || mediaId;
  const initialSeason = Math.max(1, parseInt(searchParams.get('season') || '1', 10) || 1);
  const initialEpisode = Math.max(1, parseInt(searchParams.get('episode') || '1', 10) || 1);
  // Read once: the link's startAt only ever applies to the episode it opened
  const [linkStartAt] = useState(() => searchParams.get('startAt'));

  const [season, setSeason] = useState(initialSeason);
  const [episode, setEpisode] = useState(initialEpisode);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [seasons, setSeasons] = useState<SeasonMap | null>(null);
  // Fixed per episode, so progress saved while watching never reloads the player
  const [resume, setResume] = useState<{ key: string; at: number } | null>(null);
  const resumeKey = `${tmdbId}:${season}:${episode}`;
  let resumeAt = resume?.key === resumeKey ? resume.at : null;
  if (resumeAt === null) {
    resumeAt = pickResumeTime(
      linkStartAt,
      { season: initialSeason, episode: initialEpisode },
      { season, episode },
      () => getResumeTimestamp(tmdbId ?? '', type === 'tv' ? season : undefined, type === 'tv' ? episode : undefined),
    );
    setResume({ key: resumeKey, at: resumeAt });
  }

  const titleKey = `${type}:${tmdbId ?? mediaId}`;
  const loadKey = `${titleKey}:${season}:${episode}`;
  const [autoScan] = useState(getAutoScan);
  const [serverIndex, setServerIndex] = useState(() => (autoScan ? scanStart(titleKey, getServerPreference()) : getServerPreference()));
  const [prefs, setPrefsState] = useState<PlayerPrefs>(loadPrefs);
  const [subDelay, setSubDelay] = useState(0);
  const [picture, setPicture] = useState<Picture>(DEFAULT_PICTURE);
  const [sleep, setSleep] = useState<SleepTimer>({ kind: 'off' });
  const [panel, setPanel] = useState<{ tab: PanelTab; anchor: HTMLElement } | null>(null);
  const [osd, setOsd] = useState<{ text: string; n: number } | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);

  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const [reloadSeq, setReloadSeq] = useState(0);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const backBtnRef = useRef<HTMLButtonElement>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tv = isAndroidTV();
  const goBack = useGoBack();

  // Real seasons and episode names, when the catalog knows the show
  useEffect(() => {
    if (type !== 'tv' || !imdbId) return;
    let current = true;
    getSeasons(imdbId).then((s) => current && setSeasons(s));
    return () => {
      current = false;
    };
  }, [type, imdbId]);
  const seasonNumbers = useMemo(() => (seasons ? [...seasons.keys()] : Array.from({ length: 20 }, (_, i) => i + 1)), [seasons]);
  const episodes = seasons?.get(season) ?? null;
  const lastEpisode = episodes ? episodes[episodes.length - 1].episode : Infinity;
  const episodeName = episodes?.find((e) => e.episode === episode)?.name;

  const src = useMemo(
    () => embedUrl({ serverIndex, mediaId: mediaId ?? '', tmdbId, imdbId, mediaType: type === 'tv' ? 'tv' : 'movie', season, episode, startAt: resumeAt ?? 0 }),
    [serverIndex, mediaId, tmdbId, imdbId, type, season, episode, resumeAt],
  );

  const flash = useCallback((text: string) => setOsd((o) => ({ text, n: (o?.n ?? 0) + 1 })), []);
  useEffect(() => {
    if (!osd) return;
    const id = setTimeout(() => setOsd(null), 1300);
    return () => clearTimeout(id);
  }, [osd]);

  const setPrefs = useCallback((p: PlayerPrefs) => {
    setPrefsState(p);
    savePrefs(p);
  }, []);

  // ---------- episodes ----------

  const handleSeasonChange = (newSeason: number) => {
    setSeason(newSeason);
    setEpisode(1);
  };
  const hasPrev = type === 'tv' && (episode > 1);
  const hasNext = type === 'tv' && (episode < lastEpisode || (!!seasons && seasonNumbers.includes(season + 1)));
  const handlePrevEpisode = useCallback(() => {
    if (episode > 1) setEpisode((prev) => prev - 1);
  }, [episode]);
  const handleNextEpisode = useCallback(() => {
    if (episode < lastEpisode) {
      setEpisode((prev) => prev + 1);
    } else if (seasons && seasonNumbers.includes(season + 1)) {
      // Past the season finale: on to the next season
      setSeason(season + 1);
      setEpisode(1);
    }
  }, [episode, lastEpisode, seasons, seasonNumbers, season]);

  // ---------- fullscreen ----------

  // The browser's own full screen ends with Esc too; keep the button in step
  useEffect(() => {
    if (Capacitor.isNativePlatform() || isDesktopApp()) return;
    const on = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);
  const fullscreenRef = useLatest(fullscreen);
  const phone = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches && !tv;
  const toggleFullscreen = useCallback(async () => {
    const want = !fullscreenRef.current;
    // Phones turn sideways for the film; turning back is the viewer's call
    const now = await setPlayerFullscreen(root, want, phone);
    setFullscreen(now);
    if (want && !now) flash("Full screen isn't available here");
  }, [flash, root, phone, fullscreenRef]);

  // Android app: turning the phone sideways goes full screen by itself, and
  // back upright leaves it (unless the button locked it to landscape); a
  // player's own full-screen button does the same as ours
  useEffect(() => {
    if (!Capacitor.isNativePlatform() || tv) return;
    const landscape = window.matchMedia('(orientation: landscape)');
    let byRotation = false;
    const onTurn = async () => {
      if (landscape.matches && !fullscreenRef.current) {
        byRotation = true;
        setFullscreen(await setPlayerFullscreen(root, true, false));
      } else if (!landscape.matches && byRotation) {
        byRotation = false;
        setFullscreen(await setPlayerFullscreen(root, false, false));
      }
    };
    landscape.addEventListener('change', onTurn);
    const stop = onFullscreenRequest(() => {
      if (!fullscreenRef.current) toggleFullscreen();
    });
    return () => {
      landscape.removeEventListener('change', onTurn);
      stop();
    };
  }, [tv, root, toggleFullscreen, fullscreenRef]);

  // Desktop app: the button follows the window, however full screen ended
  useEffect(() => watchDesktopFullscreen(setFullscreen), []);

  // Leaving the player always gives the window back
  useEffect(() => () => {
    if (Capacitor.isNativePlatform() || isDesktopApp()) setPlayerFullscreen(null, false, false);
    setKeepAwake(false);
  }, []);

  // ---------- controls auto-hide ----------

  const showControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setControlsVisible(false), HIDE_AFTER_MS);
  }, []);
  useEffect(() => () => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
  }, []);

  // ---------- the bridge ----------

  const sleepRef = useLatest(sleep);
  const onEndedRef = useRef<() => void>(() => {});
  const onKeyRef = useRef<(key: string, shift: boolean) => void>(() => {});
  // Subtitles drawn in the player rise above the controls while they show
  const [subLift, setSubLift] = useState(0);
  // One page load of the player: a quality switch reloads the same address
  const frameKey = `${src}#${reloadSeq}`;
  const bridge = usePlayerBridge(
    iframeRef,
    frameKey,
    {
      onEnded: () => onEndedRef.current(),
      onKey: (k, shift) => onKeyRef.current(k, shift),
      onActivity: () => showControls(),
    },
    // TV remotes drive the player itself, so its own controls stay there
    { keys: !tv, hideNative: !tv && !prefs.nativeControls, quality: prefs.quality, subLift: subLift },
  );
  const { video, send } = bridge;
  const titleVideo = isTitleVideo(video) ? video : null;

  // A veil over the black frame until the server's page arrives, so the
  // wait reads as loading, not as a broken screen; slow ones offer a way out
  const [loadedFrame, setLoadedFrame] = useState('');
  const [slowFrame, setSlowFrame] = useState('');
  const frameLoading = loadedFrame !== frameKey && !titleVideo && import.meta.env.MODE !== 'demo';
  useEffect(() => {
    if (!frameLoading) return;
    const t = setTimeout(() => setSlowFrame(frameKey), SLOW_LOAD_MS);
    return () => clearTimeout(t);
  }, [frameLoading, frameKey]);

  // The screen stays on while the film plays
  const playing = !!titleVideo && !titleVideo.paused;
  useEffect(() => {
    setKeepAwake(playing);
  }, [playing]);

  // Play starting (or resuming) counts as activity, so the controls fade
  // after a while even if the viewer never touches anything
  useEffect(() => {
    if (!playing) return;
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setControlsVisible(false), HIDE_AFTER_MS);
  }, [playing]);

  const scout = useServerScout({
    serverIndex,
    setServerIndex,
    loadKey,
    titleKey,
    bridge,
    autoScan,
    startAt: resumeAt ?? 0,
  });

  // Overlay controls where the bridge gives us a real dock (and on TV); in a
  // browser the bar sits above the player so it never covers the player's own
  const overlay = bridge.available || tv;
  // A mouse resting on the bars keeps them up, as does any open menu
  const [overBars, setOverBars] = useState(false);
  const keepVisible = !overlay || !titleVideo || titleVideo.paused || !!panel || drawerOpen || overBars || scout.mode === 'scanning' || scout.mode === 'asking';
  const barsShown = keepVisible || controlsVisible;
  const wantLift = overlay && barsShown && !tv ? 140 : 0;
  if (wantLift !== subLift) setSubLift(wantLift);

  // Settings the viewer chose go to each new video once it shows up
  // What the viewer picked this session: a quality switch reloads the player,
  // and speed (kept across episodes) and subtitles (same episode) come back
  const session = useRef<{ rate: number | null; sub: { key: string; cmd: string; arg: unknown } | null }>({ rate: null, sub: null });
  const sendCmd = useCallback((cmd: string, arg?: unknown) => {
    if (cmd === 'rate') session.current.rate = Number(arg);
    if (cmd === 'track' || cmd === 'addTrack') session.current.sub = { key: loadKey, cmd, arg };
    send(cmd, arg);
  }, [send, loadKey]);

  const appliedFor = useRef('');
  useEffect(() => {
    if (!titleVideo || appliedFor.current === frameKey) return;
    appliedFor.current = frameKey;
    const rate = session.current.rate ?? prefs.speed;
    if (rate !== 1) send('rate', rate);
    const sub = session.current.sub;
    if (sub && sub.key === loadKey) send(sub.cmd, sub.arg);
    send('subStyle', prefs.subtitle);
    if (subDelay) send('subDelay', subDelay);
    if (picture !== DEFAULT_PICTURE) send('picture', picture);
    if ((resumeAt ?? 0) > 5 && titleVideo.time < 5) send('seek', resumeAt);
  }, [titleVideo, frameKey, prefs, subDelay, picture, resumeAt, send, loadKey]);

  // Some players load paused (Videasy's TV episodes on Windows): once the
  // scan has settled on a server, nudge play a couple of times
  const nudged = useRef({ key: '', tries: 0 });
  const stillAtStart = !!titleVideo && titleVideo.paused && titleVideo.time < 1;
  useEffect(() => {
    if (!stillAtStart || scout.mode !== 'found') return;
    if (nudged.current.key !== frameKey) nudged.current = { key: frameKey, tries: 0 };
    if (nudged.current.tries >= 2) return;
    const id = setTimeout(() => {
      nudged.current.tries += 1;
      send('play');
    }, 2500);
    return () => clearTimeout(id);
  }, [stillAtStart, scout.mode, frameKey, send]);

  // Progress for Continue Watching, from any server
  const lastSave = useRef(0);
  useEffect(() => {
    if (!titleVideo || titleVideo.paused || !tmdbId || !type) return;
    // Not before the resume seek has landed (servers that ignore startAt, a
    // scan's probe from 0): that would replace the saved point with ~0 s
    if (titleVideo.time < 5 || ((resumeAt ?? 0) > 5 && titleVideo.time < (resumeAt ?? 0) - 5)) return;
    if (Date.now() - lastSave.current < SAVE_EVERY_MS) return;
    lastSave.current = Date.now();
    saveBridgeProgress({
      tmdbId, type, title, poster: posterFor(imdbId) || undefined,
      season: type === 'tv' ? season : undefined, episode: type === 'tv' ? episode : undefined,
      watched: titleVideo.time, duration: titleVideo.duration,
    });
  }, [titleVideo, tmdbId, type, title, imdbId, season, episode, resumeAt]);

  // ---------- sleep timer ----------

  const stopForSleep = useCallback(() => {
    setSleep({ kind: 'off' });
    if (bridge.available) {
      send('pause');
      flash('Sleep timer: paused');
    } else {
      goBack();
    }
  }, [bridge.available, send, flash, goBack]);
  useEffect(() => {
    if (sleep.kind !== 'at') return;
    const id = setInterval(() => {
      if (Date.now() >= sleep.at) stopForSleep();
    }, 5000);
    return () => clearInterval(id);
  }, [sleep, stopForSleep]);

  useLayoutEffect(() => {
    onEndedRef.current = () => {
      if (sleepRef.current.kind === 'episode') return stopForSleep();
      if (type === 'tv' && prefs.autoNext && hasNext) {
        flash('Next episode');
        handleNextEpisode();
      }
    };
  });

  // ---------- keys (VLC-like) ----------

  const cycleTrack = useCallback(() => {
    if (!video) return;
    const tracks = video.tracks;
    if (tracks.length === 0) return flash('No subtitle tracks');
    const at = tracks.findIndex((t) => t.i === video.sub);
    const next = at + 1 < tracks.length ? tracks[at + 1] : null;
    sendCmd('track', next ? next.i : -1);
    flash(next ? `Subtitles: ${next.label || next.lang || `Track ${next.i + 1}`}` : 'Subtitles off');
  }, [video, sendCmd, flash]);

  const changeDelay = useCallback((d: number) => {
    setSubDelay(d);
    send('subDelay', d);
    flash(`Subtitle delay ${d > 0 ? '+' : ''}${d.toFixed(2)}s`);
  }, [send, flash]);

  useLayoutEffect(() => {
  onKeyRef.current = (key: string, shift: boolean) => {
    showControls();
    if (key === 'f') return void toggleFullscreen();
    if (key === 'Escape') return void (fullscreenRef.current && toggleFullscreen());
    if (key === 'n' || key === 'MediaTrackNext') return hasNext ? handleNextEpisode() : undefined;
    if (key === 'p' || key === 'MediaTrackPrevious') return hasPrev ? handlePrevEpisode() : undefined;
    if (!video) return;
    const skip = shift ? 60 : prefs.skip;
    switch (key) {
      case ' ':
      case 'k':
      case 'MediaPlayPause':
        send('toggle');
        flash(video.paused ? 'Play' : 'Pause');
        break;
      case 'j':
      case 'ArrowLeft':
      case 'MediaRewind':
        send('seekBy', -skip);
        flash(`−${skip}s`);
        break;
      case 'l':
      case 'ArrowRight':
      case 'MediaFastForward':
        send('seekBy', skip);
        flash(`+${skip}s`);
        break;
      case 'ArrowUp':
      case 'ArrowDown': {
        const v = Math.max(0, Math.min(video.boost ? 2 : 1, video.volume + (key === 'ArrowUp' ? 0.1 : -0.1)));
        send('volume', v);
        flash(`Volume ${Math.round(v * 100)}%`);
        break;
      }
      case 'm':
        send('mute', !video.muted);
        flash(video.muted ? 'Sound on' : 'Muted');
        break;
      case '[':
      case ']': {
        const r = stepSpeed(video.rate, key === ']' ? 1 : -1);
        sendCmd('rate', r);
        flash(`${r}x`);
        break;
      }
      case '=':
        sendCmd('rate', 1);
        flash('1x');
        break;
      case 'v':
        cycleTrack();
        break;
      case 'e':
        send('frame', 1);
        flash('Next frame');
        break;
      case 'g':
        changeDelay(Number((subDelay - 0.25).toFixed(2)));
        break;
      case 'h':
        changeDelay(Number((subDelay + 0.25).toFixed(2)));
        break;
      default:
        break;
    }
  };
  });

  // Keys pressed while the app (not the player) has focus
  const hasVideoRef = useLatest(!!video);
  useEffect(() => {
    if (tv) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || openModal()) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (!/^( |k|j|l|m|f|n|p|v|e|g|h|\[|\]|=|Escape|ArrowLeft|ArrowRight|ArrowUp|ArrowDown|MediaPlayPause|MediaTrackNext|MediaTrackPrevious)$/.test(key)) return;
      // Esc only matters in full screen (and the browser handles its own)
      if (key === 'Escape' && (!fullscreenRef.current || !(Capacitor.isNativePlatform() || isDesktopApp()))) return;
      // Space on a focused button presses it; leave that alone
      if (key === ' ' && t && t.tagName === 'BUTTON') return;
      if (!hasVideoRef.current && !['f', 'n', 'p', 'Escape'].includes(key)) return;
      e.preventDefault();
      onKeyRef.current(key, e.shiftKey);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tv, hasVideoRef, fullscreenRef]);

  // ---------- players' own progress messages ----------

  const { markProgress } = scout;
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!PROGRESS_ORIGINS.includes(event.origin) || !event.data) return;
      // Parse and persist MEDIA_DATA (drives Continue Watching)
      handleProgressMessage(event.data);
      const result = parseProgressMessage(event.data);
      if (!result) return;
      markProgress();
      if (result.type === 'PLAYER_EVENT' && result.playerEvent?.event === 'ended' && !bridge.available) onEndedRef.current();
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [markProgress, bridge.available]);

  // ---------- TV remote ----------

  useEffect(() => {
    // On TV, focus the back button when page loads
    if (tv && backBtnRef.current) backBtnRef.current.focus();
  }, [tv]);

  // TV remote on the player:
  //  - OK while the controls are hidden only brings them back (otherwise it
  //    would press the still-focused, invisible Back button)
  //  - Down moves focus into the player, so OK reaches its play button
  //  - Up reaches the scan prompt; Left/Right move between buttons
  useEffect(() => {
    if (!tv) return;
    const onKey = (e: KeyboardEvent) => {
      if (openModal()) return;
      if (e.key === 'Enter' && !barsShown) {
        e.preventDefault();
        e.stopPropagation();
        showControls();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        iframeRef.current?.focus();
      } else if (e.key === 'ArrowUp') {
        const prompt = document.querySelector<HTMLElement>('[data-testid="try-next-server"]');
        if (!prompt) return;
        e.preventDefault();
        prompt.focus();
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        // Move between the on-screen buttons, in reading order
        const buttons = [...document.querySelectorAll<HTMLElement>('button')]
          .filter((b) => b.offsetWidth > 0)
          .sort((a, b) => {
            const ra = a.getBoundingClientRect();
            const rb = b.getBoundingClientRect();
            return Math.abs(ra.top - rb.top) > 20 ? ra.top - rb.top : ra.left - rb.left;
          });
        const from = buttons.indexOf(document.activeElement as HTMLElement);
        if (from < 0) return;
        e.preventDefault();
        showControls();
        buttons[(from + (e.key === 'ArrowRight' ? 1 : buttons.length - 1)) % buttons.length].focus();
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [tv, barsShown, showControls]);

  // TV remote: keep Down, Left and Right inside the player (see lib/tvFocus.ts)
  useEffect(() => {
    if (!tv) return;
    let leftPlayerAt: number | null = null;
    const onWindowFocus = () => {
      if (document.activeElement?.tagName === 'IFRAME') leftPlayerAt = Date.now();
    };
    const onKey = (e: KeyboardEvent) => {
      if (!shouldReturnToPlayer(e.key, leftPlayerAt, Date.now())) return;
      if (e.type === 'keyup') leftPlayerAt = null;
      e.preventDefault();
      e.stopImmediatePropagation();
      iframeRef.current?.focus();
    };
    window.addEventListener('focus', onWindowFocus);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('keyup', onKey, true);
    return () => {
      window.removeEventListener('focus', onWindowFocus);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('keyup', onKey, true);
    };
  }, [tv]);

  // Browser only: players run unsandboxed, so one can try to send the whole page
  // to an ad. This makes the browser ask first. It cannot stop popup tabs; the
  // Android app handles both natively (see MainActivity).
  useRedirectGuard(!Capacitor.isNativePlatform());

  useEffect(() => {
    if (type !== 'tv') return;
    const params = new URLSearchParams();
    params.set('title', title);
    if (imdbId) params.set('imdb', imdbId);
    if (tmdbId) params.set('tmdb', tmdbId);
    params.set('season', String(season));
    params.set('episode', String(episode));
    navigate(`/watch/${type}/${mediaId}?${params.toString()}`, { replace: true });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [season, episode, type, title, imdbId, tmdbId, mediaId]);

  // Recently opened works with every server, including ones that report no progress
  useEffect(() => {
    if (!type || !mediaId) return;
    addRecent({
      id: mediaId, type, title, imdb: imdbId, tmdb: tmdbId,
      ...(type === 'tv' ? { season, episode } : {}),
    });
  }, [type, mediaId, title, imdbId, tmdbId, season, episode]);

  // Browser: "Is it playing?" can't be answered for us; after a while, stay put quietly
  const { mode: scoutMode, stay: scoutStay } = scout;
  useEffect(() => {
    if (bridge.available || scoutMode !== 'asking') return;
    const id = setTimeout(scoutStay, 30000);
    return () => clearTimeout(id);
  }, [bridge.available, scoutMode, scoutStay]);

  const pickServer = useCallback((index: number) => {
    scout.pick(index);
    setServerPreference(index);
  }, [scout]);

  // Quality: the player reloads at the chosen height and carries on from here.
  // A short wait first, so the bridge has stored the choice before the reload.
  const changeQuality = useCallback((h: number) => {
    if (h === prefs.quality) return setPanel(null);
    setPrefs({ ...prefs, quality: h });
    send('quality', h);
    setPanel(null);
    flash(h ? `Switching to ${qualityLabel(h)}…` : 'Quality: automatic');
    const at = titleVideo ? Math.floor(titleVideo.time) : 0;
    setTimeout(() => {
      setResume({ key: resumeKey, at });
      setReloadSeq((n) => n + 1);
    }, 450);
  }, [prefs, setPrefs, send, flash, titleVideo, resumeKey]);

  // The tap layer over the video, once the player's own controls are hidden:
  // tap shows or hides Kinelle's controls, double-tap left/right skips, middle
  // plays or pauses; with a mouse, click plays or pauses, double-click is full screen
  const tapRef = useRef<{ at: number; timer: ReturnType<typeof setTimeout> | null }>({ at: 0, timer: null });
  const barsShownRef = useLatest(barsShown);
  const pausedRef = useLatest(!!titleVideo?.paused);
  const onTapLayer = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const mouse = e.pointerType === 'mouse';
    const tap = tapRef.current;
    const now = Date.now();
    if (now - tap.at < 300) {
      if (tap.timer) clearTimeout(tap.timer);
      tap.timer = null;
      tap.at = 0;
      if (mouse) return void toggleFullscreen();
      if (x < 0.35) {
        send('seekBy', -prefs.skip);
        flash(`−${prefs.skip}s`);
      } else if (x > 0.65) {
        send('seekBy', prefs.skip);
        flash(`+${prefs.skip}s`);
      } else {
        send('toggle');
        flash(pausedRef.current ? 'Play' : 'Pause');
      }
      showControls();
      return;
    }
    tap.at = now;
    tap.timer = setTimeout(() => {
      tap.timer = null;
      if (mouse) {
        send('toggle');
        flash(pausedRef.current ? 'Play' : 'Pause');
        showControls();
      } else if (barsShownRef.current) {
        if (hideTimer.current) clearTimeout(hideTimer.current);
        setControlsVisible(false);
      } else {
        showControls();
      }
    }, 260);
  };

  if (!type || !mediaId) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
        <Typography color="text.secondary">Invalid media</Typography>
      </Box>
    );
  }

  const topBar = (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: { xs: 0.75, sm: 1.25 },
        px: { xs: 1, sm: 2 },
        pt: 'calc(8px + env(safe-area-inset-top, 0px))',
        pb: 1,
        pl: { xs: 'calc(8px + env(safe-area-inset-left, 0px))', sm: 2 },
        pr: { xs: 'calc(8px + env(safe-area-inset-right, 0px))', sm: 2 },
      }}
    >
      <IconButton ref={backBtnRef} aria-label="Back" onClick={goBack} className="liquid" sx={barBtn}>
        <ArrowLeft weight="bold" />
      </IconButton>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography
          component="h1"
          sx={{ fontWeight: 650, fontSize: { xs: '1rem', sm: '1.12rem', tv: '1.3rem' }, letterSpacing: '-0.015em', lineHeight: 1.2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textShadow: '0 1px 12px rgba(0,0,0,0.6)' }}
        >
          {title}
        </Typography>
        {type === 'tv' && (
          <Typography sx={{ fontSize: { xs: '0.8rem', sm: '0.86rem' }, fontWeight: 500, color: 'rgba(255,255,255,0.7)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textShadow: '0 1px 8px rgba(0,0,0,0.6)' }}>
            S{season} · E{episode}{episodeName ? ` · ${episodeName}` : ''}
          </Typography>
        )}
      </Box>
      {type === 'tv' && !bridge.available && (
        <Box sx={{ display: { xs: 'none', sm: 'flex' } }}>
          <Tooltip title="Previous episode">
            <span>
              <IconButton aria-label="Previous episode" disabled={!hasPrev} onClick={handlePrevEpisode} className="liquid" sx={barBtn}><SkipBack weight="fill" /></IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Next episode">
            <span>
              <IconButton aria-label="Next episode" disabled={!hasNext} onClick={handleNextEpisode} className="liquid" sx={barBtn}><SkipForward weight="fill" /></IconButton>
            </span>
          </Tooltip>
        </Box>
      )}
      <ServerToggle serverIndex={serverIndex} onSelect={pickServer} attempts={scout.attempts} scanning={scout.mode === 'scanning'} onRescan={scout.rescan} container={root} compact={!overlay} />
      {!bridge.available && (
        <>
          <Tooltip title="Sleep timer and more">
            <IconButton aria-label="Player settings" onClick={(e) => setPanel({ tab: 'tools', anchor: e.currentTarget })} className="liquid" sx={barBtn}>
              <SlidersHorizontal />
            </IconButton>
          </Tooltip>
          {!tv && canFullscreen() && (
            <Tooltip title={fullscreen ? 'Exit full screen' : 'Full screen'}>
              <IconButton aria-label={fullscreen ? 'Exit full screen' : 'Full screen'} onClick={toggleFullscreen} className="liquid" sx={barBtn}>
                {fullscreen ? <CornersIn /> : <CornersOut />}
              </IconButton>
            </Tooltip>
          )}
        </>
      )}
      {type === 'tv' && (
        <Tooltip title="Episodes">
          <IconButton aria-label="Episodes" onClick={() => setDrawerOpen(true)} className="liquid" sx={barBtn}>
            <Queue />
          </IconButton>
        </Tooltip>
      )}
    </Box>
  );

  const fade = {
    transition: 'opacity 0.25s ease, transform 0.25s ease',
    opacity: barsShown ? 1 : 0,
    pointerEvents: barsShown ? 'auto' : 'none',
  } as const;

  return (
    <Box
      ref={setRoot}
      // Activity anywhere but the tap layer, which decides for itself (a tap
      // there that first showed the controls used to hide them again at once)
      onPointerMove={overlay ? (e) => !(e.target as HTMLElement).closest('[data-tap-layer]') && showControls() : undefined}
      onPointerDown={overlay ? (e) => !(e.target as HTMLElement).closest('[data-tap-layer]') && showControls() : undefined}
      sx={{ position: 'fixed', inset: 0, bgcolor: '#000', display: 'flex', flexDirection: 'column', overflow: 'hidden', cursor: barsShown ? 'auto' : 'none' }}
    >
      {!overlay && (
        <Box sx={{ flexShrink: 0, bgcolor: '#0b0b10', boxShadow: '0 0.5px 0 0 rgba(255,255,255,0.12)', zIndex: 2 }}>
          {topBar}
          <ScanBanner scout={scout} serverIndex={serverIndex} underBar={false} inline hidden={!!panel} />
        </Box>
      )}

      <Box sx={{ position: 'relative', flex: 1, minHeight: 0 }}>
        {import.meta.env.MODE === 'demo' ? (
          <Box sx={{ height: '100%', display: 'grid', placeItems: 'center', textAlign: 'center', p: 3 }}>
            <Box>
              <Box sx={{ fontWeight: 700, letterSpacing: '-0.03em', fontSize: { xs: '1.6rem', md: '2.4rem' } }}>Playback is off in the demo</Box>
              <Box sx={{ mt: 1, color: 'text.secondary' }}>In the app, the {EMBED_SERVERS[serverIndex]?.label} player loads here.</Box>
            </Box>
          </Box>
        ) : (
          <iframe
            ref={iframeRef}
            key={frameKey}
            src={src}
            onLoad={() => setLoadedFrame(frameKey)}
            tabIndex={0}
            style={{ width: '100%', height: '100%', border: 'none', display: 'block', background: '#000' }}
            allow="autoplay; encrypted-media; picture-in-picture; web-share; screen-wake-lock; gamepad; controller; fullscreen"
            allowFullScreen
            referrerPolicy="no-referrer"
            title="Stream Player"
          />
        )}

        {titleVideo?.hidingControls && !tv && (
          <Box
            data-testid="tap-layer"
            data-tap-layer=""
            onPointerUp={onTapLayer}
            onPointerMove={(e) => e.pointerType === 'mouse' && showControls()}
            sx={{ position: 'absolute', inset: 0, zIndex: 40, touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent' }}
          />
        )}

        {overlay && (
          <Box
            onPointerEnter={(e) => e.pointerType === 'mouse' && setOverBars(true)}
            onPointerLeave={() => setOverBars(false)}
            sx={{
              position: 'absolute', top: 0, left: 0, right: 0, zIndex: 50,
              background: 'linear-gradient(180deg, rgba(0,0,0,0.7), rgba(0,0,0,0.3) 55%, transparent)',
              ...fade,
              transform: barsShown ? 'none' : 'translateY(-8px)',
            }}
          >
            {topBar}
          </Box>
        )}

        {/* TV keeps the player's own controls, which the remote drives */}
        {overlay && titleVideo && !tv && (
          <Box
            onPointerEnter={(e) => e.pointerType === 'mouse' && setOverBars(true)}
            onPointerLeave={() => setOverBars(false)}
            sx={{
              position: 'absolute', bottom: 0, left: 0, right: 0, zIndex: 50,
              background: 'linear-gradient(0deg, rgba(0,0,0,0.75), rgba(0,0,0,0.35) 55%, transparent)',
              ...fade,
              transform: barsShown ? 'none' : 'translateY(8px)',
            }}
          >
            <ControlDock
              video={titleVideo}
              skip={prefs.skip}
              send={sendCmd}
              onPanel={(tab, anchor) => setPanel({ tab, anchor })}
              onPrevEpisode={type === 'tv' && hasPrev ? handlePrevEpisode : undefined}
              onNextEpisode={type === 'tv' && hasNext ? handleNextEpisode : undefined}
              fullscreen={fullscreen}
              onFullscreen={toggleFullscreen}
            />
          </Box>
        )}

        {frameLoading && (
          <Box
            role="status"
            aria-live="polite"
            sx={{ position: 'absolute', inset: 0, zIndex: 30, display: 'grid', placeItems: 'center', pointerEvents: 'none', textAlign: 'center', px: 3, bgcolor: '#000', animation: 'fade-in 300ms ease both' }}
          >
            <Box sx={{ display: 'grid', justifyItems: 'center', gap: 1.5 }}>
              <CircularProgress size={34} thickness={4} sx={{ color: 'rgba(255,255,255,0.85)' }} />
              <Box sx={{ fontWeight: 600, fontSize: '1rem', color: '#fff' }}>Loading from {EMBED_SERVERS[serverIndex]?.label ?? 'the server'}</Box>
              {slowFrame === frameKey && (
                <Box sx={{ display: 'grid', justifyItems: 'center', gap: 1.25, animation: 'rise-in 300ms var(--ease-out) both' }}>
                  <Box sx={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.9rem', maxWidth: 320 }}>This server is slow right now.</Box>
                  <Button variant="outlined" onClick={scout.tryNext} sx={{ pointerEvents: 'auto' }}>
                    Try another server
                  </Button>
                </Box>
              )}
            </Box>
          </Box>
        )}

        {overlay && <ScanBanner scout={scout} serverIndex={serverIndex} underBar hidden={!!panel} />}

        {osd && (
          <Box
            key={osd.n}
            role="status"
            className="liquid"
            sx={{
              ...glassClear,
              position: 'absolute', top: '16%', left: '50%', zIndex: 70, pointerEvents: 'none', translate: '-50% 0',
              px: 2.5, py: 1.1, borderRadius: 999, background: 'var(--glass-sheen), rgba(20,20,26,0.55)',
              fontWeight: 650, fontSize: { xs: '1.05rem', sm: '1.25rem' }, letterSpacing: '-0.01em', color: '#fff', fontFeatureSettings: '"tnum"',
              animation: 'materialize 240ms var(--ease-out) both',
            }}
          >
            {osd.text}
          </Box>
        )}
      </Box>

      <PlayerSettings
        open={!!panel}
        anchor={panel?.anchor ?? null}
        tab={panel?.tab ?? 'speed'}
        onTab={(tab) => setPanel((p) => (p ? { ...p, tab } : p))}
        onClose={() => setPanel(null)}
        video={titleVideo}
        send={sendCmd}
        prefs={prefs}
        onPrefs={(p) => {
          setPrefs(p);
          if (p.subtitle !== prefs.subtitle) send('subStyle', p.subtitle);
        }}
        subDelay={subDelay}
        onSubDelay={changeDelay}
        picture={picture}
        onPicture={setPicture}
        sleep={sleep}
        onSleep={(s) => {
          setSleep(s);
          flash(s.kind === 'off' ? 'Sleep timer off' : s.kind === 'episode' ? 'Stops at the end' : `Sleep in ${Math.round((s.at - Date.now()) / 60000)} min`);
        }}
        isTv={tv}
        onNotice={flash}
        container={root}
        onQuality={changeQuality}
      />

      {type === 'tv' && (
        <Drawer
          anchor="right"
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          container={root}
          // Closing by touch shouldn't leave a focus ring on the Episodes button
          disableRestoreFocus={!tv}
          slotProps={{ paper: { sx: { width: { xs: 340, tv: 400 }, maxWidth: 'calc(100vw - 20px)' } }, backdrop: { sx: { bgcolor: 'rgba(0,0,0,0.25)' } } }}
        >
          <Box sx={{ pl: 2.5, pr: 1.25, pt: 1.5, pb: 0.5, display: 'flex', alignItems: 'center', gap: 1.25, flexShrink: 0 }}>
            <Typography variant="h6" sx={{ flex: 1, fontSize: { xs: '1.25rem', tv: '1.4rem' }, fontWeight: 700, letterSpacing: '-0.02em' }}>
              Episodes
            </Typography>
            <IconButton aria-label="Close episodes" onClick={() => setDrawerOpen(false)} sx={{ bgcolor: 'rgba(255,255,255,0.1)', width: 36, height: 36, minWidth: 36, minHeight: 36, '& svg': { fontSize: 16 } }}>
              <X weight="bold" />
            </IconButton>
          </Box>
          <Box sx={{ px: 2, pt: 1, pb: 1.5 }}>
            <FormControl fullWidth size="medium">
              <InputLabel>Season</InputLabel>
              <Select value={season} label="Season" onChange={(e) => handleSeasonChange(Number(e.target.value))} MenuProps={{ container: root }}>
                {seasonNumbers.map((n) => (
                  <MenuItem key={n} value={n}>
                    Season {n}{seasons ? ` · ${seasons.get(n)?.length ?? 0} episodes` : ''}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Box>
          {/* The stepper when the catalog has no episode list; the list says more */}
          {(!episodes || tv) && (
            <Box sx={{ px: 2, pt: 1, pb: 2 }}>
              <EpisodeDial episode={episode} onPrevious={handlePrevEpisode} onNext={handleNextEpisode} />
            </Box>
          )}
          {episodes && !tv && (
            <Box sx={{ display: 'flex', gap: 1, px: 2, pt: 1.5, pb: 0.5 }}>
              <Button size="small" color="inherit" startIcon={<SkipBack weight="fill" />} aria-label="Previous episode" disabled={!hasPrev} onClick={handlePrevEpisode} sx={{ flex: 1, bgcolor: 'rgba(255,255,255,0.08)', '&:hover': { bgcolor: 'rgba(255,255,255,0.14)' } }}>
                Previous
              </Button>
              <Button size="small" color="inherit" endIcon={<SkipForward weight="fill" />} aria-label="Next episode" disabled={!hasNext} onClick={handleNextEpisode} sx={{ flex: 1, bgcolor: 'rgba(255,255,255,0.08)', '&:hover': { bgcolor: 'rgba(255,255,255,0.14)' } }}>
                Next
              </Button>
            </Box>
          )}
          {episodes && (
            <EpisodeList
              episodes={episodes}
              current={episode}
              onPick={(n) => {
                setEpisode(n);
                setDrawerOpen(false);
              }}
            />
          )}
        </Drawer>
      )}
    </Box>
  );
}
