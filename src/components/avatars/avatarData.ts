/**
 * Profile avatars: a glyph on a lit glass orb. Ids are kept from the old
 * pixel set (suit, visor, dial, wings, heart) so saved choices carry over.
 */
export type AvatarGlyph = 'moon' | 'lightning' | 'waveform' | 'butterfly' | 'heart' | 'popcorn' | 'planet' | 'ghost';

export interface AvatarArt {
  id: string;
  label: string;
  glyph: AvatarGlyph;
  /** Gradient, top-left to bottom-right */
  from: string;
  to: string;
}

export const AVATARS: AvatarArt[] = [
  { id: 'suit', label: 'Midnight', glyph: 'moon', from: '#6E7BFF', to: '#2A1B6B' },
  { id: 'visor', label: 'Neon', glyph: 'lightning', from: '#3BE8FF', to: '#1546C9' },
  { id: 'dial', label: 'Radio', glyph: 'waveform', from: '#FFC24B', to: '#E0471B' },
  { id: 'wings', label: 'White Wings', glyph: 'butterfly', from: '#F4F7FF', to: '#8EA3C8' },
  { id: 'heart', label: 'Heart', glyph: 'heart', from: '#FF6B9A', to: '#C3102E' },
  { id: 'popcorn', label: 'Popcorn', glyph: 'popcorn', from: '#FFE36B', to: '#F0592B' },
  { id: 'orbit', label: 'Orbit', glyph: 'planet', from: '#5BF0B5', to: '#0F7A6B' },
  { id: 'ghost', label: 'Ghost', glyph: 'ghost', from: '#C88BFF', to: '#5A20A8' },
];

const KEY = 'kinelle_avatar';

export function loadAvatarId(): string {
  try {
    const id = localStorage.getItem(KEY);
    return AVATARS.some((a) => a.id === id) ? id! : AVATARS[0].id;
  } catch {
    return AVATARS[0].id;
  }
}

export function saveAvatarId(id: string): void {
  try {
    localStorage.setItem(KEY, id);
    window.dispatchEvent(new Event('kinelle-avatar'));
  } catch {
    // storage disabled: the choice just won't persist
  }
}
