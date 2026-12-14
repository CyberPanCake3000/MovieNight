import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { apiRequest } from './client';
import type { WatchItem } from './watchlist';

export interface FreshItem extends WatchItem {
  circleName: string;
}

export interface SharedReview {
  id: string;
  rating: number;
  comment: string | null;
  sharedAt: string;
  author: { id: string; name: string; avatarColor: string };
  circles?: { id: string; name: string }[];
  movie: { tmdbId: number; title: string; releaseYear: number | null; posterPath: string | null };
}

export interface Feed {
  fresh: FreshItem[];
  shared: SharedReview[];
}

export function useFeed() {
  return useQuery({
    queryKey: ['feed'],
    queryFn: ({ signal }) => apiRequest<Feed>('/feed', { signal }),
  });
}

export interface CircleReviewsPage {
  items: SharedReview[];
  nextCursor: string | null;
  total: number;
}

export function useCircleReviews(circleId: string) {
  return useInfiniteQuery({
    queryKey: ['circle-reviews', circleId],
    queryFn: ({ pageParam, signal }) =>
      apiRequest<CircleReviewsPage>(
        `/circles/${circleId}/reviews?limit=20${pageParam ? `&cursor=${pageParam}` : ''}`,
        { signal },
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    enabled: circleId !== '',
  });
}
