import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { movies, reviews } from '../db/schema.js';
import {
  createHarness,
  createUser,
  resetDatabase,
  testMovies,
  type Harness,
} from '../test/harness.js';

describe('GET /public/favorites', () => {
  let h: Harness;

  beforeAll(async () => {
    h = await createHarness();
  });
  afterAll(async () => {
    await h.close();
  });
  beforeEach(async () => {
    await resetDatabase(h.db);
    const [alex, sam, leo] = await Promise.all([
      createUser(h.db, 'Alex'),
      createUser(h.db, 'Sam'),
      createUser(h.db, 'Leo'),
    ]);
    const [nightShift, sunnyDays] = await h.db.insert(movies).values(testMovies).returning();
    if (!nightShift || !sunnyDays) throw new Error('movies not created');
    await h.db.insert(reviews).values([
      { userId: alex.id, movieId: nightShift.id, rating: 5, comment: 'private thoughts' },
      { userId: sam.id, movieId: nightShift.id, rating: 4 },
      { userId: leo.id, movieId: sunnyDays.id, rating: 5 },
    ]);
  });

  it('is public and ranks movies by average rating, then by number of reviews', async () => {
    const response = await h.app.inject({ method: 'GET', url: '/public/favorites' });

    expect(response.statusCode).toBe(200);
    expect(response.headers['cache-control']).toBe('public, max-age=300');
    expect(response.json()).toEqual({
      movies: [
        expect.objectContaining({ title: 'Sunny Days', averageRating: 5, reviewCount: 1 }),
        expect.objectContaining({ title: 'Night Shift', averageRating: 4.5, reviewCount: 2 }),
      ],
    });
  });

  it('exposes only aggregated data, never who rated or what they wrote', async () => {
    const response = await h.app.inject({ method: 'GET', url: '/public/favorites' });

    expect(response.body).not.toContain('private thoughts');
    expect(response.body).not.toContain('example.test');
    expect(Object.keys(response.json<{ movies: object[] }>().movies[0] ?? {}).sort()).toEqual([
      'averageRating',
      'genres',
      'posterPath',
      'releaseYear',
      'reviewCount',
      'title',
      'tmdbId',
    ]);
  });

  it('respects the limit', async () => {
    const response = await h.app.inject({ method: 'GET', url: '/public/favorites?limit=1' });
    expect(response.json<{ movies: unknown[] }>().movies).toHaveLength(1);
  });

  describe('GET /public/movies/:tmdbId', () => {
    it('returns full metadata with the community rating', async () => {
      const response = await h.app.inject({ method: 'GET', url: '/public/movies/1001' });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({
        tmdbId: 1001,
        title: 'Night Shift',
        releaseYear: 1999,
        runtimeMin: 101,
        genres: ['Thriller'],
        posterPath: null,
        overview: null,
        tmdbRating: 7.1,
        community: { averageRating: 4.5, reviewCount: 2 },
      });
      expect(response.body).not.toContain('private thoughts');
    });

    it('reports no community rating for a movie nobody rated yet', async () => {
      await h.db.insert(movies).values({ tmdbId: 2002, title: 'Unrated', genres: [] });
      const response = await h.app.inject({ method: 'GET', url: '/public/movies/2002' });

      expect(response.json()).toMatchObject({ community: { averageRating: null, reviewCount: 0 } });
    });

    it('returns 404 for a movie that is not on Movie Night', async () => {
      const response = await h.app.inject({ method: 'GET', url: '/public/movies/999999' });
      expect(response.statusCode).toBe(404);
    });
  });
});
