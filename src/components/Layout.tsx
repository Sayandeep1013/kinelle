import { Outlet, Link as RouterLink, useLocation, useSearchParams } from 'react-router-dom';
import { useCallback, useEffect, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import useMediaQuery from '@mui/material/useMediaQuery';
import { isAndroidTV } from '../lib/platform';
import { glassSurface } from '../lib/glass';
import SearchField, { TvSearchField } from './SearchField';
import BrandMark from './BrandMark';
import { GearSix, MagnifyingGlass, MonitorPlay } from './icons';
import { useTvGridNav } from '../hooks/useTvGridNav';
import { useSmoothNavigate } from '../hooks/useSmoothNavigate';

const NAV = [
  { to: '/', label: 'Search', Icon: MagnifyingGlass, on: 'bold' as const, match: (p: string) => p === '/' || p.startsWith('/detail') },
  { to: '/continue', label: 'Watching', Icon: MonitorPlay, on: 'fill' as const, match: (p: string) => p.startsWith('/continue') },
  { to: '/settings', label: 'Settings', Icon: GearSix, on: 'fill' as const, match: (p: string) => p.startsWith('/settings') },
];

/** Floating tab bar height on phones (safe area and margin come on top) */
const TAB_H = 62;

/** The tab bar shrinks while reading down a page and comes back on the way up, like iOS 26 */
function useScrollMinimize(enabled: boolean) {
  const [min, setMin] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let last = window.scrollY;
    let frame = 0;
    const on = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const y = window.scrollY;
        if (Math.abs(y - last) < 8) return;
        setMin(y > last && y > 120);
        last = y;
      });
    };
    window.addEventListener('scroll', on, { passive: true });
    return () => {
      window.removeEventListener('scroll', on);
      cancelAnimationFrame(frame);
    };
  }, [enabled]);
  return enabled && min;
}

