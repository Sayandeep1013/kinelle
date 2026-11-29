import { Outlet, Link as RouterLink, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { useCallback, useRef, useState } from 'react';
import AppBar from '@mui/material/AppBar';
import Toolbar from '@mui/material/Toolbar';
import Box from '@mui/material/Box';
import TextField from '@mui/material/TextField';
import InputAdornment from '@mui/material/InputAdornment';
import IconButton from '@mui/material/IconButton';
import useMediaQuery from '@mui/material/useMediaQuery';
import SearchIcon from '@mui/icons-material/Search';
import { isAndroidTV } from '../lib/platform';
import { pxFrame } from '../lib/pixel';
import VoiceSearchButton from './VoiceSearchButton';
import MoltenMetal from './MoltenMetal/MoltenMetal';
import PixelIcon, { type PixelIconName } from './PixelIcons';
import { useThemeMode } from './ThemeModeProvider';
import { useTvGridNav } from '../hooks/useTvGridNav';

// Module-level: matchMedia never changes mid-session for this preference
const prefersReducedMotion = typeof window !== 'undefined'
  && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const NAV: { to: string; label: string; icon: PixelIconName; match: (path: string) => boolean }[] = [
  { to: '/', label: 'Search', icon: 'search', match: (p) => p === '/' || p.startsWith('/detail') },
  { to: '/continue', label: 'Watching', icon: 'watching', match: (p) => p.startsWith('/continue') },
  { to: '/settings', label: 'Settings', icon: 'settings', match: (p) => p.startsWith('/settings') },
];

/** Bottom dock height on phones and TV (safe area comes on top) */
const DOCK_H = 64;

export default function Layout() {
  const { mode } = useThemeMode();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const bottomNavRef = useRef<HTMLElement>(null);
  const isTV = isAndroidTV();
  const wide = useMediaQuery('(min-width: 900px)');
  // A phone on its side: header and bottom bar would take a third of the height
  const short = useMediaQuery('(max-height: 500px) and (min-width: 560px)');
  // TV keeps the bottom dock: the D-pad handler moves between page and dock
  const topNav = (wide || short) && !isTV;

  useTvGridNav(isTV, containerRef, bottomNavRef);

  const [tvInputValue, setTvInputValue] = useState(currentQuery());

  function currentQuery() {
    return searchParams.get('q') || '';
  }

  const doSearch = useCallback((value: string) => {
    if (value.trim()) {
      if (location.pathname !== '/') {
        navigate(`/?q=${encodeURIComponent(value.trim())}`);
      } else {
        setSearchParams({ q: value.trim() });
      }
    } else if (location.pathname === '/') {
      setSearchParams({});
    }
  }, [navigate, location.pathname, setSearchParams]);

  // TV: submit on button click or Enter key (no auto-search: the on-screen keyboard is slow)
  const handleTvSubmit = useCallback(() => {
    doSearch(tvInputValue);
  }, [doSearch, tvInputValue]);

  const handleTvKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleTvSubmit();
    }
  }, [handleTvSubmit]);

  // Phone and desktop: search once typing pauses (1s, so a phone keyboard
  // doesn't fire mid-word); Enter searches straight away
  const handleSearchChange = useCallback((value: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => doSearch(value), 1000);
  }, [doSearch]);

  const handleEnter = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    doSearch((e.target as HTMLInputElement).value);
    (e.target as HTMLInputElement).blur();
  }, [doSearch]);

  // Voice: show what was heard in the box and search straight away
  const handleVoiceText = useCallback((text: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setTvInputValue(text);
    if (inputRef.current && !isTV) inputRef.current.value = text;
    doSearch(text);
  }, [doSearch, isTV]);

  const navItems = NAV.map((item) => ({ ...item, active: item.match(location.pathname) }));

  return (
    <Box
      ref={containerRef}
      sx={{
        display: 'flex',
        flexDirection: 'column',
        minHeight: '100vh',
        position: 'relative',
        '--nav-h': topNav ? '0px' : `calc(${DOCK_H}px + env(safe-area-inset-bottom, 0px))`,
      }}
    >
      {/* Global animated background — always present behind every Layout page.
          Colors are era-mode driven (see lib/themeModes.ts): dark base, accent
          only as hot-core veins so it never competes with foreground accents. */}
      <Box sx={{ position: 'fixed', inset: 0, zIndex: -1, pointerEvents: 'none', background: mode.bgFallback }}>
        <MoltenMetal
          key={mode.id}
          color1={mode.molten.c1}
          color2={mode.molten.c2}
          color3={mode.molten.c3}
          speed={prefersReducedMotion ? 0 : mode.molten.speed}
          scale={3}
          detail={prefersReducedMotion ? 1 : 3}
          glow={1.6}
          coreSize={0.1}
          swirl={1.4}
          fold={-0.22}
          blackPoint={0.05}
          brightness={1.45}
          opacity={mode.molten.opacity}
          grain={false}
          mouseInteraction={!prefersReducedMotion}
        />
      </Box>

      {/* VHS scanline texture — sits above bg, below content (z 0 vs z 1) */}
      <Box className="vhs-scanlines" sx={{ position: 'fixed', inset: 0, zIndex: 0 }} />

      <AppBar position="sticky" elevation={0}>
        <Toolbar
          sx={{
            maxWidth: 1600,
            mx: 'auto',
            width: '100%',
            gap: { xs: 1, sm: 2 },
            minHeight: short ? 52 : { xs: 60, sm: 68 },
            px: { xs: 1.5, sm: 3 },
            pl: { xs: 'calc(12px + env(safe-area-inset-left, 0px))', sm: 3 },
            pr: { xs: 'calc(12px + env(safe-area-inset-right, 0px))', sm: 3 },
          }}
        >
          <Box
            component={RouterLink}
            to="/"
            aria-label="Kinelle home"
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              minHeight: 44,
              minWidth: 44,
              justifyContent: 'center',
              flexShrink: 0,
              textDecoration: 'none',
              color: 'var(--accent)',
              '&:hover .wordmark': { textShadow: '0 0 16px var(--accent-glow)' },
            }}
          >
            <PixelIcon name="mark" size={26} />
            <Box
              component="span"
              className="wordmark"
              sx={{
                display: { xs: 'none', sm: 'inline' },
                fontFamily: 'var(--font-display)',
                fontWeight: 700,
                fontSize: { sm: '1.45rem', tv: '1.6rem' },
                letterSpacing: '-0.01em',
                textTransform: 'none',
                lineHeight: 1,
                background: 'linear-gradient(90deg, var(--halo-white), var(--radio-gold) 65%)',
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                transition: 'text-shadow 0.2s ease',
              }}
            >
              Kinelle
            </Box>
          </Box>

          <Box sx={{ flex: 1, minWidth: 0, maxWidth: { xs: 'none', md: 560, tv: 760 }, mx: { md: 'auto' }, display: 'flex', gap: 1, alignItems: 'center' }}>
            {/* On TV the mic sits before the field: focusing the field opens the
                on-screen keyboard, which takes over the D-pad */}
            {isTV && <VoiceSearchButton onText={handleVoiceText} />}
            <TextField
              fullWidth
              size="small"
              inputRef={inputRef}
              key={location.key}
              defaultValue={isTV ? undefined : currentQuery()}
              value={isTV ? tvInputValue : undefined}
              onChange={(e) => (isTV ? setTvInputValue(e.target.value) : handleSearchChange(e.target.value))}
              onKeyDown={isTV ? handleTvKeyDown : handleEnter}
              placeholder="Search the night..."
              autoComplete="off"
              slotProps={{
                htmlInput: { 'aria-label': 'Search movies and shows', enterKeyHint: 'search' },
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <PixelIcon name="search" size={18} color="var(--radio-gold)" />
                    </InputAdornment>
                  ),
                },
              }}
              sx={{
                m: '3px',
                '& input': { caretColor: 'var(--accent)', py: '11px' },
              }}
            />
            {!isTV && <VoiceSearchButton onText={handleVoiceText} />}
            {isTV && (
              <IconButton
                aria-label="Search"
                onClick={handleTvSubmit}
                sx={{ m: '3px', bgcolor: 'rgba(8, 7, 10, 0.75)', color: 'var(--radio-gold)', borderRadius: 'var(--r)', boxShadow: pxFrame('var(--line)'), width: 44, height: 44 }}
              >
                <SearchIcon />
              </IconButton>
            )}
          </Box>

          {topNav && (
            <Box component="nav" aria-label="Main" sx={{ display: 'flex', gap: 0.5, flexShrink: 0 }}>
              {navItems.map((item) => (
                <Box
                  key={item.to}
                  component={RouterLink}
                  to={item.to}
                  aria-current={item.active ? 'page' : undefined}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1,
                    px: short ? 1.25 : 1.75,
                    height: 44,
                    textDecoration: 'none',
                    fontFamily: 'var(--font-display)',
                    fontWeight: 600,
                    fontSize: '0.98rem',
                    letterSpacing: '-0.01em',
                    textTransform: 'none',
                    color: item.active ? 'var(--accent)' : 'var(--text-secondary)',
                    bgcolor: item.active ? 'var(--accent-dim)' : 'transparent',
                    borderRadius: 999,
                    boxShadow: item.active ? '0 0 0 1px rgba(var(--accent-rgb), 0.35)' : 'none',
                    transition: 'color 0.15s ease, background-color 0.15s ease',
                    '&:hover': { color: item.active ? 'var(--accent)' : 'var(--halo-white)', bgcolor: item.active ? 'var(--accent-dim)' : 'rgba(255,255,255,0.05)' },
                  }}
                >
                  <PixelIcon name={item.icon} size={18} />
                  {item.label}
                </Box>
              ))}
            </Box>
          )}
        </Toolbar>
      </AppBar>

      <Box component="main" sx={{ flex: 1, pb: 'calc(var(--nav-h) + 24px)', position: 'relative', zIndex: 1 }}>
        <Outlet />
      </Box>

      {!topNav && (
        <Box
          ref={bottomNavRef}
          component="nav"
          aria-label="Main"
          sx={{
            position: 'fixed',
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 1000,
            height: 'var(--nav-h)',
            pb: 'env(safe-area-inset-bottom, 0px)',
            display: 'flex',
            justifyContent: 'center',
            bgcolor: 'rgba(6, 5, 8, 0.92)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            boxShadow: '0 -3px 0 0 var(--line)',
          }}
        >
          <Box sx={{ display: 'flex', width: '100%', maxWidth: 560 }}>
            {navItems.map((item) => (
              <Box
                key={item.to}
                component={RouterLink}
                to={item.to}
                tabIndex={0}
                aria-current={item.active ? 'page' : undefined}
                sx={{
                  flex: 1,
                  position: 'relative',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 0.5,
                  height: DOCK_H,
                  textDecoration: 'none',
                  color: item.active ? 'var(--accent)' : '#8a8790',
                  fontFamily: 'var(--font-display)',
                  fontWeight: 600,
                  fontSize: '0.78rem',
                  letterSpacing: '-0.01em',
                  textTransform: 'none',
                  transition: 'color 0.15s ease',
                  // Active: a pixel bar above the icon, and a glow
                  '&::before': {
                    content: '""',
                    position: 'absolute',
                    top: 0,
                    left: '50%',
                    width: item.active ? 30 : 0,
                    height: 3,
                    ml: '-15px',
                    bgcolor: 'var(--accent)',
                    boxShadow: '0 0 12px var(--accent-glow)',
                    transition: 'width 0.15s steps(3)',
                  },
                  '& svg': { filter: item.active ? 'drop-shadow(0 0 6px var(--accent-glow))' : 'none' },
                  '&:hover': { color: item.active ? 'var(--accent)' : 'var(--halo-white)' },
                  '&:focus-visible': { outline: '3px solid var(--accent)', outlineOffset: '-6px' },
                }}
              >
                <PixelIcon name={item.icon} size={22} />
                {item.label}
              </Box>
            ))}
          </Box>
        </Box>
      )}
    </Box>
  );
}
