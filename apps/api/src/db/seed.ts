import { inArray, sql } from 'drizzle-orm';
import { hashPassword } from '../auth/password.js';
import { loadConfig } from '../config.js';
import { localCatalog } from '../movies/catalog.js';
import { DEFAULT_TAG_LABELS, toTagSlug } from '../tags.js';
import { createDb, createPool, type Database } from './index.js';
import {
  circleMembers,
  circles,
  movies,
  recommendations,
  reviews,
  tags,
  users,
  watchItems,
  watchItemTags,
} from './schema.js';

const LOCAL_DEMO_PASSWORD = 'movienight-demo';

const demoUsers = [
  { key: 'alex', name: 'Alex', avatarColor: '#1d4ed8' },
  { key: 'sam', name: 'Sam', avatarColor: '#b91c1c' },
  { key: 'jordan', name: 'Jordan', avatarColor: '#047857' },
  { key: 'priya', name: 'Priya', avatarColor: '#7c3aed' },
  { key: 'leo', name: 'Leo', avatarColor: '#c2410c' },
] as const;

type UserKey = (typeof demoUsers)[number]['key'];

const sharedCircles: { key: string; name: string; owner: UserKey; members: UserKey[] }[] = [
  { key: 'partner', name: 'Movie nights with Sam', owner: 'alex', members: ['sam'] },
  { key: 'office', name: 'Office sci-fi club', owner: 'alex', members: ['priya', 'jordan'] },
  { key: 'school', name: 'High school crew', owner: 'leo', members: ['alex', 'jordan'] },
];

const demoWatchItems: {
  circle: string;
  tmdbId: number;
  addedBy: UserKey;
  tags?: string[];
  note?: string;
  watched?: boolean;
}[] = [
  { circle: 'alex', tmdbId: 807, addedBy: 'alex', tags: ['dark'] },
  { circle: 'alex', tmdbId: 289, addedBy: 'alex', tags: ['rewatch', 'cozy'] },
  { circle: 'alex', tmdbId: 137, addedBy: 'alex', tags: ['rewatch', 'feel-good'] },
  { circle: 'alex', tmdbId: 210577, addedBy: 'alex', tags: ['dark', 'mind-bending'] },
  { circle: 'partner', tmdbId: 194, addedBy: 'sam', tags: ['date-night', 'cozy'] },
  { circle: 'partner', tmdbId: 11036, addedBy: 'sam', tags: ['date-night', 'tearjerker'] },
  { circle: 'partner', tmdbId: 546554, addedBy: 'alex', tags: ['light-and-easy'] },
  {
    circle: 'partner',
    tmdbId: 496243,
    addedBy: 'jordan',
    note: 'Jordan says it is a must',
    watched: true,
  },
  { circle: 'office', tmdbId: 329865, addedBy: 'priya', tags: ['mind-bending'] },
  { circle: 'office', tmdbId: 78, addedBy: 'jordan', tags: ['rewatch'] },
  {
    circle: 'office',
    tmdbId: 157336,
    addedBy: 'alex',
    tags: ['mind-bending', 'tearjerker'],
    watched: true,
  },
  { circle: 'school', tmdbId: 8363, addedBy: 'leo', tags: ['light-and-easy'] },
  { circle: 'school', tmdbId: 4638, addedBy: 'jordan', tags: ['light-and-easy', 'rewatch'] },
];

const demoReviews: {
  user: UserKey;
  tmdbId: number;
  rating: number;
  comment?: string;
  shareWith?: string[];
}[] = [
  {
    user: 'alex',
    tmdbId: 157336,
    rating: 5,
    comment: 'Bring tissues and a big screen.',
    shareWith: ['office'],
  },
  {
    user: 'alex',
    tmdbId: 496243,
    rating: 5,
    comment: 'Funny until it really is not.',
    shareWith: ['partner', 'office'],
  },
  {
    user: 'jordan',
    tmdbId: 8363,
    rating: 4,
    comment: 'Pure nonsense, loved it.',
    shareWith: ['school'],
  },
  { user: 'priya', tmdbId: 603, rating: 5, comment: 'Still holds up.', shareWith: ['office'] },
  { user: 'sam', tmdbId: 157336, rating: 4 },
  { user: 'priya', tmdbId: 157336, rating: 5 },
  { user: 'jordan', tmdbId: 157336, rating: 4 },
  { user: 'sam', tmdbId: 496243, rating: 5 },
  { user: 'jordan', tmdbId: 496243, rating: 4 },
  { user: 'jordan', tmdbId: 603, rating: 4 },
  { user: 'leo', tmdbId: 603, rating: 5 },
  { user: 'leo', tmdbId: 8363, rating: 5 },
  { user: 'alex', tmdbId: 8363, rating: 3 },
  { user: 'sam', tmdbId: 194, rating: 5, comment: 'Paris, but cozier.', shareWith: ['partner'] },
  { user: 'alex', tmdbId: 194, rating: 4 },
  {
    user: 'priya',
    tmdbId: 129,
    rating: 5,
    comment: 'Every frame is a painting.',
    shareWith: ['office'],
  },
  { user: 'sam', tmdbId: 129, rating: 5 },
  { user: 'leo', tmdbId: 129, rating: 4 },
  { user: 'alex', tmdbId: 289, rating: 5, comment: 'The classic rewatch.', shareWith: ['partner'] },
  { user: 'sam', tmdbId: 289, rating: 4 },
  { user: 'sam', tmdbId: 546554, rating: 4 },
  { user: 'priya', tmdbId: 546554, rating: 4 },
  { user: 'jordan', tmdbId: 546554, rating: 3 },
  { user: 'priya', tmdbId: 329865, rating: 5 },
  { user: 'alex', tmdbId: 329865, rating: 4 },
  { user: 'leo', tmdbId: 105, rating: 5, comment: 'Great Scott!', shareWith: ['school'] },
  { user: 'jordan', tmdbId: 105, rating: 5 },
  { user: 'alex', tmdbId: 105, rating: 4 },
];

