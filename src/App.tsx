import { useEffect, Suspense, type ReactNode } from 'react';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { BrowserRouter, HashRouter, Routes, Route, useLocation } from 'react-router-dom';
import theme from './theme';
import { ThemeModeProvider } from './components/ThemeModeProvider';
import Layout from './components/Layout';
import SearchPage from './pages/SearchPage';
import NotFoundPage from './pages/NotFoundPage';
import PageSkeleton from './components/PageSkeleton';
import { useBackNavigation } from './hooks/useBackNavigation';
import { useScrollMemory } from './hooks/useScrollMemory';
import UpdatePrompt from './components/UpdatePrompt';
import Splash from './components/Splash';
import ErrorBoundary from './components/ErrorBoundary';
import { IconContext } from './components/icons';
import { lazyPage } from './lib/transitions';

// The demo is opened as a single file on any host, so it routes in the URL hash
const Router = import.meta.env.MODE === 'demo' ? HashRouter : BrowserRouter;

// Search is the first screen, so it ships in the main bundle; the rest are
// fetched in the background right after launch, so opening them is instant
const PlayerPage = lazyPage(() => import('./pages/PlayerPage'));
const ContinueWatchingPage = lazyPage(() => import('./pages/ContinueWatchingPage'));
const SettingsPage = lazyPage(() => import('./pages/SettingsPage'));
const DetailPage = lazyPage(() => import('./pages/DetailPage'));

function usePreloadPages() {
  useEffect(() => {
    const run = () => [DetailPage, PlayerPage, ContinueWatchingPage, SettingsPage].forEach((p) => p.preload().catch(() => {}));
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    if (w.requestIdleCallback) w.requestIdleCallback(run, { timeout: 2500 });
    else setTimeout(run, 1200);
  }, []);
}

function Page({ children, variant = 'grid' }: { children: ReactNode; variant?: 'grid' | 'detail' | 'player' | 'list' }) {
  const { pathname } = useLocation();
  return (
    <ErrorBoundary key={pathname}>
      <Suspense fallback={<PageSkeleton variant={variant} />}>{children}</Suspense>
    </ErrorBoundary>
  );
}

function RouterChrome() {
  useBackNavigation();
  useScrollMemory();
  usePreloadPages();
  return null;
}

const ICONS = { size: '1em', weight: 'regular' as const, mirrored: false };

function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <IconContext.Provider value={ICONS}>
        <ThemeModeProvider>
          <Splash />
          <Router>
            <RouterChrome />
            <UpdatePrompt />
            <Routes>
              <Route path="/" element={<Layout />}>
                <Route index element={<Page><SearchPage /></Page>} />
                <Route path="continue" element={<Page><ContinueWatchingPage /></Page>} />
                <Route path="settings" element={<Page variant="list"><SettingsPage /></Page>} />
                <Route path="detail/:type/:mediaId" element={<Page variant="detail"><DetailPage /></Page>} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
              <Route path="/watch/:type/:mediaId" element={<Page variant="player"><PlayerPage /></Page>} />
            </Routes>
          </Router>
        </ThemeModeProvider>
      </IconContext.Provider>
    </ThemeProvider>
  );
}

export default App;
