import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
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

export const PAGE_SIZE = 30;

export interface WatchlistFilters {
  status: 'all' | 'to_watch' | 'watched';
  addedBy: string;
  sort: 'newest' | 'oldest';
}

export interface WatchlistPage {
  items: WatchItem[];
  nextCursor: string | null;
  matching: number;
  summary: {
    total: number;
    watched: number;
    addedBy: { id: string; name: string }[];
  };
}

function watchlistPath(circleId: string, filters: WatchlistFilters, cursor: string | null) {
  const params = new URLSearchParams({ sort: filters.sort, limit: String(PAGE_SIZE) });
  if (filters.status !== 'all') params.set('status', filters.status);
  if (filters.addedBy) params.set('addedBy', filters.addedBy);
  if (cursor) params.set('cursor', cursor);
  return `/circles/${circleId}/watchlist?${params.toString()}`;
}

export function useWatchlist(circleId: string, filters: WatchlistFilters) {
  return useInfiniteQuery({
    queryKey: ['watchlist', circleId, filters],
    queryFn: ({ pageParam, signal }) =>
      apiRequest<WatchlistPage>(watchlistPath(circleId, filters, pageParam), { signal }),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    placeholderData: keepPreviousData,
  });
}

type WatchlistData = InfiniteData<WatchlistPage, string | null>;

function updateItem(data: WatchlistData | undefined, itemId: string, patch: Partial<WatchItem>) {
  if (!data) return data;
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      items: page.items.map((item) => (item.id === itemId ? { ...item, ...patch } : item)),
    })),
  };
}

export function useSetWatched(circleId: string) {
  const queryClient = useQueryClient();
  const prefix = ['watchlist', circleId];

  return useMutation({
    mutationFn: ({ itemId, watched }: { itemId: string; watched: boolean }) =>
      apiRequest<WatchItem>(`/watch-items/${itemId}`, {
        method: 'PATCH',
        body: { status: watched ? 'watched' : 'to_watch' },
      }),
    onMutate: async ({ itemId, watched }) => {
      await queryClient.cancelQueries({ queryKey: prefix });
      const previous = queryClient.getQueriesData<WatchlistData>({ queryKey: prefix });
      queryClient.setQueriesData<WatchlistData>({ queryKey: prefix }, (data) =>
        updateItem(data, itemId, {
          status: watched ? 'watched' : 'to_watch',
          watchedAt: watched ? new Date().toISOString() : null,
        }),
      );
      return { previous };
    },
    onError: (_error, _variables, context) => {
      for (const [key, data] of context?.previous ?? []) queryClient.setQueryData(key, data);
    },
    onSuccess: (updated) => {
      queryClient.setQueriesData<WatchlistData>({ queryKey: prefix }, (data) =>
        updateItem(data, updated.id, updated),
      );
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: prefix }),
  });
}

export function useUpdateTags(circleId: string) {
  const queryClient = useQueryClient();
  const prefix = ['watchlist', circleId];

  return useMutation({
    mutationFn: ({ itemId, tags }: { itemId: string; tags: string[] }) =>
      apiRequest<WatchItem>(`/watch-items/${itemId}`, { method: 'PATCH', body: { tags } }),
    onSuccess: async (updated) => {
      queryClient.setQueriesData<WatchlistData>({ queryKey: prefix }, (data) =>
        updateItem(data, updated.id, updated),
      );
      await queryClient.invalidateQueries({ queryKey: ['tags', circleId] });
    },
  });
}

export function useCircleTags(circleId: string) {
  return useQuery({
    queryKey: ['tags', circleId],
    queryFn: ({ signal }) => apiRequest<Tag[]>(`/circles/${circleId}/tags`, { signal }),
    staleTime: 5 * 60_000,
  });
}

export function useAddToWatchlist(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { tmdbId: number; tags: string[] }) =>
      apiRequest<WatchItem>(`/circles/${circleId}/watchlist`, { method: 'POST', body: input }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['watchlist', circleId] }),
        queryClient.invalidateQueries({ queryKey: ['tags', circleId] }),
      ]);
    },
  });
}
