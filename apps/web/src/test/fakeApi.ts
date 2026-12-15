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

const me = { id: alex.id, name: 'Alex', avatarColor: '#1d4ed8', role: 'owner' };
const samMember = { id: 'u-sam', name: 'Sam', avatarColor: '#b91c1c', role: 'member' };

export const people = [
  { id: 'u-priya', name: 'Priya', email: 'priya@movienight.test', avatarColor: '#7c3aed' },
  { id: 'u-sam', name: 'Sam', email: 'sam@movienight.test', avatarColor: '#b91c1c' },
];

export const circles = [
  {
    id: 'c-personal',
    name: 'Just me',
    kind: 'personal',
    role: 'owner',
    memberCount: 1,
    members: [me],
    movieCount: 0,
    watchedCount: 0,
  },
  {
    id: 'c-sam',
    name: 'Movie nights with Sam',
    kind: 'shared',
    role: 'owner',
    memberCount: 2,
    members: [me, samMember],
    movieCount: 3,
    watchedCount: 1,
  },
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
    myRating: null as number | null,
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

type FakeWatchItem = ReturnType<typeof watchItem>;

export const watchlists: Record<string, FakeWatchItem[]> = {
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
  watchlists: Record<string, FakeWatchItem[]>;
  circles: typeof circles;
  shared: typeof sharedReviews;
  myReviews: Record<number, { rating: number; comment: string | null; circleIds: string[] }>;
  failing: string[];
}

export const sharedReviews = [
  {
    id: 'r-1',
    rating: 4,
    comment: 'Cried twice, would cry again.',
    sharedAt: '2026-12-10T19:00:00.000Z',
    author: { id: 'u-sam', name: 'Sam', avatarColor: '#b91c1c' },
    circles: [{ id: 'c-sam', name: 'Movie nights with Sam' }],
    movie: { tmdbId: 129, title: 'Spirited Away', releaseYear: 2001, posterPath: null },
  },
];

function listPage(items: FakeWatchItem[], params: URLSearchParams) {
  const status = params.get('status');
  const addedBy = params.get('addedBy');
  const sort = params.get('sort') ?? 'newest';
  const limit = Number(params.get('limit') ?? '30');
  const cursor = params.get('cursor');

  const matching = items
    .filter((item) => !status || item.status === status)
    .filter((item) => !addedBy || item.addedBy.id === addedBy)
    .sort((a, b) => {
      const diff = a.addedAt.localeCompare(b.addedAt) || a.id.localeCompare(b.id);
      return sort === 'newest' ? -diff : diff;
    });
  const start = cursor ? matching.findIndex((item) => item.id === atob(cursor)) + 1 : 0;
  const page = matching.slice(start, start + limit);
  const last = page.at(-1);
  const adders = new Map(items.map((item) => [item.addedBy.id, item.addedBy.name]));

  return {
    items: page,
    nextCursor: start + limit < matching.length && last ? btoa(last.id) : null,
    matching: matching.length,
    summary: {
      total: items.length,
      watched: items.filter((item) => item.status === 'watched').length,
      addedBy: [...adders]
        .map(([id, name]) => ({ id, name }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    },
  };
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export function installFakeApi(initial: Partial<FakeApi> = {}): FakeApi {
  const state: FakeApi = {
    loggedIn: false,
    serverDown: false,
    requests: [],
    watchlists: structuredClone(watchlists),
    circles: structuredClone(circles),
    shared: structuredClone(sharedReviews),
    myReviews: {},
    failing: [],
    ...initial,
  };

  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = input instanceof Request ? input.url : input.toString();
      const path = url.replace(/^\/api/, '');
      const method = init?.method ?? 'GET';
      const body: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
      state.requests.push({ method, path, body });

      if (state.serverDown || state.failing.includes(`${method} ${path}`)) {
        return Promise.resolve(json(503, { error: 'unavailable' }));
      }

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
      if (method === 'POST' && path === '/auth/register') {
        const { name, email } = body as { name: string; email: string };
        if (email.toLowerCase() === alex.email) {
          return Promise.resolve(json(409, { error: 'email_taken' }));
        }
        state.loggedIn = true;
        return Promise.resolve(json(201, { ...alex, name, email }));
      }
      const [route = '', queryString = ''] = path.split('?');
      const params = new URLSearchParams(queryString);

      if (method === 'GET' && route === '/movies/search') {
        const q = (params.get('q') ?? '').toLowerCase();
        const inCircle = state.watchlists[params.get('circleId') ?? ''] ?? [];
        const results = searchCatalog
          .filter((movie) => movie.title.toLowerCase().includes(q))
          .map((movie) => ({
            ...movie,
            inList: inCircle.some((item) => item.movie.tmdbId === movie.tmdbId),
          }));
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
        const added: FakeWatchItem = {
          id: `w-new-${String(tmdbId)}`,
          circleId: addMatch[1],
          status: 'to_watch',
          note: null,
          addedAt: '2026-12-14T21:00:00.000Z',
          myRating: null,
          watchedAt: null,
          addedBy: { id: alex.id, name: alex.name },
          movie: { ...movie, runtimeMin: 119 },
          tags: tags.map((label) => ({
            id: `t-${label}`,
            slug: label.toLowerCase(),
            label,
            custom: false,
          })),
        };
        (state.watchlists[addMatch[1]] ??= []).push(added);
        return Promise.resolve(json(201, added));
      }
      const reviewMatch = /^\/reviews\/mine\/(\d+)$/.exec(route);
      if (reviewMatch?.[1]) {
        const tmdbId = Number(reviewMatch[1]);
        if (method === 'PUT') {
          state.myReviews[tmdbId] = body as FakeApi['myReviews'][number];
          for (const items of Object.values(state.watchlists)) {
            for (const item of items) {
              if (item.movie.tmdbId === tmdbId) {
                item.myRating = (body as { rating: number }).rating;
              }
            }
          }
          return Promise.resolve(json(200, body));
        }
        const review = state.myReviews[tmdbId];
        return Promise.resolve(
          review ? json(200, review) : json(404, { error: 'review_not_found' }),
        );
      }
      const circleReviewsMatch = /^\/circles\/([^/]+)\/reviews$/.exec(route);
      if (method === 'GET' && circleReviewsMatch?.[1]) {
        const all = state.shared.filter((review) =>
          review.circles.some((circle) => circle.id === circleReviewsMatch[1]),
        );
        const params = new URLSearchParams(queryString);
        const limit = Number(params.get('limit') ?? '20');
        const cursor = params.get('cursor');
        const start = cursor ? all.findIndex((review) => review.id === cursor) + 1 : 0;
        const items = all.slice(start, start + limit).map(({ circles: _, ...rest }) => rest);
        const last = items.at(-1);
        return Promise.resolve(
          json(200, {
            items,
            nextCursor: start + limit < all.length && last ? last.id : null,
            total: all.length,
          }),
        );
      }
      if (method === 'GET' && path === '/feed') {
        const fresh = Object.entries(state.watchlists)
          .flatMap(([circleId, items]) =>
            items
              .filter((item) => item.status === 'to_watch')
              .map((item) => ({
                ...item,
                circleName:
                  state.circles.find((circle) => circle.id === circleId)?.name ?? circleId,
              })),
          )
          .sort((a, b) => b.addedAt.localeCompare(a.addedAt));
        return Promise.resolve(json(200, { fresh, shared: state.shared }));
      }
      if (method === 'GET' && path === '/circles') {
        return Promise.resolve(json(200, state.circles));
      }
      if (method === 'POST' && path === '/circles') {
        const { name } = body as { name: string };
        const created = {
          id: `c-${String(state.circles.length + 1)}`,
          name,
          kind: 'shared',
          role: 'owner',
          memberCount: 1,
          members: [me],
          movieCount: 0,
          watchedCount: 0,
        };
        state.circles.push(created);
        return Promise.resolve(json(201, created));
      }
      const membersMatch = /^\/circles\/([^/]+)\/members(\/me)?$/.exec(route);
      const memberCircle = state.circles.find((circle) => circle.id === membersMatch?.[1]);
      if (membersMatch && !memberCircle) {
        return Promise.resolve(json(404, { error: 'circle_not_found' }));
      }
      if (method === 'POST' && memberCircle && !membersMatch?.[2]) {
        const { email } = body as { email: string };
        const person = people.find((candidate) => candidate.email === email.toLowerCase());
        if (!person) return Promise.resolve(json(404, { error: 'user_not_found' }));
        if (memberCircle.members.some((member) => member.id === person.id)) {
          return Promise.resolve(json(409, { error: 'already_member' }));
        }
        const member = { ...person, role: 'member' };
        memberCircle.members.push(member);
        memberCircle.memberCount += 1;
        return Promise.resolve(json(201, member));
      }
      if (method === 'DELETE' && memberCircle && membersMatch?.[2]) {
        state.circles = state.circles.filter((circle) => circle !== memberCircle);
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      const picksMatch = /^\/circles\/([^/]+)\/picks$/.exec(route);
      if (method === 'POST' && picksMatch?.[1]) {
        const {
          moods,
          maxRuntime,
          exclude,
          count = 3,
        } = body as {
          moods: string[];
          maxRuntime: number | null;
          exclude: string[];
          count?: number;
        };
        const unwatched = (state.watchlists[picksMatch[1]] ?? []).filter(
          (item) => item.status === 'to_watch',
        );
        const fitting = unwatched.filter(
          (item) => maxRuntime === null || item.movie.runtimeMin <= maxRuntime,
        );
        const picks = fitting
          .filter((item) => !exclude.includes(item.id))
          .slice(0, count)
          .map((item) => ({
            item,
            matchedTags: item.tags.filter((tag) => moods.includes(tag.slug)),
          }));
        return Promise.resolve(
          json(200, { picks, unwatched: unwatched.length, fitting: fitting.length }),
        );
      }
      const watchlistMatch = /^\/circles\/([^/]+)\/watchlist$/.exec(route);
      if (method === 'GET' && watchlistMatch?.[1]) {
        const items = state.watchlists[watchlistMatch[1]];
        return Promise.resolve(
          items ? json(200, listPage(items, params)) : json(404, { error: 'circle_not_found' }),
        );
      }
      const itemMatch = /^\/watch-items\/([^/]+)$/.exec(route);
      if (method === 'DELETE' && itemMatch?.[1]) {
        for (const items of Object.values(state.watchlists)) {
          const index = items.findIndex((item) => item.id === itemMatch[1]);
          if (index >= 0) {
            items.splice(index, 1);
            return Promise.resolve(new Response(null, { status: 204 }));
          }
        }
        return Promise.resolve(json(404, { error: 'watch_item_not_found' }));
      }
      if (method === 'PATCH' && itemMatch?.[1]) {
        const { status, tags } = body as { status?: 'to_watch' | 'watched'; tags?: string[] };
        const found = Object.values(state.watchlists)
          .flat()
          .find((item) => item.id === itemMatch[1]);
        if (!found) return Promise.resolve(json(404, { error: 'watch_item_not_found' }));
        if (status) {
          found.status = status;
          found.watchedAt = status === 'watched' ? '2026-12-14T21:00:00.000Z' : null;
        }
        if (tags) {
          found.tags = tags.map((label) => ({
            id: `t-${label}`,
            slug: label.toLowerCase(),
            label,
            custom: false,
          }));
        }
        return Promise.resolve(json(200, found));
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
