import { describe, expect, it, vi } from 'vitest';
import { TmdbProvider } from './tmdb-provider.js';
import { MovieProviderError } from './types.js';

function fakeFetch(status: number, body: unknown) {
  return vi.fn<typeof fetch>(() => Promise.resolve(Response.json(body, { status })));
}

describe('TmdbProvider', () => {
  it('maps search results and sends the bearer token', async () => {
    const fetchFn = fakeFetch(200, {
      results: [
        {
          id: 603,
          title: 'The Matrix',
          release_date: '1999-03-31',
          poster_path: '/m.jpg',
          overview: 'Neo',
          vote_average: 8.234,
          genre_ids: [28, 878, 99999],
        },
      ],
    });
    const provider = new TmdbProvider('secret', fetchFn);

    const results = await provider.search('matrix');

    expect(results).toEqual([
      {
        tmdbId: 603,
        title: 'The Matrix',
        releaseYear: 1999,
        genres: ['Action', 'Science Fiction'],
        posterPath: '/m.jpg',
        overview: 'Neo',
        tmdbRating: 8.2,
      },
    ]);
    const [url, init] = fetchFn.mock.calls[0] ?? [];
    expect(url).toEqual(expect.stringContaining('query=matrix'));
    expect(new Headers(init?.headers).get('authorization')).toBe('Bearer secret');
  });

  it('returns null details for an unknown movie', async () => {
    const provider = new TmdbProvider('secret', fakeFetch(404, { status_message: 'not found' }));
    expect(await provider.getDetails(1)).toBeNull();
  });

  it('wraps upstream failures in MovieProviderError', async () => {
    const provider = new TmdbProvider('secret', fakeFetch(500, {}));
    await expect(provider.search('x')).rejects.toBeInstanceOf(MovieProviderError);
  });
});
