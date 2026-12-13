import { useQuery } from '@tanstack/react-query';
import { apiRequest } from './client';

export interface CommunityFavorite {
  tmdbId: number;
  title: string;
  releaseYear: number | null;
  genres: string[];
  posterPath: string | null;
  averageRating: number;
  reviewCount: number;
}

export function useCommunityFavorites(limit = 8) {
  return useQuery({
    queryKey: ['public', 'favorites', limit],
    queryFn: ({ signal }) =>
      apiRequest<{ movies: CommunityFavorite[] }>(`/public/favorites?limit=${limit}`, { signal }),
    select: (data) => data.movies,
  });
}

export interface PublicMovie {
  tmdbId: number;
  title: string;
  releaseYear: number | null;
  runtimeMin: number | null;
  genres: string[];
  posterPath: string | null;
  overview: string | null;
  tmdbRating: number | null;
  community: { averageRating: number | null; reviewCount: number };
}

export function usePublicMovie(tmdbId: number | null) {
  return useQuery({
    queryKey: ['public', 'movie', tmdbId],
    queryFn: ({ signal }) =>
      apiRequest<PublicMovie>(`/public/movies/${String(tmdbId)}`, { signal }),
    enabled: tmdbId !== null,
    staleTime: 5 * 60_000,
  });
}
