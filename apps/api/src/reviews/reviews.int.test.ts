import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  createCircle,
  createHarness,
  createUser,
  login,
  resetDatabase,
  type Harness,
} from '../test/harness.js';

describe('my reviews', () => {
  let h: Harness;
  let alex: string;
  let sam: string;
  let nights: string;
  let club: string;
  let samsOwn: string;

  beforeAll(async () => {
    h = await createHarness();
  });
  afterAll(async () => {
    await h.close();
  });
  beforeEach(async () => {
    await resetDatabase(h.db);
    const alexId = (await createUser(h.db, 'Alex')).id;
    const samId = (await createUser(h.db, 'Sam')).id;
    nights = await createCircle(h.db, 'Movie nights', alexId, [samId]);
    club = await createCircle(h.db, 'Film club', alexId, []);
    samsOwn = await createCircle(h.db, 'Sam only', samId, []);
    alex = await login(h.app, 'alex@example.test');
    sam = await login(h.app, 'sam@example.test');
    await h.app.inject({
      method: 'POST',
      url: `/circles/${nights}/watchlist`,
      headers: { cookie: alex },
      payload: { tmdbId: 1001, tags: [] },
    });
  });

  const save = (cookie: string, payload: object, tmdbId = 1001) =>
    h.app.inject({
      method: 'PUT',
      url: `/reviews/mine/${String(tmdbId)}`,
      headers: { cookie },
      payload,
    });
  const mine = (cookie: string, tmdbId = 1001) =>
    h.app.inject({ method: 'GET', url: `/reviews/mine/${String(tmdbId)}`, headers: { cookie } });
  const sharedWithSam = async () =>
    (await h.app.inject({ method: 'GET', url: '/feed', headers: { cookie: sam } })).json<{
      shared: { rating: number; comment: string | null }[];
    }>().shared;

  it('saves a rating and shares it with chosen circles', async () => {
    expect((await mine(alex)).statusCode).toBe(404);

    const saved = await save(alex, { rating: 5, comment: '  Loved it ', circleIds: [nights] });
    expect(saved.statusCode).toBe(200);
    expect((await mine(alex)).json()).toEqual({
      rating: 5,
      comment: 'Loved it',
      circleIds: [nights],
    });
    expect(await sharedWithSam()).toMatchObject([{ rating: 5, comment: 'Loved it' }]);

    const listFor = async (cookie: string) =>
      (
        await h.app.inject({
          method: 'GET',
          url: `/circles/${nights}/watchlist`,
          headers: { cookie },
        })
      ).json<{ items: { myRating: number | null }[] }>().items;
    expect((await listFor(alex))[0]?.myRating).toBe(5);
    expect((await listFor(sam))[0]?.myRating).toBeNull();
  });

  it('updates the review and stops sharing with circles that were unticked', async () => {
    await save(alex, { rating: 5, comment: 'Loved it', circleIds: [nights, club] });
    await save(alex, { rating: 3, comment: '', circleIds: [club] });

    expect((await mine(alex)).json()).toEqual({ rating: 3, comment: null, circleIds: [club] });
    expect(await sharedWithSam()).toEqual([]);
  });

  it('refuses circles you are not in and bad ratings', async () => {
    expect((await save(alex, { rating: 4, circleIds: [samsOwn] })).statusCode).toBe(404);
    expect((await save(alex, { rating: 6, circleIds: [] })).statusCode).toBe(400);
    expect((await save(alex, { rating: 4, circleIds: [] }, 999999)).statusCode).toBe(404);
  });

  it('lists every review shared with a circle, newest first, page by page', async () => {
    for (const tmdbId of [1002, 1003]) {
      await h.app.inject({
        method: 'POST',
        url: `/circles/${nights}/watchlist`,
        headers: { cookie: alex },
        payload: { tmdbId, tags: [] },
      });
    }
    await save(alex, { rating: 5, comment: 'First', circleIds: [nights] }, 1001);
    await save(sam, { rating: 3, comment: 'Second', circleIds: [nights] }, 1002);
    await save(alex, { rating: 4, comment: 'Not here', circleIds: [club] }, 1003);

    const page = (cursor?: string) =>
      h.app.inject({
        method: 'GET',
        url: `/circles/${nights}/reviews?limit=1${cursor ? `&cursor=${cursor}` : ''}`,
        headers: { cookie: sam },
      });
    const first = (await page()).json<{
      items: { comment: string; author: { name: string } }[];
      nextCursor: string | null;
      total: number;
    }>();
    expect(first.total).toBe(2);
    expect(first.items.map((item) => [item.comment, item.author.name])).toEqual([
      ['Second', 'Sam'],
    ]);
    const second = (await page(first.nextCursor ?? '')).json<typeof first>();
    expect(second.items.map((item) => item.comment)).toEqual(['First']);
    expect(second.nextCursor).toBeNull();

    const outsider = await h.app.inject({
      method: 'GET',
      url: `/circles/${samsOwn}/reviews`,
      headers: { cookie: alex },
    });
    expect(outsider.statusCode).toBe(404);
  });
});
