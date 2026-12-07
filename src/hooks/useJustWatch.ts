import { useState, useCallback } from 'react';
import type { JustWatchTitle, JustWatchResponse } from '../types/api';
import { getStreamingInfo } from '../lib/imdbotApi';
import { pickJustWatchMatch, type MatchWanted } from '../lib/justwatchMatch';

export function useJustWatch() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentTitle, setCurrentTitle] = useState<JustWatchTitle | null>(null);

  const fetchStreamingInfo = useCallback(
    async (title: string, imdbId?: string, hints?: Pick<MatchWanted, 'year' | 'mediaType'>): Promise<JustWatchTitle | null> => {
      if (!title.trim()) return null;

      setLoading(true);
      setError(null);

      try {
        const data: JustWatchResponse = await getStreamingInfo(title);

        if (!data.ok || !data.description || data.description.length === 0) {
          setError('No streaming info found');
          setCurrentTitle(null);
          return null;
        }

        // Only the same title: never another one that happened to come first
        const selected = pickJustWatchMatch(data.description, { title, imdbId, ...hints });
        if (!selected) {
          setError('No streaming info found');
          setCurrentTitle(null);
          return null;
        }

        setCurrentTitle(selected);
        return selected;
      } catch {
        setError('Failed to fetch streaming info');
        setCurrentTitle(null);
        return null;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const getTmdbId = useCallback(async (title: string, imdbId?: string): Promise<string | null> => {
    const info = await fetchStreamingInfo(title, imdbId);
    return info?.tmdbId || null;
  }, [fetchStreamingInfo]);

  const getStreamingOffers = useCallback((title: JustWatchTitle | null) => {
    if (!title || !title.offers) return { subscription: [], rent: [], buy: [] };

    return {
      subscription: title.offers.filter((o) => o.type.includes('FLATRATE')),
      rent: title.offers.filter((o) => o.type.includes('RENT')),
      buy: title.offers.filter((o) => o.type.includes('BUY')),
    };
  }, []);

  return {
    loading,
    error,
    currentTitle,
    fetchStreamingInfo,
    getTmdbId,
    getStreamingOffers,
  };
}
