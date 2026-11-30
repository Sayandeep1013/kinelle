import Box from '@mui/material/Box';
import { glassSurface } from '../lib/glass';

/**
 * The glass of a bar, drawn as a layer behind its content instead of on the
 * bar itself. A surface with a backdrop filter becomes a "backdrop root":
 * glass inside it would only see the bar, not the page. As a sibling layer,
 * the bar's content (and a GlassLens over it) still sees everything.
 * The parent needs `position: relative` and `isolation: isolate`.
 */
export function GlassLayer() {
  return (
    <Box
      aria-hidden
      className="liquid"
      sx={{ ...glassSurface, position: 'absolute', inset: 0, borderRadius: 'inherit', zIndex: -1, pointerEvents: 'none' }}
    />
  );
}

/**
 * The selected item of a tab bar or segmented control: a soft glass capsule
 * that glides between items on a spring and swells a little as it lands.
 * No magnification: on a real phone a lens over the icon warped it.
 */
export function GlassLens({ index, count, inset }: { index: number; count: number; inset: number }) {
  if (index < 0) return null;
  return (
    <Box
      aria-hidden
      className="lens"
      sx={{
        position: 'absolute',
        zIndex: 0,
        pointerEvents: 'none',
        top: inset,
        bottom: inset,
        left: inset,
        width: `calc((100% - ${inset * 2}px) / ${count})`,
        borderRadius: 999,
        transform: `translateX(${index * 100}%)`,
        transition: 'transform 520ms var(--spring)',
        // a different (identical) animation per parity restarts the swell on every move
        animation: `${index % 2 ? 'lens-land-a' : 'lens-land-b'} 520ms var(--ease-out)`,
      }}
    />
  );
}
