import { vi } from 'vitest';
import type { User } from '../auth/api';

export const alex: User = {
  id: '00000000-0000-4000-8000-000000000001',
  email: 'alex@movienight.test',
  name: 'Alex',
  avatarColor: '#1d4ed8',
};

export const PASSWORD = 'movienight-demo';

export const spiritedAwayDetails = {
  tmdbId: 129,
  title: 'Spirited Away',
  releaseYear: 2001,
  runtimeMin: 125,
  genres: ['Animation', 'Family', 'Fantasy'],
  posterPath: null,
  overview: 'A girl wanders into a world of spirits.',
  tmdbRating: 8.5,
  community: { averageRating: 4.7, reviewCount: 3 },
};

export const favorites = [
  {
    tmdbId: 129,
    title: 'Spirited Away',
    releaseYear: 2001,
    genres: ['Animation', 'Family', 'Fantasy'],
    posterPath: null,
    averageRating: 4.7,
    reviewCount: 3,
  },
  {
    tmdbId: 289,
    title: 'Casablanca',
    releaseYear: 1943,
    genres: ['Drama', 'Romance'],
    posterPath: null,
    averageRating: 4.5,
    reviewCount: 1,
  },
];

export const circles = [
  { id: 'c-personal', name: 'Just me', kind: 'personal', role: 'owner', memberCount: 1 },
  { id: 'c-sam', name: 'Movie nights with Sam', kind: 'shared', role: 'owner', memberCount: 2 },
];

function watchItem(
  id: string,
  title: string,
  status: 'to_watch' | 'watched',
  tags: string[],
  addedBy: string,
  addedAt: string,
) {
  return {
    id,
    circleId: 'c-sam',
    status,
    note: null,
    addedAt,
    watchedAt: status === 'watched' ? '2026-12-05T22:00:00.000Z' : null,
    addedBy: { id: `u-${addedBy}`, name: addedBy },
    movie: {
      tmdbId: id === 'w-1' ? 129 : 1000 + id.length,
      title,
      releaseYear: 2001,
      runtimeMin: 120,
      genres: ['Drama'],
      posterPath: null,
      tmdbRating: 7.5,
    },
    tags: tags.map((label) => ({
      id: `t-${label}`,
      slug: label.toLowerCase(),
      label,
      custom: false,
    })),
  };
}

export const watchlists: Record<string, unknown[]> = {
  'c-personal': [],
  'c-sam': [
    watchItem(
      'w-1',
      'Spirited Away',
      'to_watch',
      ['Cozy', 'Feel-good'],
      'Sam',
      '2026-12-03T20:00:00.000Z',
    ),
    watchItem('w-22', 'Casablanca', 'watched', ['Date night'], 'Alex', '2026-11-20T20:00:00.000Z'),
    watchItem('w-333', 'Arrival', 'to_watch', [], 'Alex', '2026-12-10T20:00:00.000Z'),
  ],
};

export const searchCatalog = [
  {
    tmdbId: 129,
    title: 'Spirited Away',
    releaseYear: 2001,
    genres: ['Animation'],
    posterPath: null,
    overview: null,
    tmdbRating: 8.5,
  },
  {
    tmdbId: 4935,
    title: 'Howl’s Moving Castle',
    releaseYear: 2004,
    genres: ['Animation', 'Fantasy'],
    posterPath: null,
    overview: null,
    tmdbRating: 8.4,
  },
];

export const circleTags = [
  { id: 't-cozy', slug: 'cozy', label: 'Cozy', custom: false },
  { id: 't-dark', slug: 'dark', label: 'Dark', custom: false },
];

