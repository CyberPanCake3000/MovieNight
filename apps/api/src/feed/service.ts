import { and, desc, eq, inArray, ne } from 'drizzle-orm';
import type { Database } from '../db/index.js';
import {
  circleMembers,
  circles,
  movies,
  recommendations,
  reviews,
  users,
  watchItems,
} from '../db/schema.js';
import { toDto, withDetails, type WatchItemDto } from '../watchlist/service.js';

export const FRESH_LIMIT = 6;
export const FEED_LIMIT = 8;

export interface FreshItem extends WatchItemDto {
  circleName: string;
}

export interface SharedReview {
  id: string;
  rating: number;
  comment: string | null;
  sharedAt: Date;
  author: { id: string; name: string; avatarColor: string };
  circles: { id: string; name: string }[];
  movie: { tmdbId: number; title: string; releaseYear: number | null; posterPath: string | null };
}

export interface Feed {
  fresh: FreshItem[];
  shared: SharedReview[];
}

export async function loadFeed(db: Database, userId: string): Promise<Feed> {
  const mine = await db
    .select({ id: circles.id, name: circles.name })
    .from(circleMembers)
    .innerJoin(circles, eq(circles.id, circleMembers.circleId))
    .where(eq(circleMembers.userId, userId));
  if (mine.length === 0) return { fresh: [], shared: [] };

  const ids = mine.map((circle) => circle.id);
  const nameOf = new Map(mine.map((circle) => [circle.id, circle.name]));

  const [recent, sharedRows] = await Promise.all([
    db.query.watchItems.findMany({
      where: and(inArray(watchItems.circleId, ids), eq(watchItems.status, 'to_watch')),
      orderBy: [desc(watchItems.addedAt), desc(watchItems.id)],
      limit: FRESH_LIMIT,
      with: withDetails,
    }),
    db
      .select({
        id: reviews.id,
        rating: reviews.rating,
        comment: reviews.comment,
        sharedAt: recommendations.sharedAt,
        circleId: recommendations.circleId,
        author: { id: users.id, name: users.name, avatarColor: users.avatarColor },
        movie: {
          tmdbId: movies.tmdbId,
          title: movies.title,
          releaseYear: movies.releaseYear,
          posterPath: movies.posterPath,
        },
      })
      .from(recommendations)
      .innerJoin(reviews, eq(reviews.id, recommendations.reviewId))
      .innerJoin(users, eq(users.id, reviews.userId))
      .innerJoin(movies, eq(movies.id, reviews.movieId))
      .where(and(inArray(recommendations.circleId, ids), ne(reviews.userId, userId)))
      .orderBy(desc(recommendations.sharedAt), desc(reviews.id))
      .limit(FEED_LIMIT * ids.length),
  ]);

  const shared = new Map<string, SharedReview>();
  for (const { circleId, ...row } of sharedRows) {
    const circle = { id: circleId, name: nameOf.get(circleId) ?? '' };
    const existing = shared.get(row.id);
    if (existing) existing.circles.push(circle);
    else if (shared.size < FEED_LIMIT) shared.set(row.id, { ...row, circles: [circle] });
  }

  return {
    fresh: recent.map((row) => ({ ...toDto(row), circleName: nameOf.get(row.circleId) ?? '' })),
    shared: [...shared.values()],
  };
}
