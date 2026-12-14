import { relations, sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();

export const circleKind = pgEnum('circle_kind', ['personal', 'shared']);
export const circleRole = pgEnum('circle_role', ['owner', 'member']);
export const watchStatus = pgEnum('watch_status', ['to_watch', 'watched']);

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: text('email').notNull(),
    passwordHash: text('password_hash').notNull(),
    name: text('name').notNull(),
    avatarColor: text('avatar_color').notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('users_email_unique').on(sql`lower(${t.email})`)],
);

export const sessions = pgTable(
  'sessions',
  {
    tokenHash: text('token_hash').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (t) => [index().on(t.userId)],
);

export const circles = pgTable(
  'circles',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    kind: circleKind('kind').notNull(),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('circles_one_personal_per_user')
      .on(t.createdBy)
      .where(sql`${t.kind} = 'personal'`),
  ],
);

export const circleMembers = pgTable(
  'circle_members',
  {
    circleId: uuid('circle_id')
      .notNull()
      .references(() => circles.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: circleRole('role').notNull().default('member'),
    joinedAt: timestamp('joined_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.circleId, t.userId] }), index().on(t.userId)],
);

export const movies = pgTable('movies', {
  id: uuid('id').primaryKey().defaultRandom(),
  tmdbId: integer('tmdb_id').notNull().unique(),
  title: text('title').notNull(),
  releaseYear: smallint('release_year'),
  runtimeMin: smallint('runtime_min'),
  genres: text('genres')
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  posterPath: text('poster_path'),
  overview: text('overview'),
  tmdbRating: numeric('tmdb_rating', { precision: 3, scale: 1, mode: 'number' }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const tags = pgTable(
  'tags',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    slug: text('slug').notNull(),
    label: text('label').notNull(),
    circleId: uuid('circle_id').references(() => circles.id, { onDelete: 'cascade' }),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  (t) => [
    unique('tags_slug_per_circle').on(t.circleId, t.slug).nullsNotDistinct(),
    check('tags_slug_normalized', sql`${t.slug} <> '' AND ${t.slug} = lower(${t.slug})`),
  ],
);

export const watchItems = pgTable(
  'watch_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    circleId: uuid('circle_id')
      .notNull()
      .references(() => circles.id, { onDelete: 'cascade' }),
    movieId: uuid('movie_id')
      .notNull()
      .references(() => movies.id, { onDelete: 'restrict' }),
    addedBy: uuid('added_by').references(() => users.id, { onDelete: 'set null' }),
    note: text('note'),
    status: watchStatus('status').notNull().default('to_watch'),
    addedAt: timestamp('added_at', { withTimezone: true }).notNull().defaultNow(),
    watchedAt: timestamp('watched_at', { withTimezone: true }),
  },
  (t) => [
    unique('watch_items_movie_per_circle').on(t.circleId, t.movieId),
    index().on(t.circleId, t.status),
    index('watch_items_circle_added_at_idx').on(t.circleId, t.addedAt, t.id),
    check(
      'watch_items_watched_at_matches_status',
      sql`(${t.status} = 'watched') = (${t.watchedAt} IS NOT NULL)`,
    ),
  ],
);

export const watchItemTags = pgTable(
  'watch_item_tags',
  {
    watchItemId: uuid('watch_item_id')
      .notNull()
      .references(() => watchItems.id, { onDelete: 'cascade' }),
    tagId: uuid('tag_id')
      .notNull()
      .references(() => tags.id, { onDelete: 'cascade' }),
  },
  (t) => [primaryKey({ columns: [t.watchItemId, t.tagId] }), index().on(t.tagId)],
);

export const reviews = pgTable(
  'reviews',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    movieId: uuid('movie_id')
      .notNull()
      .references(() => movies.id, { onDelete: 'restrict' }),
    rating: smallint('rating').notNull(),
    comment: text('comment'),
    createdAt: createdAt(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique('reviews_one_per_user_movie').on(t.userId, t.movieId),
    check('reviews_rating_range', sql`${t.rating} BETWEEN 1 AND 5`),
  ],
);

export const recommendations = pgTable(
  'recommendations',
  {
    reviewId: uuid('review_id')
      .notNull()
      .references(() => reviews.id, { onDelete: 'cascade' }),
    circleId: uuid('circle_id')
      .notNull()
      .references(() => circles.id, { onDelete: 'cascade' }),
    sharedAt: timestamp('shared_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.reviewId, t.circleId] }),
    index().on(t.circleId, t.sharedAt.desc()),
  ],
);

export const usersRelations = relations(users, ({ many }) => ({
  memberships: many(circleMembers),
}));

export const circlesRelations = relations(circles, ({ many }) => ({
  members: many(circleMembers),
  watchItems: many(watchItems),
  tags: many(tags),
}));

export const circleMembersRelations = relations(circleMembers, ({ one }) => ({
  circle: one(circles, { fields: [circleMembers.circleId], references: [circles.id] }),
  user: one(users, { fields: [circleMembers.userId], references: [users.id] }),
}));

export const tagsRelations = relations(tags, ({ one, many }) => ({
  circle: one(circles, { fields: [tags.circleId], references: [circles.id] }),
  watchItems: many(watchItemTags),
}));

export const watchItemsRelations = relations(watchItems, ({ one, many }) => ({
  circle: one(circles, { fields: [watchItems.circleId], references: [circles.id] }),
  movie: one(movies, { fields: [watchItems.movieId], references: [movies.id] }),
  addedBy: one(users, { fields: [watchItems.addedBy], references: [users.id] }),
  tags: many(watchItemTags),
}));

export const watchItemTagsRelations = relations(watchItemTags, ({ one }) => ({
  watchItem: one(watchItems, { fields: [watchItemTags.watchItemId], references: [watchItems.id] }),
  tag: one(tags, { fields: [watchItemTags.tagId], references: [tags.id] }),
}));
