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
}

export function useMovieSearch(query: string) {
  const q = query.trim();
  return useQuery({
    queryKey: ['movies', 'search', q],
    queryFn: ({ signal }) =>
      apiRequest<{ source: 'tmdb' | 'local'; results: MovieSearchResult[] }>(
        `/movies/search?q=${encodeURIComponent(q)}`,
        { signal },
      ),
    enabled: q.length >= 2,
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
    select: (data) => data.results,
  });
}
