import { and, count, desc, eq, sql } from 'drizzle-orm';
import { assertCircleMember } from '../circles/access.js';
import type { Database } from '../db/index.js';
import { movies, recommendations, reviews, users } from '../db/schema.js';
import { HttpError } from '../errors.js';
import { decodeCursor, encodeCursor } from '../watchlist/service.js';

export interface CircleReviewDto {
  id: string;
  rating: number;
  comment: string | null;
  sharedAt: Date;
  author: { id: string; name: string; avatarColor: string };
  movie: { tmdbId: number; title: string; releaseYear: number | null; posterPath: string | null };
}

export interface CircleReviewsPage {
  items: CircleReviewDto[];
  nextCursor: string | null;
  total: number;
}

export async function listCircleReviews(
  db: Database,
  userId: string,
  circleId: string,
  query: { limit: number; cursor?: string | undefined },
): Promise<CircleReviewsPage> {
  await assertCircleMember(db, circleId, userId);

  let after;
  if (query.cursor) {
    const reviewId = decodeCursor(query.cursor);
    const [anchor] = await db
      .select({ reviewId: recommendations.reviewId })
      .from(recommendations)
      .where(and(eq(recommendations.reviewId, reviewId), eq(recommendations.circleId, circleId)));
    if (!anchor) throw new HttpError(400, 'invalid_cursor');
    after = sql`(${recommendations.sharedAt}, ${recommendations.reviewId}) < (select shared_at, review_id from recommendations where review_id = ${reviewId} and circle_id = ${circleId})`;
  }

  const inCircle = eq(recommendations.circleId, circleId);
  const [rows, [total]] = await Promise.all([
    db
      .select({
        id: reviews.id,
        rating: reviews.rating,
        comment: reviews.comment,
        sharedAt: recommendations.sharedAt,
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
      .where(and(inCircle, after))
      .orderBy(desc(recommendations.sharedAt), desc(recommendations.reviewId))
      .limit(query.limit + 1),
    db.select({ value: count() }).from(recommendations).where(inCircle),
  ]);

  const hasMore = rows.length > query.limit;
  const items = hasMore ? rows.slice(0, query.limit) : rows;
  const last = items.at(-1);
  return {
    items,
    nextCursor: hasMore && last ? encodeCursor(last.id) : null,
    total: total?.value ?? 0,
  };
}
