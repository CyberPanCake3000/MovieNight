import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { movies, recommendations, reviews } from '../db/schema.js';
import {
  createCircle,
  createHarness,
  createUser,
  login,
  resetDatabase,
  type Harness,
} from '../test/harness.js';

interface FeedBody {
  fresh: { movie: { title: string }; circleName: string; addedBy: { name: string } }[];
  shared: {
    rating: number;
    comment: string | null;
    author: { name: string };
    circles: { name: string }[];
    movie: { title: string };
  }[];
}

describe('feed', () => {
  let h: Harness;
  let alex: string;
  let sam: string;
  let samId: string;
  let alexId: string;
  let nights: string;
  let club: string;

  beforeAll(async () => {
    h = await createHarness();
  });
  afterAll(async () => {
    await h.close();
  });
  beforeEach(async () => {
    await resetDatabase(h.db);
    alexId = (await createUser(h.db, 'Alex')).id;
    samId = (await createUser(h.db, 'Sam')).id;
    const leoId = (await createUser(h.db, 'Leo')).id;
    nights = await createCircle(h.db, 'Movie nights', alexId, [samId]);
    club = await createCircle(h.db, 'Film club', samId, [alexId]);
    await createCircle(h.db, 'Leo only', leoId, []);
    alex = await login(h.app, 'alex@example.test');
    sam = await login(h.app, 'sam@example.test');
  });

  const add = (cookie: string, circleId: string, tmdbId: number) =>
    h.app.inject({
      method: 'POST',
      url: `/circles/${circleId}/watchlist`,
      headers: { cookie },
      payload: { tmdbId, tags: [] },
    });

  const feed = async (cookie: string) =>
    (await h.app.inject({ method: 'GET', url: '/feed', headers: { cookie } })).json<FeedBody>();

  async function review(userId: string, tmdbId: number, rating: number, circleIds: string[]) {
    const [movie] = await h.db.select().from(movies).where(eq(movies.tmdbId, tmdbId));
    if (!movie) throw new Error('movie missing');
    const [row] = await h.db
      .insert(reviews)
      .values({ userId, movieId: movie.id, rating, comment: 'So good' })
      .returning();
    if (!row) throw new Error('review missing');
    await h.db
      .insert(recommendations)
      .values(circleIds.map((circleId) => ({ reviewId: row.id, circleId })));
  }

  it('shows the newest unwatched movies across my circles', async () => {
    await add(sam, nights, 1001);
    await add(alex, club, 1002);

    const body = await feed(alex);
    expect(
      body.fresh.map((item) => [item.movie.title, item.circleName, item.addedBy.name]),
    ).toEqual([
      ['Sunny Days', 'Film club', 'Alex'],
      ['Night Shift', 'Movie nights', 'Sam'],
    ]);
  });

  it('shows what friends shared with my circles, once per review, never my own', async () => {
    await add(sam, nights, 1001);
    await add(sam, nights, 1002);
    await review(samId, 1001, 5, [nights, club]);
    await review(alexId, 1002, 4, [nights]);

    const forAlex = await feed(alex);
    expect(forAlex.shared).toHaveLength(1);
    expect(forAlex.shared[0]).toMatchObject({
      rating: 5,
      comment: 'So good',
      author: { name: 'Sam' },
      movie: { title: 'Night Shift' },
    });
    expect(forAlex.shared[0]?.circles.map((circle) => circle.name).sort()).toEqual([
      'Film club',
      'Movie nights',
    ]);

    expect((await feed(sam)).shared.map((item) => item.author.name)).toEqual(['Alex']);
  });
});
