import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiRequest } from './client';

export interface MovieSearchResult {
  tmdbId: number;
  title: string;
  releaseYear: number | null;
  genres: string[];
  posterPath: string | null;
  overview: string | null;
  tmdbRating: number | null;
  inList: boolean;
}

export function useMovieSearch(query: string, circleId: string) {
  const q = query.trim();
  return useQuery({
    queryKey: ['movies', 'search', circleId, q],
    queryFn: ({ signal }) =>
      apiRequest<{ source: 'tmdb' | 'local'; results: MovieSearchResult[] }>(
        `/movies/search?${new URLSearchParams({ q, circleId }).toString()}`,
        { signal },
      ),
    enabled: q.length >= 2,
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
    select: (data) => data.results,
  });
}
