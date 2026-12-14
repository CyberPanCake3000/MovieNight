import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { movies, users, watchItems } from '../db/schema.js';
import {
  createCircle,
  createHarness,
  createUser,
  login,
  resetDatabase,
  type Harness,
} from '../test/harness.js';

describe('watchlist', () => {
  let h: Harness;
  let circleId: string;
  let alex: string;
  let sam: string;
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
    const samUser = await createUser(h.db, 'Sam');
    await createUser(h.db, 'Leo');
    circleId = await createCircle(h.db, 'Movie nights', alexUser.id, [samUser.id]);
    alex = await login(h.app, 'alex@example.test');
    sam = await login(h.app, 'sam@example.test');
    outsider = await login(h.app, 'leo@example.test');
  });

  const add = (cookie: string, payload: object) =>
    h.app.inject({
      method: 'POST',
      url: `/circles/${circleId}/watchlist`,
      headers: { cookie },
      payload,
    });

  const list = (cookie: string, query = '') =>
    h.app.inject({
      method: 'GET',
      url: `/circles/${circleId}/watchlist${query}`,
      headers: { cookie },
    });

  const titles = (response: { json: () => unknown }) =>
    (response.json() as { items: { movie: { title: string } }[] }).items.map((i) => i.movie.title);

  it('requires a session', async () => {
    const response = await h.app.inject({ method: 'GET', url: `/circles/${circleId}/watchlist` });
    expect(response.statusCode).toBe(401);
  });

  it('adds a movie with default and custom tags, visible to every member', async () => {
    const response = await add(alex, {
      tmdbId: 1001,
      tags: ['cozy', 'Big screen', 'big  SCREEN'],
      note: 'Friday?',
    });

    expect(response.statusCode).toBe(201);
    expect(response.json()).toMatchObject({
      status: 'to_watch',
      note: 'Friday?',
      addedBy: { name: 'Alex' },
      movie: { tmdbId: 1001, title: 'Night Shift', runtimeMin: 101 },
      tags: [
        { slug: 'big-screen', label: 'Big screen', custom: true },
        { slug: 'cozy', label: 'Cozy', custom: false },
      ],
    });

    const samView = await list(sam);
    expect(samView.json<{ items: unknown[] }>().items).toHaveLength(1);

    const tags = await h.app.inject({
      method: 'GET',
      url: `/circles/${circleId}/tags`,
      headers: { cookie: sam },
    });
    expect(tags.json()).toContainEqual(
      expect.objectContaining({ slug: 'big-screen', custom: true }),
    );
  });

  it('rejects the same movie twice in one circle', async () => {
    await add(alex, { tmdbId: 1001 });
    const second = await add(sam, { tmdbId: 1001 });

    expect(second.statusCode).toBe(409);
    expect(second.json()).toEqual({ error: 'already_in_watchlist' });
  });

  it('returns 404 for a movie the provider does not know', async () => {
    const response = await add(alex, { tmdbId: 999999 });
    expect(response.statusCode).toBe(404);
  });

  it('validates the request body', async () => {
    const response = await add(alex, { tmdbId: 'not-a-number' });
    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ error: 'invalid_request' });
  });

  it('filters by status and tag', async () => {
    await add(alex, { tmdbId: 1001, tags: ['Dark'] });
    const sunny = (await add(alex, { tmdbId: 1002, tags: ['Feel-good'] })).json<{ id: string }>();
    await h.app.inject({
      method: 'PATCH',
      url: `/watch-items/${sunny.id}`,
      headers: { cookie: alex },
      payload: { status: 'watched' },
    });

    expect(titles(await list(alex, '?status=to_watch'))).toEqual(['Night Shift']);
    expect(titles(await list(alex, '?tag=feel-good'))).toEqual(['Sunny Days']);
  });

  it('marks as watched, then back to watch, and replaces tags', async () => {
    const item = (await add(alex, { tmdbId: 1001, tags: ['Dark'] })).json<{ id: string }>();
    const patch = (payload: object) =>
      h.app.inject({
        method: 'PATCH',
        url: `/watch-items/${item.id}`,
        headers: { cookie: sam },
        payload,
      });

    const watched = await patch({ status: 'watched', tags: ['Rewatch'] });
    expect(watched.json()).toMatchObject({ status: 'watched', tags: [{ slug: 'rewatch' }] });
    expect(watched.json<{ watchedAt: string | null }>().watchedAt).not.toBeNull();

    const back = await patch({ status: 'to_watch' });
    expect(back.json()).toMatchObject({ status: 'to_watch', watchedAt: null });
  });

  it('hides the circle and its items from non-members', async () => {
    const item = (await add(alex, { tmdbId: 1001 })).json<{ id: string }>();

    expect((await list(outsider)).statusCode).toBe(404);
    expect((await add(outsider, { tmdbId: 1002 })).statusCode).toBe(404);
    const remove = await h.app.inject({
      method: 'DELETE',
      url: `/watch-items/${item.id}`,
      headers: { cookie: outsider },
    });
    expect(remove.statusCode).toBe(404);
  });

  it('removes an item', async () => {
    const item = (await add(alex, { tmdbId: 1001 })).json<{ id: string }>();
    const remove = await h.app.inject({
      method: 'DELETE',
      url: `/watch-items/${item.id}`,
      headers: { cookie: sam },
    });

    expect(remove.statusCode).toBe(204);
    expect((await list(alex)).json<{ items: unknown[] }>().items).toEqual([]);
  });

  describe('pagination', () => {
    const DAY = 24 * 60 * 60 * 1000;
    const base = Date.parse('2026-12-01T12:00:00.000Z');

    beforeEach(async () => {
      const [alexRow] = await h.db.select().from(users).where(eq(users.name, 'Alex'));
      const [samRow] = await h.db.select().from(users).where(eq(users.name, 'Sam'));
      if (!alexRow || !samRow) throw new Error('users missing');
      const inserted = await h.db
        .insert(movies)
        .values(
          ['One', 'Two', 'Three', 'Four', 'Five'].map((title, index) => ({
            tmdbId: 3001 + index,
            title,
            genres: [],
          })),
        )
        .returning();
      await h.db.insert(watchItems).values(
        inserted.map((movie, index) => ({
          circleId,
          movieId: movie.id,
          addedBy: index % 2 === 0 ? alexRow.id : samRow.id,
          addedAt: new Date(base + Math.min(index, 3) * DAY),
          status: index === 1 ? ('watched' as const) : ('to_watch' as const),
          watchedAt: index === 1 ? new Date(base + 2 * DAY) : null,
        })),
      );
    });

    const walk = async (query: string) => {
      const pages: string[][] = [];
      let cursor: string | null = null;
      do {
        const suffix: string = cursor ? `&cursor=${cursor}` : '';
        const response = await list(alex, `?${query}${suffix}`);
        expect(response.statusCode).toBe(200);
        const body = response.json<{ nextCursor: string | null }>();
        pages.push(titles(response));
        cursor = body.nextCursor;
      } while (cursor);
      return pages;
    };

    it('walks every item exactly once, newest first, even with equal timestamps', async () => {
      const pages = await walk('limit=2');

      expect(pages).toHaveLength(3);
      const all = pages.flat();
      expect(new Set(all).size).toBe(5);
      expect(all.slice(2)).toEqual(['Three', 'Two', 'One']);
      expect(new Set(all.slice(0, 2))).toEqual(new Set(['Four', 'Five']));
    });

    it('walks oldest first', async () => {
      expect((await walk('limit=3&sort=oldest')).flat().slice(0, 3)).toEqual([
        'One',
        'Two',
        'Three',
      ]);
    });

    it('applies filters on the server and reports matching and circle totals', async () => {
      const [sam] = await h.db.select().from(users).where(eq(users.name, 'Sam'));
      const response = await list(alex, `?addedBy=${sam?.id ?? ''}&limit=1`);
      const body = response.json<{
        matching: number;
        nextCursor: string | null;
        summary: { total: number; watched: number; addedBy: { name: string }[] };
      }>();

      expect(titles(response)).toEqual(['Four']);
      expect(body.matching).toBe(2);
      expect(body.nextCursor).not.toBeNull();
      expect(body.summary).toEqual({
        total: 5,
        watched: 1,
        addedBy: [
          expect.objectContaining({ name: 'Alex' }),
          expect.objectContaining({ name: 'Sam' }),
        ],
      });

      expect(titles(await list(alex, '?status=watched'))).toEqual(['Two']);
    });

    it('rejects a broken or foreign cursor', async () => {
      expect((await list(alex, '?cursor=not-a-cursor')).statusCode).toBe(400);
      const foreign = Buffer.from('00000000-0000-4000-8000-000000000000').toString('base64url');
      expect((await list(alex, `?cursor=${foreign}`)).json()).toEqual({ error: 'invalid_cursor' });
    });

    it('caps the page size', async () => {
      expect((await list(alex, '?limit=500')).statusCode).toBe(400);
    });
  });

  describe('movie search', () => {
    it('marks results that are already in the circle', async () => {
      await add(alex, { tmdbId: 1001 });
      const response = await h.app.inject({
        method: 'GET',
        url: `/movies/search?q=s&circleId=${circleId}`,
        headers: { cookie: sam },
      });

      const results = response.json<{ results: { title: string; inList: boolean }[] }>().results;
      expect(results).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ title: 'Night Shift', inList: true }),
          expect.objectContaining({ title: 'Sunny Days', inList: false }),
        ]),
      );
    });

    it('does not reveal another circle', async () => {
      const response = await h.app.inject({
        method: 'GET',
        url: `/movies/search?q=night&circleId=${circleId}`,
        headers: { cookie: outsider },
      });
      expect(response.statusCode).toBe(404);
    });
  });
});
