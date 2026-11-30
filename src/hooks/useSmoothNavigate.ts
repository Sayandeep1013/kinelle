import { useCallback } from 'react';
import { useNavigate, type NavigateOptions, type To } from 'react-router-dom';
import { withViewTransition } from '../lib/transitions';

/** navigate(), animated as a View Transition where the WebView supports it */
export function useSmoothNavigate() {
  const navigate = useNavigate();
  return useCallback((to: To, options?: NavigateOptions) => withViewTransition(() => navigate(to, options)), [navigate]);
}
