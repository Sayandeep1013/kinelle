import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  ERA_MODES,
  applyModeToDocument,
  getModeById,
  loadModeId,
  saveModeId,
} from '../lib/themeModes';
import type { EraMode } from '../lib/themeModes';

interface ThemeModeContextValue {
  mode: EraMode;
  modes: EraMode[];
  setMode: (id: string) => void;
}

const ThemeModeContext = createContext<ThemeModeContextValue | null>(null);

/**
 * Owns the active era mode. On mount (and every change) it:
 *  1. persists the id to localStorage
 *  2. writes CSS custom properties + data-theme to <html>
 * Consumers read `mode` for real hex values (era swatches) or
 * plain `var(--accent)` / `var(--accent-glow)` in styles.
 */
export function ThemeModeProvider({ children }: { children: ReactNode }) {
  const [modeId, setModeId] = useState<string>(() => loadModeId());

  const mode = useMemo(() => getModeById(modeId), [modeId]);

  useEffect(() => {
    saveModeId(mode.id);
    applyModeToDocument(mode);
  }, [mode]);

  const value = useMemo<ThemeModeContextValue>(
    () => ({
      mode,
      modes: ERA_MODES,
      setMode: (id: string) => setModeId(getModeById(id).id),
    }),
    [mode],
  );

  return <ThemeModeContext.Provider value={value}>{children}</ThemeModeContext.Provider>;
}

// The hook lives with its provider; only affects dev fast-refresh of this file.
// eslint-disable-next-line react-refresh/only-export-components
export function useThemeMode(): ThemeModeContextValue {
  const ctx = useContext(ThemeModeContext);
  if (!ctx) throw new Error('useThemeMode must be used within <ThemeModeProvider>');
  return ctx;
}