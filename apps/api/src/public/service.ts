import { avg, count, desc, eq, sql } from 'drizzle-orm';
import type { Database } from '../db/index.js';
import { movies, reviews } from '../db/schema.js';

export interface CommunityFavorite {
  tmdbId: number;
  title: string;
  releaseYear: number | null;
  genres: string[];
  posterPath: string | null;
  averageRating: number;
  reviewCount: number;
}

export async function listCommunityFavorites(
  db: Database,
  limit: number,
): Promise<CommunityFavorite[]> {
  const averageRating = avg(reviews.rating).mapWith(Number);
  const reviewCount = count(reviews.id);

  const rows = await db
    .select({
      tmdbId: movies.tmdbId,
      title: movies.title,
      releaseYear: movies.releaseYear,
      genres: movies.genres,
      posterPath: movies.posterPath,
      averageRating,
      reviewCount,
    })
    .from(reviews)
    .innerJoin(movies, eq(movies.id, reviews.movieId))
    .groupBy(movies.id)
    .orderBy(desc(averageRating), desc(reviewCount), movies.title)
    .having(sql`${reviewCount} > 0`)
    .limit(limit);

  return rows.map((row) => ({ ...row, averageRating: Math.round(row.averageRating * 10) / 10 }));
}

export interface PublicMovie {
  tmdbId: number;
  title: string;
  releaseYear: number | null;
  runtimeMin: number | null;
  genres: string[];
  posterPath: string | null;
  overview: string | null;
  tmdbRating: number | null;
  community: { averageRating: number | null; reviewCount: number };
}

export async function getPublicMovie(db: Database, tmdbId: number): Promise<PublicMovie | null> {
  const averageRating = avg(reviews.rating).mapWith(Number);
  const [row] = await db
    .select({
      tmdbId: movies.tmdbId,
      title: movies.title,
      releaseYear: movies.releaseYear,
      runtimeMin: movies.runtimeMin,
      genres: movies.genres,
      posterPath: movies.posterPath,
      overview: movies.overview,
      tmdbRating: movies.tmdbRating,
      averageRating,
      reviewCount: count(reviews.id),
    })
    .from(movies)
    .leftJoin(reviews, eq(reviews.movieId, movies.id))
    .where(eq(movies.tmdbId, tmdbId))
    .groupBy(movies.id)
    .limit(1);
  if (!row) return null;

  const { averageRating: rawAverage, reviewCount, ...movie } = row;
  return {
    ...movie,
    community: {
      averageRating: reviewCount > 0 ? Math.round(rawAverage * 10) / 10 : null,
      reviewCount,
    },
  };
}
