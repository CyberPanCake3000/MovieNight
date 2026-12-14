import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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

export function useSetWatched(circleId: string) {
  const queryClient = useQueryClient();
  const key = ['watchlist', circleId];

  return useMutation({
    mutationFn: ({ itemId, watched }: { itemId: string; watched: boolean }) =>
      apiRequest<WatchItem>(`/watch-items/${itemId}`, {
        method: 'PATCH',
        body: { status: watched ? 'watched' : 'to_watch' },
      }),
    onMutate: async ({ itemId, watched }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<WatchItem[]>(key);
      queryClient.setQueryData<WatchItem[]>(key, (items) =>
        items?.map((item) =>
          item.id === itemId
            ? {
                ...item,
                status: watched ? 'watched' : 'to_watch',
                watchedAt: watched ? new Date().toISOString() : null,
              }
            : item,
        ),
      );
      return { previous };
    },
    onError: (_error, _variables, context) => {
      queryClient.setQueryData(key, context?.previous);
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<WatchItem[]>(key, (items) =>
        items?.map((item) => (item.id === updated.id ? updated : item)),
      );
    },
  });
}
