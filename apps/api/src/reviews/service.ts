import { and, eq, inArray, notInArray } from 'drizzle-orm';
import type { Database } from '../db/index.js';
import { circleMembers, circles, movies, recommendations, reviews } from '../db/schema.js';
import { notFound } from '../errors.js';

export interface MyReviewDto {
  rating: number;
  comment: string | null;
  circleIds: string[];
}

export interface SaveReviewInput {
  rating: number;
  comment: string | null;
  circleIds: string[];
}

async function movieIdFor(db: Database, tmdbId: number): Promise<string> {
  const [movie] = await db
    .select({ id: movies.id })
    .from(movies)
    .where(eq(movies.tmdbId, tmdbId))
    .limit(1);
  if (!movie) throw notFound('movie_not_found');
  return movie.id;
}

export async function getMyReview(
  db: Database,
  userId: string,
  tmdbId: number,
): Promise<MyReviewDto> {
  const movieId = await movieIdFor(db, tmdbId);
  const [review] = await db
    .select({ id: reviews.id, rating: reviews.rating, comment: reviews.comment })
    .from(reviews)
    .where(and(eq(reviews.userId, userId), eq(reviews.movieId, movieId)))
    .limit(1);
  if (!review) throw notFound('review_not_found');

  const shared = await db
    .select({ circleId: recommendations.circleId })
    .from(recommendations)
    .innerJoin(
      circleMembers,
      and(eq(circleMembers.circleId, recommendations.circleId), eq(circleMembers.userId, userId)),
    )
    .where(eq(recommendations.reviewId, review.id));

  return {
    rating: review.rating,
    comment: review.comment,
    circleIds: shared.map((row) => row.circleId),
  };
}

export async function saveMyReview(
  db: Database,
  userId: string,
  tmdbId: number,
  input: SaveReviewInput,
): Promise<MyReviewDto> {
  const movieId = await movieIdFor(db, tmdbId);
  const circleIds = [...new Set(input.circleIds)];

  if (circleIds.length > 0) {
    const allowed = await db
      .select({ id: circles.id })
      .from(circleMembers)
      .innerJoin(circles, eq(circles.id, circleMembers.circleId))
      .where(
        and(
          eq(circleMembers.userId, userId),
          eq(circles.kind, 'shared'),
          inArray(circles.id, circleIds),
        ),
      );
    if (allowed.length !== circleIds.length) throw notFound('circle_not_found');
  }

  await db.transaction(async (tx) => {
    const now = new Date();
    const [review] = await tx
      .insert(reviews)
      .values({ userId, movieId, rating: input.rating, comment: input.comment })
      .onConflictDoUpdate({
        target: [reviews.userId, reviews.movieId],
        set: { rating: input.rating, comment: input.comment, updatedAt: now },
      })
      .returning({ id: reviews.id });
    if (!review) throw new Error('review not saved');

    await tx
      .delete(recommendations)
      .where(
        and(
          eq(recommendations.reviewId, review.id),
          circleIds.length > 0 ? notInArray(recommendations.circleId, circleIds) : undefined,
        ),
      );
    if (circleIds.length > 0) {
      await tx
        .insert(recommendations)
        .values(circleIds.map((circleId) => ({ reviewId: review.id, circleId })))
        .onConflictDoNothing();
    }
  });

  return { rating: input.rating, comment: input.comment, circleIds };
}
