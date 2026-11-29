/**
 * Surface helpers. The names come from the pixel look this branch replaced;
 * here a "frame" is a soft 1px ring, and corners come from `--r` (theme.ts),
 * so components stay the same across both looks.
 */

/** Small spacing unit around framed things */
export const PX = 3;

/** box-shadow value for a thin ring of `color` (the width is kept for API compatibility) */
export function pxFrame(color = 'var(--line)', width: number = PX): string {
  return `0 0 0 ${width >= 3 ? 1 : 1}px ${color}`;
}

/** A dark glass panel with a soft edge */
export const pxPanel = {
  bgcolor: 'var(--panel)',
  borderRadius: 'var(--r-lg)',
  backdropFilter: 'blur(18px) saturate(1.2)',
  WebkitBackdropFilter: 'blur(18px) saturate(1.2)',
  boxShadow: `${pxFrame('var(--line)')}, 0 12px 32px rgba(0,0,0,0.35)`,
  m: `${PX}px`,
} as const;

/** Round glass button used over video and in bars */
export const pxIconButton = {
  bgcolor: 'rgba(20, 20, 26, 0.55)',
  borderRadius: '999px',
  color: 'var(--halo-white)',
  backdropFilter: 'blur(12px)',
  WebkitBackdropFilter: 'blur(12px)',
  boxShadow: pxFrame('rgba(255,255,255,0.10)'),
  m: '2px',
  '&:hover': { bgcolor: 'rgba(var(--accent-rgb), 0.22)', boxShadow: pxFrame('rgba(var(--accent-rgb), 0.6)') },
  '&.Mui-focusVisible, &:focus-visible': { outline: '2px solid var(--accent)', outlineOffset: '2px' },
  '&.Mui-disabled': { opacity: 0.35, color: 'var(--halo-white)' },
} as const;
