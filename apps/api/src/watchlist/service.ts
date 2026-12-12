import { eq, sql, type BuildQueryResult, type ExtractTablesWithRelations } from 'drizzle-orm';
import { assertCircleMember } from '../circles/access.js';
import type { Database } from '../db/index.js';
import type * as schema from '../db/schema.js';
import { watchItems, watchItemTags } from '../db/schema.js';
import { conflict, notFound } from '../errors.js';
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
}

const withDetails = {
  movie: true,
  addedBy: { columns: { id: true, name: true } },
  tags: { with: { tag: true } },
} as const;

type Tables = ExtractTablesWithRelations<typeof schema>;
type WatchItemRow = BuildQueryResult<Tables, Tables['watchItems'], { with: typeof withDetails }>;

function toDto(row: WatchItemRow): WatchItemDto {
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

export interface WatchlistFilter {
  status?: WatchStatus | undefined;
  tag?: string | undefined;
}

export async function listWatchlist(
  db: Database,
  userId: string,
  circleId: string,
  filter: WatchlistFilter,
): Promise<WatchItemDto[]> {
  await assertCircleMember(db, circleId, userId);
  const rows = await db.query.watchItems.findMany({
    where: (item, { and, eq: equals }) =>
      and(
        equals(item.circleId, circleId),
        filter.status ? equals(item.status, filter.status) : undefined,
        filter.tag
          ? sql`exists (select 1 from watch_item_tags wit join tags t on t.id = wit.tag_id
                where wit.watch_item_id = ${item.id} and t.slug = ${filter.tag})`
          : undefined,
      ),
    orderBy: (item, { asc, desc }) => [asc(item.status), desc(item.addedAt)],
    with: withDetails,
  });
  return rows.map(toDto);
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
