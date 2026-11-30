import { useId } from 'react';
import { Butterfly, Ghost, Heart, Lightning, Moon, Planet, Popcorn, Waveform } from '../icons';
import { AVATARS, type AvatarGlyph } from './avatarData';

const GLYPHS: Record<AvatarGlyph, typeof Moon> = {
  moon: Moon,
  lightning: Lightning,
  waveform: Waveform,
  butterfly: Butterfly,
  heart: Heart,
  popcorn: Popcorn,
  planet: Planet,
  ghost: Ghost,
};

/** A profile avatar: gradient orb, a top sheen and a white glyph. */
export default function Avatar({ id, size = 56 }: { id: string; size?: number }) {
  const avatar = AVATARS.find((a) => a.id === id) ?? AVATARS[0];
  const Glyph = GLYPHS[avatar.glyph];
  const uid = useId().replace(/:/g, '');
  const dark = avatar.id === 'wings';
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden style={{ display: 'block', flexShrink: 0 }}>
      <defs>
        <linearGradient id={`${uid}g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={avatar.from} />
          <stop offset="1" stopColor={avatar.to} />
        </linearGradient>
        <radialGradient id={`${uid}h`} cx="0.35" cy="0.18" r="0.7">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="0.6" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="31" fill={`url(#${uid}g)`} />
      <circle cx="32" cy="32" r="31" fill={`url(#${uid}h)`} />
      <circle cx="32" cy="32" r="30.5" fill="none" stroke="#fff" strokeOpacity="0.28" />
      <Glyph x={16} y={16} width={32} height={32} weight="fill" color={dark ? '#24324d' : '#fff'} />
    </svg>
  );
}
