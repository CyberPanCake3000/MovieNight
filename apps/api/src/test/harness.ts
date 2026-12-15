import type { FastifyInstance } from 'fastify';
import { sql } from 'drizzle-orm';
import { inject } from 'vitest';
import { buildApp } from '../app.js';
import { hashPassword } from '../auth/password.js';
import { createDb, createPool, type Database } from '../db/index.js';
import { circleMembers, circles, tags, users } from '../db/schema.js';
import { LocalCatalogProvider } from '../movies/local-catalog-provider.js';
import type { MovieDetails } from '../movies/types.js';
import { DEFAULT_TAG_LABELS, toTagSlug } from '../tags.js';

export const PASSWORD = 'test-password';

export const testMovies: MovieDetails[] = [
  {
    tmdbId: 1001,
    title: 'Night Shift',
    releaseYear: 1999,
    runtimeMin: 101,
    genres: ['Thriller'],
    posterPath: null,
    overview: null,
    tmdbRating: 7.1,
  },
  {
    tmdbId: 1002,
    title: 'Sunny Days',
    releaseYear: 2015,
    runtimeMin: 92,
    genres: ['Comedy'],
    posterPath: null,
    overview: null,
    tmdbRating: 6.4,
  },
];

export interface Harness {
  app: FastifyInstance;
  db: Database;
  close: () => Promise<void>;
}

export async function createHarness(
  options: { authAttemptsPerMinute?: number; clientIpHeader?: string; webRoot?: string } = {},
): Promise<Harness> {
  const pool = createPool(inject('databaseUrl'), () => undefined);
  const db = createDb(pool);
  const app = await buildApp({
    pool,
    movieProvider: new LocalCatalogProvider(testMovies),
    logger: false,
    authAttemptsPerMinute: 1000,
    ...options,
  });
  return {
    app,
    db,
    close: async () => {
      await app.close();
      await pool.end();
    },
  };
}

export async function resetDatabase(db: Database): Promise<void> {
  await db.execute(
    sql`TRUNCATE sessions, recommendations, reviews, watch_item_tags, watch_items, tags, circle_members, circles, movies, users CASCADE`,
  );
  await db
    .insert(tags)
    .values(DEFAULT_TAG_LABELS.map((label) => ({ label, slug: toTagSlug(label) })));
}

export async function createUser(
  db: Database,
  name: string,
): Promise<{ id: string; email: string }> {
  const email = `${name.toLowerCase()}@example.test`;
  const [user] = await db
    .insert(users)
    .values({ email, name, avatarColor: '#000000', passwordHash: await hashPassword(PASSWORD) })
    .returning({ id: users.id, email: users.email });
  if (!user) throw new Error('user not created');
  return user;
}

export async function createCircle(
  db: Database,
  name: string,
  ownerId: string,
  memberIds: string[] = [],
): Promise<string> {
  const [circle] = await db
    .insert(circles)
    .values({ name, kind: 'shared', createdBy: ownerId })
    .returning({ id: circles.id });
  if (!circle) throw new Error('circle not created');
  await db
    .insert(circleMembers)
    .values([
      { circleId: circle.id, userId: ownerId, role: 'owner' as const },
      ...memberIds.map((userId) => ({ circleId: circle.id, userId, role: 'member' as const })),
    ]);
  return circle.id;
}

export async function login(app: FastifyInstance, email: string): Promise<string> {
  const response = await app.inject({
    method: 'POST',
    url: '/auth/login',
    payload: { email, password: PASSWORD },
  });
  const cookie = response.cookies.find((c) => c.name === 'mn_session');
  if (!cookie) throw new Error(`login failed for ${email}: ${response.body}`);
  return `mn_session=${cookie.value}`;
}
