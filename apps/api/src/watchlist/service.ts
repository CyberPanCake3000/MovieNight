import {
  and,
  asc,
  count,
  desc,
  eq,
  inArray,
  sql,
  type BuildQueryResult,
  type ExtractTablesWithRelations,
  type SQL,
} from 'drizzle-orm';
import { assertCircleMember } from '../circles/access.js';
import type { Database } from '../db/index.js';
import type * as schema from '../db/schema.js';
import { movies, reviews, users, watchItems, watchItemTags } from '../db/schema.js';
import { conflict, HttpError, notFound } from '../errors.js';
import { ensureMovie } from '../movies/service.js';
import type { MovieProvider } from '../movies/types.js';
import { resolveTagIds, toTagDto, type TagDto } from '../tags/service.js';

export type WatchStatus = (typeof watchItems.$inferSelect)['status'];

export interface WatchItemDto {
  id: string;
  circleId: string;
  status: WatchStatus;
  note: string | null;
  addedAt: Date;
  watchedAt: Date | null;
  addedBy: { id: string; name: string } | null;
  movie: {
    tmdbId: number;
    title: string;
    releaseYear: number | null;
    runtimeMin: number | null;
    genres: string[];
    posterPath: string | null;
    tmdbRating: number | null;
  };
  tags: TagDto[];
  myRating?: number | null;
}

export const withDetails = {
  movie: true,
  addedBy: { columns: { id: true, name: true } },
  tags: { with: { tag: true } },
} as const;

type Tables = ExtractTablesWithRelations<typeof schema>;
type WatchItemRow = BuildQueryResult<Tables, Tables['watchItems'], { with: typeof withDetails }>;

export function toDto(row: WatchItemRow): WatchItemDto {
  const { movie } = row;
  return {
    id: row.id,
    circleId: row.circleId,
    status: row.status,
    note: row.note,
    addedAt: row.addedAt,
    watchedAt: row.watchedAt,
    addedBy: row.addedBy,
    movie: {
      tmdbId: movie.tmdbId,
      title: movie.title,
      releaseYear: movie.releaseYear,
      runtimeMin: movie.runtimeMin,
      genres: movie.genres,
      posterPath: movie.posterPath,
      tmdbRating: movie.tmdbRating,
    },
    tags: row.tags.map(({ tag }) => toTagDto(tag)).sort((a, b) => a.label.localeCompare(b.label)),
  };
}

async function loadItem(db: Database, itemId: string): Promise<WatchItemRow | undefined> {
  return db.query.watchItems.findFirst({ where: eq(watchItems.id, itemId), with: withDetails });
}

async function loadItemForMember(
  db: Database,
  itemId: string,
  userId: string,
): Promise<WatchItemRow> {
  const item = await loadItem(db, itemId);
  if (!item) throw notFound('watch_item_not_found');
  try {
    await assertCircleMember(db, item.circleId, userId);
  } catch {
    throw notFound('watch_item_not_found');
  }
  return item;
}

export type WatchlistSort = 'newest' | 'oldest';

export interface WatchlistQuery {
  status?: WatchStatus | undefined;
  tag?: string | undefined;
  addedBy?: string | undefined;
  sort: WatchlistSort;
  limit: number;
  cursor?: string | undefined;
}

