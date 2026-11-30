/**
 * Liquid Glass helpers: sx presets for the control layer, and the glass tier
 * (full / lite / solid) that decides how much blur the device pays for.
 * The look itself lives in styles/liquid.css; these only point at it.
 */
import { Capacitor } from '@capacitor/core';
import { isAndroidTV } from './platform';
import { startLiquidGlass } from './liquidGlass';

export type GlassSetting = 'auto' | 'full' | 'lite' | 'solid';
export type GlassTier = Exclude<GlassSetting, 'auto'>;

const KEY = 'kinelle_glass';

export function loadGlassSetting(): GlassSetting {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'full' || v === 'lite' || v === 'solid' ? v : 'auto';
  } catch {
    return 'auto';
  }
}

export function saveGlassSetting(v: GlassSetting): void {
  try {
    if (v === 'auto') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, v);
  } catch {
    // not kept; auto next time
  }
}

/** What "auto" means here: no blur when the OS asks for less transparency, light blur on phones and small machines */
export function resolveGlassTier(setting: GlassSetting = loadGlassSetting()): GlassTier {
  if (setting !== 'auto') return setting;
  if (typeof window === 'undefined') return 'full';
  if (window.matchMedia?.('(prefers-reduced-transparency: reduce)').matches) return 'solid';
  const nav = navigator as Navigator & { deviceMemory?: number };
  const small = (nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 3;
  // TV boxes have weak GPUs, and a 10-foot screen gains little from blur
  if (small || isAndroidTV()) return 'solid';
  if (Capacitor.isNativePlatform() || window.matchMedia?.('(pointer: coarse)').matches) return 'lite';
  return 'full';
}

export function applyGlassTier(setting: GlassSetting = loadGlassSetting()): GlassTier {
  const tier = resolveGlassTier(setting);
  document.documentElement.dataset.glass = tier;
  startLiquidGlass(tier);
  return tier;
}

/** A floating glass surface: bars, the tab bar, toasts */
export const glassSurface = {
  background: 'var(--glass-sheen), var(--glass-tint)',
  backdropFilter: 'var(--glass-filter)',
  WebkitBackdropFilter: 'var(--glass-filter)',
  boxShadow: 'var(--glass-rim), var(--glass-shadow)',
} as const;

/** Clear glass for over video */
export const glassClear = {
  ...glassSurface,
  background: 'var(--glass-sheen), var(--glass-clear)',
} as const;

/** A round glass button (Back, player controls, bar actions) */
export const glassIconButton = {
  ...glassSurface,
  color: 'var(--halo-white)',
  borderRadius: '999px',
  transition: 'transform 160ms var(--ease-out), background-color 160ms ease',
  '&:hover': { background: 'var(--glass-sheen), rgba(255,255,255,0.16)' },
  '&:active': { transform: 'scale(0.92)' },
  '&.Mui-focusVisible, &:focus-visible': { outline: '2px solid var(--accent)', outlineOffset: '2px' },
  '&.Mui-disabled': { opacity: 0.35, color: 'var(--halo-white)' },
} as const;

/** A button that sits inside a glass surface: a plain fill, never glass on glass */
export const innerButton = {
  color: 'var(--halo-white)',
  borderRadius: '999px',
  transition: 'transform 160ms var(--ease-out), background-color 160ms ease',
  '&:hover': { bgcolor: 'rgba(255,255,255,0.12)' },
  '&:active': { transform: 'scale(0.92)', bgcolor: 'rgba(255,255,255,0.16)' },
  '&.Mui-focusVisible, &:focus-visible': { outline: '2px solid var(--accent)', outlineOffset: '-2px' },
  '&.Mui-disabled': { opacity: 0.35, color: 'var(--halo-white)' },
} as const;

/** Content-layer group (settings sections, synopsis): no blur, a faint fill */
export const surface = {
  bgcolor: 'var(--surface)',
  borderRadius: '22px',
} as const;

/** Section heading used across pages */
export const sectionTitle = {
  fontSize: { xs: '1.15rem', sm: '1.3rem' },
  fontWeight: 700,
  letterSpacing: '-0.02em',
  mb: 1.25,
} as const;

/** The poster grid used by search results, Watching and loading skeletons */
export const POSTER_GRID = {
  display: 'grid',
  gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(auto-fill, minmax(156px, 1fr))', lg: 'repeat(auto-fill, minmax(172px, 1fr))' },
  columnGap: { xs: 1.75, sm: 2.25 },
  rowGap: { xs: 2.5, sm: 3 },
} as const;

/** A selected pill: a polished white bead (light from the top-left, soft
 *  shade at the bottom), not a flat chip. Used by option choices and seasons. */
export const pearl = {
  color: '#0b0b0f',
  background: 'radial-gradient(130% 120% at 28% -10%, #ffffff 0%, #f2f2f6 38%, #d9d9e2 100%)',
  boxShadow: 'inset 4px 6px 10px -6px rgba(255,255,255,1), inset -4px -6px 12px -8px rgba(0,0,0,0.22), 0 6px 16px -6px rgba(0,0,0,0.55)',
} as const;
