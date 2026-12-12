import { describe, expect, it } from 'vitest';
import { LocalCatalogProvider } from './local-catalog-provider.js';
import type { MovieDetails } from './types.js';

const movie = (tmdbId: number, title: string, tmdbRating: number): MovieDetails => ({
  tmdbId,
  title,
  releaseYear: 2000,
  runtimeMin: 100,
  genres: [],
  posterPath: null,
  overview: null,
  tmdbRating,
});

const provider = new LocalCatalogProvider([
  movie(1, 'Amélie', 7.9),
  movie(2, 'The Matrix', 8.2),
  movie(3, 'The Matrix Reloaded', 7.0),
]);

describe('LocalCatalogProvider', () => {
  it('matches titles case- and accent-insensitively', async () => {
    const results = await provider.search('AMELIE');
    expect(results.map((m) => m.tmdbId)).toEqual([1]);
  });

  it('sorts matches by rating and omits runtime', async () => {
    const results = await provider.search('matrix');
    expect(results.map((m) => m.title)).toEqual(['The Matrix', 'The Matrix Reloaded']);
    expect(results[0]).not.toHaveProperty('runtimeMin');
  });

  it('returns details by id, or null', async () => {
    expect(await provider.getDetails(2)).toMatchObject({ title: 'The Matrix', runtimeMin: 100 });
    expect(await provider.getDetails(42)).toBeNull();
  });
});
