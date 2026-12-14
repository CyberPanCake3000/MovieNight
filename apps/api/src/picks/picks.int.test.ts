import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  createCircle,
  createHarness,
  createUser,
  login,
  resetDatabase,
  type Harness,
} from '../test/harness.js';

describe('picks', () => {
  let h: Harness;
  let circleId: string;
  let alex: string;
  let outsider: string;

  beforeAll(async () => {
    h = await createHarness();
  });
  afterAll(async () => {
    await h.close();
  });
  beforeEach(async () => {
    await resetDatabase(h.db);
    const alexUser = await createUser(h.db, 'Alex');
    await createUser(h.db, 'Leo');
    circleId = await createCircle(h.db, 'Movie nights', alexUser.id, []);
    alex = await login(h.app, 'alex@example.test');
    outsider = await login(h.app, 'leo@example.test');
  });

  const add = (tmdbId: number, tags: string[] = []) =>
    h.app.inject({
      method: 'POST',
      url: `/circles/${circleId}/watchlist`,
      headers: { cookie: alex },
      payload: { tmdbId, tags },
    });

  const pick = (cookie: string, payload: object = {}) =>
    h.app.inject({
      method: 'POST',
      url: `/circles/${circleId}/picks`,
      headers: { cookie },
      payload,
    });

  it('picks unwatched movies that fit the time, with the moods they match', async () => {
    await add(1001, ['Dark']);
    const sunny = (await add(1002, ['Feel-good'])).json<{ id: string }>();

    const response = await pick(alex, { moods: ['dark'] });
    expect(response.statusCode).toBe(200);
    const body = response.json<{
      picks: { item: { id: string; movie: { title: string } }; matchedTags: { slug: string }[] }[];
      unwatched: number;
      fitting: number;
    }>();
    expect(body).toMatchObject({ unwatched: 2, fitting: 2 });
    expect(body.picks).toHaveLength(2);
    const night = body.picks.find((p) => p.item.movie.title === 'Night Shift');
    expect(night?.matchedTags.map((tag) => tag.slug)).toEqual(['dark']);

    await h.app.inject({
      method: 'PATCH',
      url: `/watch-items/${sunny.id}`,
      headers: { cookie: alex },
      payload: { status: 'watched' },
    });
    const short = await pick(alex, { maxRuntime: 90 });
    expect(short.json()).toMatchObject({ picks: [], unwatched: 1, fitting: 0 });
  });

  it('can pick a single replacement that skips the movies on screen', async () => {
    const night = (await add(1001)).json<{ id: string }>();
    await add(1002);

    const response = await pick(alex, { count: 1, exclude: [night.id] });
    const body = response.json<{ picks: { item: { movie: { title: string } } }[] }>();
    expect(body.picks.map((p) => p.item.movie.title)).toEqual(['Sunny Days']);
    expect((await pick(alex, { count: 4 })).statusCode).toBe(400);
  });

  it('validates the time limit and hides other circles', async () => {
    expect((await pick(alex, { maxRuntime: 45 })).statusCode).toBe(400);
    expect((await pick(outsider)).statusCode).toBe(404);
  });
});
