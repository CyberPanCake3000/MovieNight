import { useQuery } from '@tanstack/react-query';
import { apiRequest } from './client';

export interface Circle {
  id: string;
  name: string;
  kind: 'personal' | 'shared';
  role: 'owner' | 'member';
  memberCount: number;
}

export function useCircles() {
  return useQuery({
    queryKey: ['circles'],
    queryFn: ({ signal }) => apiRequest<Circle[]>('/circles', { signal }),
  });
}
