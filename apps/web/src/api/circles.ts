import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from './client';

export interface CircleMember {
  id: string;
  name: string;
  avatarColor: string;
  role: 'owner' | 'member';
}

export interface Circle {
  id: string;
  name: string;
  kind: 'personal' | 'shared';
  role: 'owner' | 'member';
  memberCount: number;
  members: CircleMember[];
  movieCount: number;
  watchedCount: number;
}

export function useCircles() {
  return useQuery({
    queryKey: ['circles'],
    queryFn: ({ signal }) => apiRequest<Circle[]>('/circles', { signal }),
  });
}

export function useCreateCircle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) =>
      apiRequest<Circle>('/circles', { method: 'POST', body: { name } }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['circles'] });
    },
  });
}

export function useInviteToCircle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ circleId, email }: { circleId: string; email: string }) =>
      apiRequest<CircleMember>(`/circles/${circleId}/members`, {
        method: 'POST',
        body: { email },
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['circles'] });
    },
  });
}

export function useLeaveCircle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (circleId: string) =>
      apiRequest<undefined>(`/circles/${circleId}/members/me`, { method: 'DELETE' }),
    onSuccess: async (_, circleId) => {
      queryClient.removeQueries({ queryKey: ['watchlist', circleId] });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['circles'] }),
        queryClient.invalidateQueries({ queryKey: ['feed'] }),
      ]);
    },
  });
}
