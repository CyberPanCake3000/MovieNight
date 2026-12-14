import { useMutation } from '@tanstack/react-query';
import { apiRequest } from './client';
import type { Tag, WatchItem } from './watchlist';

export type TimeLimit = 90 | 120 | null;

export interface MoviePick {
  item: WatchItem;
  matchedTags: Tag[];
}

export interface PickResponse {
  picks: MoviePick[];
  unwatched: number;
  fitting: number;
}

export interface PickRequest {
  circleId: string;
  moods: string[];
  maxRuntime: TimeLimit;
  exclude: string[];
  count?: number;
}

export function usePickMovies() {
  return useMutation({
    mutationFn: ({ circleId, ...body }: PickRequest) =>
      apiRequest<PickResponse>(`/circles/${circleId}/picks`, { method: 'POST', body }),
  });
}
