import { describe, expect, it } from 'vitest';
import { normalizeTitle, pickJustWatchMatch } from '../../src/lib/justwatchMatch';
import type { JustWatchTitle } from '../../src/types/api';

const jw = (title: string, extra: Partial<JustWatchTitle> = {}): JustWatchTitle =>
  ({ id: title, type: 'MOVIE', url: '', title, year: 2000, ...extra }) as JustWatchTitle;

// What /justwatch?q=Jan%20Dara really returned: no Jan Dara at all
const janDaraLookup = [
  jw('Dara-san of Reiwa', { type: 'SHOW', year: 2026, imdbId: 'tt39195667', tmdbId: '312507' }),
  jw('Jana Nayagan', { year: 2026, imdbId: 'tt33379543', tmdbId: '1235877' }),
];

describe('pickJustWatchMatch', () => {
  it('never hands a result another title that came first', () => {
    expect(pickJustWatchMatch(janDaraLookup, { title: 'Jan Dara', imdbId: 'tt0282628', year: 2001, mediaType: 'movie' })).toBeNull();
    expect(pickJustWatchMatch(janDaraLookup, { title: 'Jan Dara' })).toBeNull();
  });

  it('takes the same IMDb id wherever it is in the list', () => {
    const list = [jw('Other'), jw('Interstellar', { imdbId: 'tt0816692', tmdbId: '157336', year: 2014 })];
    expect(pickJustWatchMatch(list, { title: 'Interstellar', imdbId: 'TT0816692' })?.tmdbId).toBe('157336');
  });

  it('takes the same title when nothing known disagrees', () => {
    const list = [jw('Behzat Ç.: An Ankara Detective Story', { type: 'SHOW', year: 2010, tmdbId: '1' })];
    expect(pickJustWatchMatch(list, { title: 'Behzat Ç: An Ankara Detective Story', year: '2010–2019', mediaType: 'tv' })?.tmdbId).toBe('1');
  });

  it('refuses a same-named title with another IMDb id, year or kind', () => {
    const remake = jw('Dune', { year: 2021, imdbId: 'tt1160419', tmdbId: '438631' });
    expect(pickJustWatchMatch([remake], { title: 'Dune', imdbId: 'tt0087182' })).toBeNull();
    expect(pickJustWatchMatch([remake], { title: 'Dune', year: 1984 })).toBeNull();
    expect(pickJustWatchMatch([remake], { title: 'Dune', mediaType: 'tv' })).toBeNull();
    expect(pickJustWatchMatch([remake], { title: 'Dune', year: 2020, mediaType: 'movie' })?.tmdbId).toBe('438631');
  });

  it('copes with an empty list', () => {
    expect(pickJustWatchMatch(undefined, { title: 'x' })).toBeNull();
    expect(pickJustWatchMatch([], { title: 'x' })).toBeNull();
  });
});

describe('normalizeTitle', () => {
  it('ignores case, accents and punctuation', () => {
    expect(normalizeTitle('Behzat Ç.: An  Ankara')).toBe('behzat c an ankara');
    expect(normalizeTitle('Fast & Furious')).toBe('fast and furious');
  });
});