const demoEmail = (key: UserKey) => `${key}@movienight.test`;

function must<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`Seed data is inconsistent: missing ${what}`);
  return value;
}

async function clearDatabase(db: Database): Promise<void> {
  await db.execute(
    sql`TRUNCATE sessions, recommendations, reviews, watch_item_tags, watch_items, tags, circle_members, circles, movies, users RESTART IDENTITY CASCADE`,
  );
}

async function addDemoData(db: Database, demoPassword: string): Promise<void> {
  const passwordHash = await hashPassword(demoPassword);

  await db.transaction(async (tx) => {
    const insertedUsers = await tx
      .insert(users)
      .values(
        demoUsers.map(({ key, name, avatarColor }) => ({
          email: demoEmail(key),
          passwordHash,
          name,
          avatarColor,
        })),
      )
      .returning();
    const userId = new Map(demoUsers.map((u, i) => [u.key, must(insertedUsers[i], u.key).id]));
    const idOf = (key: UserKey) => must(userId.get(key), `user ${key}`);

    const circleId = new Map<string, string>();
    for (const user of demoUsers) {
      const [circle] = await tx
        .insert(circles)
        .values({ name: 'Just me', kind: 'personal', createdBy: idOf(user.key) })
        .returning();
      const id = must(circle, `personal circle of ${user.key}`).id;
      circleId.set(user.key, id);
      await tx
        .insert(circleMembers)
        .values({ circleId: id, userId: idOf(user.key), role: 'owner' });
    }
    for (const c of sharedCircles) {
      const [circle] = await tx
        .insert(circles)
        .values({ name: c.name, kind: 'shared', createdBy: idOf(c.owner) })
        .returning();
      const id = must(circle, `circle ${c.key}`).id;
      circleId.set(c.key, id);
      await tx
        .insert(circleMembers)
        .values([
          { circleId: id, userId: idOf(c.owner), role: 'owner' as const },
          ...c.members.map((m) => ({ circleId: id, userId: idOf(m), role: 'member' as const })),
        ]);
    }

    const insertedMovies = await tx
      .insert(movies)
      .values([...localCatalog])
      .onConflictDoUpdate({ target: movies.tmdbId, set: { tmdbId: sql`excluded.tmdb_id` } })
      .returning();
    const movieId = new Map(insertedMovies.map((m) => [m.tmdbId, m.id]));

    const insertedTags = await tx
      .insert(tags)
      .values(DEFAULT_TAG_LABELS.map((label) => ({ label, slug: toTagSlug(label) })))
      .onConflictDoUpdate({ target: [tags.circleId, tags.slug], set: { slug: sql`excluded.slug` } })
      .returning();
    const tagId = new Map(insertedTags.map((t) => [t.slug, t.id]));

    const DAY_MS = 24 * 60 * 60 * 1000;
    for (const [index, item] of demoWatchItems.entries()) {
      const addedAt = new Date(Date.now() - (demoWatchItems.length - index) * 3 * DAY_MS);
      const [inserted] = await tx
        .insert(watchItems)
        .values({
          circleId: must(circleId.get(item.circle), `circle ${item.circle}`),
          movieId: must(movieId.get(item.tmdbId), `movie ${item.tmdbId}`),
          addedBy: idOf(item.addedBy),
          note: item.note,
          status: item.watched ? 'watched' : 'to_watch',
          addedAt,
          watchedAt: item.watched ? new Date(addedAt.getTime() + 2 * DAY_MS) : null,
        })
        .returning();
      const watchItemId = must(inserted, `watch item ${item.tmdbId}`).id;
      if (item.tags?.length) {
        await tx
          .insert(watchItemTags)
          .values(
            item.tags.map((slug) => ({ watchItemId, tagId: must(tagId.get(slug), `tag ${slug}`) })),
          );
      }
    }

    for (const r of demoReviews) {
      const [review] = await tx
        .insert(reviews)
        .values({
          userId: idOf(r.user),
          movieId: must(movieId.get(r.tmdbId), `movie ${r.tmdbId}`),
          rating: r.rating,
          comment: r.comment ?? null,
        })
        .returning();
      const reviewId = must(review, `review ${r.tmdbId}`).id;
      if (!r.shareWith?.length) continue;
      await tx
        .insert(recommendations)
        .values(
          r.shareWith.map((c) => ({ reviewId, circleId: must(circleId.get(c), `circle ${c}`) })),
        );
    }
  });
}

const config = loadConfig();
const production = config.NODE_ENV === 'production';
if (production && !config.DEMO_PASSWORD) {
  throw new Error('Set DEMO_PASSWORD before seeding a production database');
}

const pool = createPool(config.DATABASE_URL, (error) => {
  console.error(error);
});
try {
  const db = createDb(pool);
  if (production) {
    const emails = demoUsers.map(({ key }) => demoEmail(key));
    if ((await db.$count(users, inArray(users.email, emails))) > 0) {
      throw new Error('Refusing to seed: the demo users already exist');
    }
  } else {
    await clearDatabase(db);
  }
  await addDemoData(db, config.DEMO_PASSWORD ?? LOCAL_DEMO_PASSWORD);
  console.log('Demo data seeded');
} finally {
  await pool.end();
}
