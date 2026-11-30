import { useState, useEffect, useRef, useCallback } from 'react';
import type { SearchResult } from '../types/api';
import { searchTitles } from '../lib/imdbotApi';

/** Recent answers, so Back to a results page shows them at once (and keeps its scroll) */
const cache = new Map<string, SearchResult[]>();
const CACHE_MAX = 24;

function remember(q: string, r: SearchResult[]) {
  cache.delete(q);
  cache.set(q, r);
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value!);
}

export function useIMDbSearch(debounceMs = 200) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  /** The query the shown results belong to */
  const [resultsFor, setResultsFor] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const search = useCallback(async (searchQuery: string) => {
    if (!searchQuery.trim()) {
      setResults([]);
      setResultsFor('');
      setLoading(false);
      return;
    }
    const hit = cache.get(searchQuery.trim());
    if (hit) {
      setResults(hit);
      setResultsFor(searchQuery);
      setError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    if (abortRef.current) {
      abortRef.current.abort();
    }
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const signal = ctrl.signal;
      const data = await searchTitles(searchQuery, signal);
      if (signal.aborted) return;
      if (data.length) remember(searchQuery.trim(), data);
      setResults(data);
      setResultsFor(searchQuery);
    } catch (err) {
      if (err instanceof Error && err.name !== 'AbortError') {
        setError('Failed to search. Please try again.');
        setResults([]);
        setResultsFor(searchQuery);
      }
    } finally {
      // A newer search owns the spinner now
      if (abortRef.current === ctrl) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    // A remembered answer needs no wait
    debounceRef.current = setTimeout(() => {
      search(query);
    }, cache.has(query.trim()) ? 0 : debounceMs);

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, [query, debounceMs, search]);

  const clear = useCallback(() => {
    setQuery('');
    setResults([]);
    setResultsFor('');
    setLoading(false);
    setError(null);
  }, []);

  return {
    query,
    setQuery,
    results,
    resultsFor,
    loading,
    error,
    clear,
    search,
  };
}

/** Results already known for a query, to draw them before the hook catches up */
export function peekSearch(q: string): SearchResult[] | undefined {
  return cache.get(q.trim());
}