export interface FakeApi {
  loggedIn: boolean;
  serverDown: boolean;
  requests: { method: string; path: string; body: unknown }[];
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export function installFakeApi(initial: Partial<FakeApi> = {}): FakeApi {
  const state: FakeApi = { loggedIn: false, serverDown: false, requests: [], ...initial };

  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = input instanceof Request ? input.url : input.toString();
      const path = url.replace(/^\/api/, '');
      const method = init?.method ?? 'GET';
      const body: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
      state.requests.push({ method, path, body });

      if (state.serverDown) return Promise.resolve(json(503, { error: 'unavailable' }));

      if (method === 'GET' && path === '/auth/me') {
        return Promise.resolve(
          state.loggedIn ? json(200, alex) : json(401, { error: 'unauthorized' }),
        );
      }
      if (method === 'POST' && path === '/auth/login') {
        const { email, password } = body as { email: string; password: string };
        if (email.toLowerCase() === alex.email && password === PASSWORD) {
          state.loggedIn = true;
          return Promise.resolve(json(200, alex));
        }
        return Promise.resolve(json(401, { error: 'invalid_credentials' }));
      }
      if (method === 'GET' && path.startsWith('/movies/search?q=')) {
        const q = decodeURIComponent(path.slice('/movies/search?q='.length)).toLowerCase();
        const results = searchCatalog.filter((movie) => movie.title.toLowerCase().includes(q));
        return Promise.resolve(json(200, { source: 'local', results }));
      }
      if (method === 'GET' && /^\/circles\/[^/]+\/tags$/.test(path)) {
        return Promise.resolve(json(200, circleTags));
      }
      const addMatch = /^\/circles\/([^/]+)\/watchlist$/.exec(path);
      if (method === 'POST' && addMatch?.[1]) {
        const { tmdbId, tags } = body as { tmdbId: number; tags: string[] };
        const movie = searchCatalog.find((m) => m.tmdbId === tmdbId);
        if (!movie) return Promise.resolve(json(404, { error: 'movie_not_found' }));
        return Promise.resolve(
          json(201, {
            id: `w-new-${String(tmdbId)}`,
            circleId: addMatch[1],
            status: 'to_watch',
            note: null,
            addedAt: '2026-12-14T21:00:00.000Z',
            watchedAt: null,
            addedBy: { id: alex.id, name: alex.name },
            movie: { ...movie, runtimeMin: 119 },
            tags: tags.map((label) => ({
              id: `t-${label}`,
              slug: label.toLowerCase(),
              label,
              custom: false,
            })),
          }),
        );
      }
      if (method === 'GET' && path === '/circles') {
        return Promise.resolve(json(200, circles));
      }
      const watchlistMatch = /^\/circles\/([^/]+)\/watchlist$/.exec(path);
      if (method === 'GET' && watchlistMatch?.[1]) {
        const items = watchlists[watchlistMatch[1]];
        return Promise.resolve(items ? json(200, items) : json(404, { error: 'circle_not_found' }));
      }
      const itemMatch = /^\/watch-items\/([^/]+)$/.exec(path);
      if (method === 'PATCH' && itemMatch?.[1]) {
        const { status } = body as { status: 'to_watch' | 'watched' };
        for (const items of Object.values(watchlists) as { id: string }[][]) {
          const found = items.find((item) => item.id === itemMatch[1]);
          if (found) {
            return Promise.resolve(
              json(200, {
                ...found,
                status,
                watchedAt: status === 'watched' ? '2026-12-14T21:00:00.000Z' : null,
              }),
            );
          }
        }
        return Promise.resolve(json(404, { error: 'watch_item_not_found' }));
      }
      if (method === 'GET' && path === '/public/movies/289') {
        return Promise.resolve(json(503, { error: 'unavailable' }));
      }
      if (method === 'GET' && path === '/public/movies/129') {
        return Promise.resolve(json(200, spiritedAwayDetails));
      }
      if (method === 'GET' && path.startsWith('/public/favorites')) {
        return Promise.resolve(json(200, { movies: favorites }));
      }
      if (method === 'POST' && path === '/auth/logout') {
        state.loggedIn = false;
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      return Promise.resolve(json(404, { error: 'not_found' }));
    }),
  );

  return state;
}