export default function Layout() {
  const go = useSmoothNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const containerRef = useRef<HTMLDivElement>(null);
  const bottomNavRef = useRef<HTMLElement>(null);
  const isTV = isAndroidTV();
  const wide = useMediaQuery('(min-width: 900px)');
  // A phone on its side: a bottom bar would take a third of the height
  const short = useMediaQuery('(max-height: 500px) and (min-width: 560px)');
  // TV keeps the bottom dock: the D-pad handler moves between page and dock
  const topNav = (wide || short) && !isTV;
  const minimized = useScrollMinimize(!topNav && !isTV);

  useTvGridNav(isTV, containerRef, bottomNavRef);

  const query = searchParams.get('q') || '';

  const doSearch = useCallback(
    (value: string) => {
      if (value.trim()) {
        if (location.pathname !== '/') go(`/?q=${encodeURIComponent(value.trim())}`);
        else setSearchParams({ q: value.trim() });
      } else if (location.pathname === '/') {
        setSearchParams({});
      }
    },
    [go, location.pathname, setSearchParams],
  );

  const activeIndex = NAV.findIndex((n) => n.match(location.pathname));
  const navClick = (to: string) => (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    if (location.pathname + location.search !== to) go(to);
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const searchField = isTV ? <TvSearchField key={location.key} query={query} onSearch={doSearch} /> : <SearchField key={location.key} query={query} onSearch={doSearch} />;

  return (
    <Box
      ref={containerRef}
      sx={{
        display: 'flex',
        flexDirection: 'column',
        minHeight: '100vh',
        position: 'relative',
        '--nav-h': topNav ? '0px' : `calc(${TAB_H + 14}px + env(safe-area-inset-bottom, 0px))`,
      }}
    >
      <div className="ambient" aria-hidden="true">
        <div className="ambient-grain" />
      </div>

      {/* Scroll edge: content softens as it slides under the bar */}
      <Box
        aria-hidden
        sx={{
          position: 'fixed', top: 0, left: 0, right: 0, height: 'calc(96px + env(safe-area-inset-top, 0px))', zIndex: 1099, pointerEvents: 'none',
          background: 'linear-gradient(180deg, rgba(6,6,9,0.55) 0%, rgba(6,6,9,0.25) 50%, transparent)',
        }}
      />

      <Box
        component="header"
        sx={{
          position: 'sticky',
          top: 0,
          zIndex: 1100,
          pt: 'calc(10px + env(safe-area-inset-top, 0px))',
          pb: 1,
          pl: 'calc(12px + env(safe-area-inset-left, 0px))',
          pr: 'calc(12px + env(safe-area-inset-right, 0px))',
        }}
      >
        <Box
          className="liquid"
          sx={{
            ...glassSurface,
            maxWidth: 1240,
            mx: 'auto',
            display: 'flex',
            alignItems: 'center',
            gap: { xs: 1, sm: 1.5 },
            height: short ? 54 : 60,
            pl: 1,
            pr: 1,
            borderRadius: 999,
          }}
        >
          <Box
            component={RouterLink}
            to="/"
            onClick={navClick('/')}
            aria-label="Kinelle home"
            sx={{
              display: 'flex', alignItems: 'center', gap: 1, height: 44, pl: 0.5, pr: { xs: 0.5, sm: 1 }, flexShrink: 0, borderRadius: 999,
              textDecoration: 'none', color: 'var(--halo-white)', transition: 'transform 160ms var(--ease-out)', '&:active': { transform: 'scale(0.95)' },
            }}
          >
            <BrandMark size={34} />
            <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' }, fontWeight: 700, fontSize: '1.2rem', letterSpacing: '-0.03em' }}>
              Kinelle
            </Box>
          </Box>

          <Box sx={{ flex: 1, minWidth: 0, maxWidth: { md: 520, tv: 760 }, mx: { md: 'auto' }, display: 'flex', gap: 0.75, alignItems: 'center' }}>
            {/* On TV the mic sits before the field: focusing the field opens the
                on-screen keyboard, which takes over the D-pad */}
            {searchField}
          </Box>

          {topNav && (
            <Box
              component="nav"
              aria-label="Main"
              sx={{ position: 'relative', display: 'grid', gridTemplateColumns: `repeat(${NAV.length}, 1fr)`, flexShrink: 0, p: '4px', borderRadius: 999, bgcolor: 'rgba(255,255,255,0.06)' }}
            >
              {/* The selection pill slides between tabs */}
              {activeIndex >= 0 && (
                <Box
                  aria-hidden
                  sx={{
                    position: 'absolute', top: 4, bottom: 4, left: 4, width: `calc((100% - 8px) / ${NAV.length})`, borderRadius: 999,
                    bgcolor: 'rgba(255,255,255,0.14)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.18)',
                    transform: `translateX(${activeIndex * 100}%)`, transition: 'transform 420ms var(--spring)',
                  }}
                />
              )}
              {NAV.map((item, i) => {
                const active = i === activeIndex;
                return (
                  <Box
                    key={item.to}
                    component={RouterLink}
                    to={item.to}
                    onClick={navClick(item.to)}
                    aria-current={active ? 'page' : undefined}
                    sx={{
                      position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.75, height: short ? 38 : 42, px: short ? 1.5 : 2,
                      minWidth: short ? 0 : 118, borderRadius: 999, textDecoration: 'none', fontWeight: 600, fontSize: '0.92rem', letterSpacing: '-0.01em',
                      color: active ? 'var(--halo-white)' : 'var(--text-secondary)', transition: 'color 200ms ease',
                      '& svg': { fontSize: 19, color: active ? 'var(--accent)' : 'inherit', transition: 'color 200ms ease' },
                      '&:hover': { color: 'var(--halo-white)' },
                      '&:focus-visible': { outlineOffset: -2 },
                    }}
                  >
                    <item.Icon weight={active ? item.on : 'regular'} />
                    {item.label}
                  </Box>
                );
              })}
            </Box>
          )}
        </Box>
      </Box>

      <Box component="main" sx={{ flex: 1, pb: 'calc(var(--nav-h) + 28px)', position: 'relative', zIndex: 1 }}>
        <Outlet />
      </Box>

      {!topNav && (
        <>
          {/* Bottom scroll edge */}
          <Box aria-hidden sx={{ position: 'fixed', left: 0, right: 0, bottom: 0, height: 'calc(110px + env(safe-area-inset-bottom, 0px))', zIndex: 999, pointerEvents: 'none', background: 'linear-gradient(0deg, rgba(6,6,9,0.6), transparent)' }} />
          <Box
            ref={bottomNavRef}
            className="liquid"
            component="nav"
            aria-label="Main"
            sx={{
              ...glassSurface,
              position: 'fixed',
              zIndex: 1000,
              left: '50%',
              bottom: 'calc(10px + env(safe-area-inset-bottom, 0px))',
              width: isTV ? 'min(560px, calc(100% - 32px))' : 'min(420px, calc(100% - 32px))',
              height: TAB_H,
              p: '5px',
              borderRadius: 999,
              display: 'grid',
              gridTemplateColumns: `repeat(${NAV.length}, 1fr)`,
              transform: minimized ? 'translateX(-50%) scale(0.86) translateY(8px)' : 'translateX(-50%)',
              transformOrigin: 'bottom center',
              transition: 'transform 450ms var(--spring)',
            }}
          >
            {activeIndex >= 0 && (
              <Box
                aria-hidden
                sx={{
                  position: 'absolute', top: 5, bottom: 5, left: 5, width: `calc((100% - 10px) / ${NAV.length})`, borderRadius: 999,
                  bgcolor: 'rgba(255,255,255,0.13)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.16)',
                  transform: `translateX(${activeIndex * 100}%)`, transition: 'transform 450ms var(--spring)',
                }}
              />
            )}
            {NAV.map((item, i) => {
              const active = i === activeIndex;
              return (
                <Box
                  key={item.to}
                  component={RouterLink}
                  to={item.to}
                  onClick={navClick(item.to)}
                  tabIndex={0}
                  aria-current={active ? 'page' : undefined}
                  sx={{
                    position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '2px',
                    borderRadius: 999, textDecoration: 'none', fontWeight: 600, fontSize: '0.7rem', letterSpacing: '0',
                    color: active ? 'var(--accent)' : 'var(--text-secondary)', transition: 'color 200ms ease, transform 160ms var(--ease-out)',
                    '& svg': { fontSize: 25 },
                    '&:active': { transform: 'scale(0.92)' },
                    '&:focus-visible': { outline: '2px solid var(--accent)', outlineOffset: '-2px' },
                  }}
                >
                  <item.Icon weight={active ? item.on : 'regular'} />
                  {item.label}
                </Box>
              );
            })}
          </Box>
        </>
      )}
    </Box>
  );
}
