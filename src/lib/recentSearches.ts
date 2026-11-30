/** The last few searches that found something, newest first (this device only). */
const KEY = 'kinelle_recent_searches';
const MAX = 8;

export function loadRecentSearches(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, MAX) : [];
  } catch {
    return [];
  }
}

export function rememberSearch(q: string): void {
  const query = q.trim();
  if (!query) return;
  try {
    const list = [query, ...loadRecentSearches().filter((x) => x.toLowerCase() !== query.toLowerCase())].slice(0, MAX);
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // not kept
  }
}

export function clearRecentSearches(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // nothing to clear
  }
}