export interface WatchlistPage {
  items: WatchItemDto[];
  nextCursor: string | null;
  matching: number;
  summary: {
    total: number;
    watched: number;
    addedBy: { id: string; name: string }[];
  };
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function encodeCursor(itemId: string): string {
  return Buffer.from(itemId, 'utf8').toString('base64url');
}

export function decodeCursor(cursor: string): string {
  const itemId = Buffer.from(cursor, 'base64url').toString('utf8');
  if (!UUID_PATTERN.test(itemId)) throw new HttpError(400, 'invalid_cursor');
  return itemId;
}

function filterConditions(circleId: string, query: WatchlistQuery): SQL | undefined {
  return and(
    eq(watchItems.circleId, circleId),
    query.status ? eq(watchItems.status, query.status) : undefined,
    query.addedBy ? eq(watchItems.addedBy, query.addedBy) : undefined,
    query.tag
      ? sql`exists (select 1 from watch_item_tags wit join tags t on t.id = wit.tag_id
            where wit.watch_item_id = ${watchItems.id} and t.slug = ${query.tag})`
      : undefined,
  );
}

async function afterCursor(
  db: Database,
  circleId: string,
  cursor: string,
  sort: WatchlistSort,
): Promise<SQL> {
  const cursorId = decodeCursor(cursor);
  const [anchor] = await db
    .select({ id: watchItems.id })
    .from(watchItems)
    .where(and(eq(watchItems.id, cursorId), eq(watchItems.circleId, circleId)));
  if (!anchor) throw new HttpError(400, 'invalid_cursor');

  const anchorRow = sql`(select added_at, id from watch_items where id = ${cursorId})`;
  return sort === 'newest'
    ? sql`(${watchItems.addedAt}, ${watchItems.id}) < ${anchorRow}`
    : sql`(${watchItems.addedAt}, ${watchItems.id}) > ${anchorRow}`;
}

async function circleSummary(db: Database, circleId: string): Promise<WatchlistPage['summary']> {
  const [totals] = await db
    .select({
      total: count(),
      watched: count(sql`case when ${watchItems.status} = 'watched' then 1 end`),
    })
    .from(watchItems)
    .where(eq(watchItems.circleId, circleId));

  const addedBy = await db
    .selectDistinct({ id: users.id, name: users.name })
    .from(watchItems)
    .innerJoin(users, eq(users.id, watchItems.addedBy))
    .where(eq(watchItems.circleId, circleId))
    .orderBy(users.name);

  return { total: totals?.total ?? 0, watched: totals?.watched ?? 0, addedBy };
}

async function myRatings(
  db: Database,
  userId: string,
  movieIds: string[],
): Promise<Map<string, number>> {
  if (movieIds.length === 0) return new Map();
  const rows = await db
    .select({ movieId: reviews.movieId, rating: reviews.rating })
    .from(reviews)
    .where(and(eq(reviews.userId, userId), inArray(reviews.movieId, movieIds)));
  return new Map(rows.map((row) => [row.movieId, row.rating]));
}

export async function listWatchlist(
  db: Database,
  userId: string,
  circleId: string,
  query: WatchlistQuery,
): Promise<WatchlistPage> {
  await assertCircleMember(db, circleId, userId);

  const filters = filterConditions(circleId, query);
  const cursorCondition = query.cursor
    ? await afterCursor(db, circleId, query.cursor, query.sort)
    : undefined;
  const order = query.sort === 'newest' ? desc : asc;

  const [rows, [matching], summary] = await Promise.all([
    db.query.watchItems.findMany({
      where: and(filters, cursorCondition),
      orderBy: [order(watchItems.addedAt), order(watchItems.id)],
      limit: query.limit + 1,
      with: withDetails,
    }),
    db.select({ value: count() }).from(watchItems).where(filters),
    circleSummary(db, circleId),
  ]);

  const hasMore = rows.length > query.limit;
  const page = hasMore ? rows.slice(0, query.limit) : rows;
  const last = page.at(-1);

  const ratings = await myRatings(
    db,
    userId,
    page.map((row) => row.movieId),
  );

  return {
    items: page.map((row) => ({ ...toDto(row), myRating: ratings.get(row.movieId) ?? null })),
    nextCursor: hasMore && last ? encodeCursor(last.id) : null,
    matching: matching?.value ?? 0,
    summary,
  };
}

export async function listUnwatched(db: Database, circleId: string): Promise<WatchItemDto[]> {
  const rows = await db.query.watchItems.findMany({
    where: and(eq(watchItems.circleId, circleId), eq(watchItems.status, 'to_watch')),
    with: withDetails,
  });
  return rows.map(toDto);
}

export async function tmdbIdsInCircle(
  db: Database,
  circleId: string,
  tmdbIds: number[],
): Promise<Set<number>> {
  if (tmdbIds.length === 0) return new Set();
  const rows = await db
    .select({ tmdbId: movies.tmdbId })
    .from(watchItems)
    .innerJoin(movies, eq(movies.id, watchItems.movieId))
    .where(and(eq(watchItems.circleId, circleId), inArray(movies.tmdbId, tmdbIds)));
  return new Set(rows.map((row) => row.tmdbId));
}

export interface AddToWatchlistInput {
  circleId: string;
  userId: string;
  tmdbId: number;
  tags?: string[] | undefined;
  note?: string | undefined;
}

export async function addToWatchlist(
  db: Database,
  provider: MovieProvider,
  input: AddToWatchlistInput,
): Promise<WatchItemDto> {
  await assertCircleMember(db, input.circleId, input.userId);
  const movieId = await ensureMovie(db, provider, input.tmdbId);

  const itemId = await db.transaction(async (tx) => {
    const [item] = await tx
      .insert(watchItems)
      .values({
        circleId: input.circleId,
        movieId,
        addedBy: input.userId,
        note: input.note ?? null,
      })
      .onConflictDoNothing({ target: [watchItems.circleId, watchItems.movieId] })
      .returning({ id: watchItems.id });
    if (!item) throw conflict('already_in_watchlist');

    const tagIds = await resolveTagIds(tx, input.circleId, input.userId, input.tags ?? []);
    if (tagIds.length > 0) {
      await tx
        .insert(watchItemTags)
        .values(tagIds.map((tagId) => ({ watchItemId: item.id, tagId })));
    }
    return item.id;
  });

  return toDto(await loadItemForMember(db, itemId, input.userId));
}

export interface UpdateWatchItemInput {
  status?: WatchStatus | undefined;
  note?: string | null | undefined;
  tags?: string[] | undefined;
}

export async function updateWatchItem(
  db: Database,
  userId: string,
  itemId: string,
  patch: UpdateWatchItemInput,
): Promise<WatchItemDto> {
  const item = await loadItemForMember(db, itemId, userId);

  await db.transaction(async (tx) => {
    const changes: Partial<typeof watchItems.$inferInsert> = {};
    if (patch.status !== undefined && patch.status !== item.status) {
      changes.status = patch.status;
      changes.watchedAt = patch.status === 'watched' ? new Date() : null;
    }
    if (patch.note !== undefined) changes.note = patch.note;
    if (Object.keys(changes).length > 0) {
      await tx.update(watchItems).set(changes).where(eq(watchItems.id, itemId));
    }

    if (patch.tags !== undefined) {
      const tagIds = await resolveTagIds(tx, item.circleId, userId, patch.tags);
      await tx.delete(watchItemTags).where(eq(watchItemTags.watchItemId, itemId));
      if (tagIds.length > 0) {
        await tx
          .insert(watchItemTags)
          .values(tagIds.map((tagId) => ({ watchItemId: itemId, tagId })));
      }
    }
  });

  return toDto(await loadItemForMember(db, itemId, userId));
}

export async function removeWatchItem(db: Database, userId: string, itemId: string): Promise<void> {
  await loadItemForMember(db, itemId, userId);
  await db.delete(watchItems).where(eq(watchItems.id, itemId));
}
