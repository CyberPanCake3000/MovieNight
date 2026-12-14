import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  createCircle,
  createHarness,
  createUser,
  login,
  resetDatabase,
  type Harness,
} from '../test/harness.js';

interface CircleBody {
  id: string;
  name: string;
  kind: string;
  role: string;
  memberCount: number;
  members: { name: string; role: string }[];
  movieCount: number;
  watchedCount: number;
}

describe('circles', () => {
  let h: Harness;
  let alex: string;
  let sam: string;
  let leo: string;
  let samId: string;
  let circleId: string;

  beforeAll(async () => {
    h = await createHarness();
  });
  afterAll(async () => {
    await h.close();
  });
  beforeEach(async () => {
    await resetDatabase(h.db);
    const alexUser = await createUser(h.db, 'Alex');
    samId = (await createUser(h.db, 'Sam')).id;
    await createUser(h.db, 'Leo');
    circleId = await createCircle(h.db, 'Movie nights', alexUser.id, [samId]);
    alex = await login(h.app, 'alex@example.test');
    sam = await login(h.app, 'sam@example.test');
    leo = await login(h.app, 'leo@example.test');
  });

  const listCircles = async (cookie: string) =>
    (await h.app.inject({ method: 'GET', url: '/circles', headers: { cookie } })).json<
      CircleBody[]
    >();

  const invite = (cookie: string, email: string, id = circleId) =>
    h.app.inject({
      method: 'POST',
      url: `/circles/${id}/members`,
      headers: { cookie },
      payload: { email },
    });

  const leave = (cookie: string, id = circleId) =>
    h.app.inject({ method: 'DELETE', url: `/circles/${id}/members/me`, headers: { cookie } });

  it('lists circles with members and list counts', async () => {
    await h.app.inject({
      method: 'POST',
      url: `/circles/${circleId}/watchlist`,
      headers: { cookie: alex },
      payload: { tmdbId: 1001, tags: [] },
    });

    const [circle] = await listCircles(alex);
    expect(circle).toMatchObject({
      name: 'Movie nights',
      role: 'owner',
      memberCount: 2,
      movieCount: 1,
      watchedCount: 0,
      members: [
        { name: 'Alex', role: 'owner' },
        { name: 'Sam', role: 'member' },
      ],
    });
  });

  it('creates a circle owned by its creator', async () => {
    const response = await h.app.inject({
      method: 'POST',
      url: '/circles',
      headers: { cookie: leo },
      payload: { name: '  Horror Fridays ' },
    });

    expect(response.statusCode).toBe(201);
    expect(response.json<CircleBody>()).toMatchObject({
      name: 'Horror Fridays',
      kind: 'shared',
      role: 'owner',
      members: [{ name: 'Leo', role: 'owner' }],
    });
    const blank = await h.app.inject({
      method: 'POST',
      url: '/circles',
      headers: { cookie: leo },
      payload: { name: '   ' },
    });
    expect(blank.statusCode).toBe(400);
  });

  it('adds a registered friend by email, once', async () => {
    const response = await invite(sam, 'LEO@example.test');
    expect(response.statusCode).toBe(201);
    expect(response.json()).toMatchObject({ name: 'Leo', role: 'member' });
    expect((await listCircles(leo)).map((circle) => circle.name)).toEqual(['Movie nights']);

    expect((await invite(alex, 'leo@example.test')).statusCode).toBe(409);
    expect((await invite(alex, 'nobody@example.test')).json()).toEqual({
      error: 'user_not_found',
    });
  });

  it('only lets members invite', async () => {
    const response = await invite(leo, 'leo@example.test');
    expect(response.statusCode).toBe(404);
  });

  it('hands ownership on when the owner leaves, and removes an empty circle', async () => {
    expect((await leave(alex)).statusCode).toBe(204);
    expect(await listCircles(alex)).toEqual([]);
    expect((await listCircles(sam))[0]).toMatchObject({
      role: 'owner',
      members: [{ name: 'Sam', role: 'owner' }],
    });

    expect((await leave(sam)).statusCode).toBe(204);
    expect((await invite(sam, 'leo@example.test')).statusCode).toBe(404);
    expect((await leave(sam)).statusCode).toBe(404);
  });
});
