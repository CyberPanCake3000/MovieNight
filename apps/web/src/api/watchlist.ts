import { useQuery } from '@tanstack/react-query';
import { apiRequest } from './client';

export interface Tag {
  id: string;
  slug: string;
  label: string;
  custom: boolean;
}

export interface WatchItem {
  id: string;
  circleId: string;
  status: 'to_watch' | 'watched';
  note: string | null;
  addedAt: string;
  watchedAt: string | null;
  addedBy: { id: string; name: string } | null;
  movie: {
    tmdbId: number;
    title: string;
    releaseYear: number | null;
    runtimeMin: number | null;
    genres: string[];
    posterPath: string | null;
    tmdbRating: number | null;
  };
  tags: Tag[];
}

export function useWatchlist(circleId: string | undefined) {
  return useQuery({
    queryKey: ['watchlist', circleId],
    queryFn: ({ signal }) =>
      apiRequest<WatchItem[]>(`/circles/${String(circleId)}/watchlist`, { signal }),
    enabled: circleId !== undefined,
  });
}
