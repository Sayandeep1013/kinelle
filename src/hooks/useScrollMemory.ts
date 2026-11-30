import { useLayoutEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

const saved = new Map<string, number>();

/**
 * Coming back to a list (search results, Watching, home) lands where you
 * left it; anything newly opened starts at the top. Keyed by path + query,
 * because the app's Back navigates to a remembered path, not history.back().
 */
export function useScrollMemory() {
  const location = useLocation();
  const key = location.pathname + location.search;
  const last = useRef(key);

  useLayoutEffect(() => {
    const prev = last.current;
    last.current = key;
    if (prev === key) return;
    const y = saved.get(key);
    // Restore after the page has laid out its cached content
    if (y !== undefined && !key.startsWith('/detail/')) {
      requestAnimationFrame(() => window.scrollTo({ top: y, behavior: 'instant' as ScrollBehavior }));
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, [key]);

  useLayoutEffect(() => {
    const onScroll = () => saved.set(last.current, window.scrollY);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
}
