import type { JustWatchTitle } from '../types/api';

/** What the app already knows about a search result. */
export interface MatchWanted {
  title: string;
  imdbId?: string;
  /** A year, or text that starts with one ("2010–2015") */
  year?: number | string | null;
  mediaType?: 'movie' | 'tv';
}

/** Lower case, no accents or punctuation, single spaces: "Behzat Ç:" → "behzat c". */
export function normalizeTitle(title: string): string {
  return title
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function yearOf(year: MatchWanted['year']): number | null {
  if (typeof year === 'number') return Number.isFinite(year) ? year : null;
  const m = typeof year === 'string' ? year.match(/\d{4}/) : null;
  return m ? Number(m[0]) : null;
}

/**
 * The JustWatch entry that is the same title as the search result, or null.
 *
 * JustWatch is searched by title text, so its list can hold only other titles
 * (searching "Jan Dara" returns "Dara-san of Reiwa" first). Taking whatever
 * came first gave a result another title's type, rating, TMDB id and IMDb id,
 * so the card opened the wrong detail page. Only these count:
 *  1. the same IMDb id;
 *  2. the same title (ignoring case and punctuation), when nothing known
 *     disagrees: no other IMDb id, a year within one, the same kind.
 */
export function pickJustWatchMatch(items: JustWatchTitle[] | undefined, want: MatchWanted): JustWatchTitle | null {
  if (!items?.length) return null;
  const imdb = want.imdbId?.trim().toLowerCase();
  if (imdb) {
    const same = items.find((item) => item.imdbId?.toLowerCase() === imdb);
    if (same) return same;
  }
  const title = normalizeTitle(want.title);
  if (!title) return null;
  const year = yearOf(want.year);
  const kind = want.mediaType === 'tv' ? 'SHOW' : want.mediaType === 'movie' ? 'MOVIE' : null;
  return (
    items.find((item) => {
      if (normalizeTitle(item.title || '') !== title) return false;
      if (imdb && item.imdbId && item.imdbId.toLowerCase() !== imdb) return false;
      if (year !== null && item.year && Math.abs(item.year - year) > 1) return false;
      if (kind && item.type && item.type !== kind) return false;
      return true;
    }) ?? null
  );
}
