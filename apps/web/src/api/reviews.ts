import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest, isApiError } from './client';

export interface MyReview {
  rating: number;
  comment: string | null;
  circleIds: string[];
}

export function useMyReview(tmdbId: number) {
  return useQuery({
    queryKey: ['my-review', tmdbId],
    queryFn: async ({ signal }) => {
      try {
        return await apiRequest<MyReview>(`/reviews/mine/${String(tmdbId)}`, { signal });
      } catch (error) {
        if (isApiError(error, 404)) return null;
        throw error;
      }
    },
  });
}

export function useSaveReview(tmdbId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (review: MyReview) =>
      apiRequest<MyReview>(`/reviews/mine/${String(tmdbId)}`, { method: 'PUT', body: review }),
    onSuccess: async (saved) => {
      queryClient.setQueryData(['my-review', tmdbId], saved);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['feed'] }),
        queryClient.invalidateQueries({ queryKey: ['public'] }),
        queryClient.invalidateQueries({ queryKey: ['watchlist'] }),
      ]);
    },
  });
}
