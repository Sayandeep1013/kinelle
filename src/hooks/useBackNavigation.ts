import { useCallback, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { isAndroidTV } from '../lib/platform';
import { withViewTransition } from '../lib/transitions';
import { closeModal, detailReturnPath, openModal, playerReturnPath, rememberListPath } from '../lib/backNav';

/**
 * Returns a goBack() that:
 *  - from the player → the search/list page the user came from (never the iframe's history)
 *  - from other pages → previous app page, or home if there is none
 *  - on the home screen → exits the Android app (no-op on web)
 */
export function useGoBack() {
  const navigate = useNavigate();
  const location = useLocation();

  return useCallback(() => {
    const modal = openModal();
    if (modal) {
      closeModal(modal);
      return;
    }
    if (location.pathname.startsWith('/watch/')) {
      withViewTransition(() => navigate(playerReturnPath(), { replace: true }));
      return;
    }
    if (location.pathname.startsWith('/detail/')) {
      withViewTransition(() => navigate(detailReturnPath(), { replace: true }));
      return;
    }
    const atHome = location.pathname === '/' && !location.search;
    if (atHome) {
      if (Capacitor.isNativePlatform()) CapacitorApp.exitApp();
      return;
    }
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) navigate(-1);
    else withViewTransition(() => navigate('/', { replace: true }));
  }, [location.pathname, location.search, navigate]);
}

/**
 * App-wide Back handling. Mount once inside the router.
 *  - Android system Back / gesture (Capacitor backButton event; works even while
 *    the embedded player iframe has focus)
 *  - TV remote Back that arrives as an Escape / GoBack key
 */
export function useBackNavigation() {
  const location = useLocation();
  const goBack = useGoBack();

  useEffect(() => {
    rememberListPath(location.pathname + location.search);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const sub = CapacitorApp.addListener('backButton', () => goBack());
    return () => {
      sub.then((h) => h.remove());
    };
  }, [goBack]);

  useEffect(() => {
    if (!isAndroidTV()) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' && e.key !== 'GoBack' && e.key !== 'BrowserBack') return;
      if (openModal()) return; // let MUI close the dialog/drawer itself
      e.preventDefault();
      e.stopPropagation();
      goBack();
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [goBack]);
}
