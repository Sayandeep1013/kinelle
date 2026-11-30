import { useId } from 'react';

/**
 * Kinelle's mark, redrawn from the original pixel icon: a crescent in the
 * era accent cradling a soft play shape, with a small spark, on a dark glass
 * squircle. Colours follow the active era through CSS variables.
 */
export default function BrandMark({ size = 28, title }: { size?: number; title?: string }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} style={{ display: 'block', flexShrink: 0 }}>
      <defs>
        <linearGradient id={`${id}bg`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#24242c" />
          <stop offset="1" stopColor="#0c0c10" />
        </linearGradient>
        <linearGradient id={`${id}c`} x1="0.2" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="var(--accent, #ff1e3c)" />
          <stop offset="1" stopColor="var(--accent-deep, #a3101f)" />
        </linearGradient>
        <mask id={`${id}m`}>
          <rect width="64" height="64" fill="#fff" />
          <circle cx="39" cy="27" r="17.5" fill="#000" />
        </mask>
      </defs>
      {/* squircle with a glass rim */}
      <path d="M32 1.5C53 1.5 62.5 11 62.5 32S53 62.5 32 62.5 1.5 53 1.5 32 11 1.5 32 1.5Z" fill={`url(#${id}bg)`} />
      <path d="M32 2.25C52.4 2.25 61.75 11.6 61.75 32S52.4 61.75 32 61.75 2.25 52.4 2.25 32 11.6 2.25 32 2.25Z" fill="none" stroke="#fff" strokeOpacity="0.14" strokeWidth="1.5" />
      {/* crescent */}
      <circle cx="30" cy="33" r="20" fill={`url(#${id}c)`} mask={`url(#${id}m)`} />
      {/* play */}
      <path d="M31 25.6c0-1.6 1.7-2.5 3-1.7l10.6 6.6c1.3.8 1.3 2.6 0 3.4L34 40.5c-1.3.8-3-.1-3-1.7Z" fill="#fff" />
      {/* spark */}
      <path d="M49.5 9.5c.5 3 1.5 4 4.5 4.5-3 .5-4 1.5-4.5 4.5-.5-3-1.5-4-4.5-4.5 3-.5 4-1.5 4.5-4.5Z" fill="#FFD97A" />
    </svg>
  );
}
