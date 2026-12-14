import { describe, expect, it } from 'vitest';
import type { WatchItemDto } from '../watchlist/service.js';
import { pickMovies, scoreItem, type PickOptions } from './pick.js';

const now = new Date('2026-12-14T20:00:00.000Z');

function item(
  id: string,
  overrides: {
    runtimeMin?: number | null;
    rating?: number | null;
    tags?: string[];
    status?: WatchItemDto['status'];
    daysAgo?: number;
  } = {},
): WatchItemDto {
  return {
    id,
    circleId: 'c',
    status: overrides.status ?? 'to_watch',
    note: null,
    addedAt: new Date(now.getTime() - (overrides.daysAgo ?? 1) * 24 * 60 * 60 * 1000),
    watchedAt: overrides.status === 'watched' ? now : null,
    addedBy: null,
    movie: {
      tmdbId: id.length,
      title: id,
      releaseYear: 2000,
      runtimeMin: overrides.runtimeMin === undefined ? 100 : overrides.runtimeMin,
      genres: [],
      posterPath: null,
      tmdbRating: overrides.rating === undefined ? 7 : overrides.rating,
    },
    tags: (overrides.tags ?? []).map((slug) => ({
      id: `t-${slug}`,
      slug,
      label: slug,
      custom: false,
    })),
  };
}

function sequence(...values: number[]): () => number {
  let index = 0;
  return () => values[index++ % values.length] ?? 0;
}

const options = (overrides: Partial<PickOptions> = {}): PickOptions => ({
  moods: [],
  maxRuntime: null,
  exclude: [],
  count: 3,
  now,
  random: sequence(0),
  ...overrides,
});

describe('pickMovies', () => {
  it('never picks watched movies', () => {
    const result = pickMovies([item('seen', { status: 'watched' }), item('new')], options());

    expect(result.picks.map((pick) => pick.item.id)).toEqual(['new']);
    expect(result.unwatched).toBe(1);
  });

  it('treats the time limit as strict, including unknown runtimes', () => {
    const result = pickMovies(
      [
        item('short', { runtimeMin: 88 }),
        item('long', { runtimeMin: 150 }),
        item('unknown', { runtimeMin: null }),
      ],
      options({ maxRuntime: 90 }),
    );

    expect(result.picks.map((pick) => pick.item.id)).toEqual(['short']);
    expect(result).toMatchObject({ unwatched: 3, fitting: 1 });
  });

  it('prefers movies that match more of the chosen moods, but still fills the picks', () => {
    const result = pickMovies(
      [item('plain'), item('cozy', { tags: ['cozy'] }), item('both', { tags: ['cozy', 'funny'] })],
      options({ moods: ['cozy', 'funny'], random: sequence(0) }),
    );

    expect(result.picks.map((pick) => pick.item.id)).toEqual(['both', 'cozy', 'plain']);
    expect(result.picks[0]?.matchedTags.map((tag) => tag.slug)).toEqual(['cozy', 'funny']);
  });

  it('gives a small boost to higher ratings and to movies waiting longer', () => {
    const high = scoreItem(item('a', { rating: 8.5 }), [], now).score;
    const low = scoreItem(item('b', { rating: 5 }), [], now).score;
    const waiting = scoreItem(item('c', { daysAgo: 90 }), [], now).score;
    const recent = scoreItem(item('d', { daysAgo: 0 }), [], now).score;

    expect(high).toBeGreaterThan(low);
    expect(waiting).toBeGreaterThan(recent);
    expect(scoreItem(item('e', { tags: ['dark'] }), ['dark'], now).score).toBeGreaterThan(high);
  });

  it('skips movies already shown, and starts over once everything was shown', () => {
    const items = [item('a'), item('b'), item('c'), item('d')];

    const next = pickMovies(items, options({ exclude: ['a', 'b', 'c'] }));
    expect(next.picks.map((pick) => pick.item.id)).toEqual(['d']);

    const again = pickMovies(items, options({ exclude: ['a', 'b', 'c', 'd'] }));
    expect(again.picks).toHaveLength(3);
  });

  it('varies the picks with the random source and never repeats within one result', () => {
    const items = Array.from({ length: 12 }, (_, index) => item(`m${String(index)}`));

    const first = pickMovies(items, options({ random: sequence(0.1, 0.5, 0.9) }));
    const second = pickMovies(items, options({ random: sequence(0.95, 0.7, 0.3) }));

    const firstIds = first.picks.map((pick) => pick.item.id);
    expect(new Set(firstIds).size).toBe(3);
    expect(firstIds).not.toEqual(second.picks.map((pick) => pick.item.id));
  });

  it('returns nothing when no movie is left to watch', () => {
    expect(pickMovies([], options())).toEqual({ picks: [], unwatched: 0, fitting: 0 });
  });
});
