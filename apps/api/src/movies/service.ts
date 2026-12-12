import { eq } from 'drizzle-orm';
import type { Database } from '../db/index.js';
import { movies } from '../db/schema.js';
import { notFound } from '../errors.js';
import type { MovieProvider } from './types.js';

export async function ensureMovie(
  db: Database,
  provider: MovieProvider,
  tmdbId: number,
): Promise<string> {
  const [cached] = await db
    .select({ id: movies.id })
    .from(movies)
    .where(eq(movies.tmdbId, tmdbId))
    .limit(1);
  if (cached) return cached.id;

  const details = await provider.getDetails(tmdbId);
  if (!details) throw notFound('movie_not_found');

  const [saved] = await db
    .insert(movies)
    .values(details)
    .onConflictDoUpdate({ target: movies.tmdbId, set: { ...details, updatedAt: new Date() } })
    .returning({ id: movies.id });
  if (!saved) throw new Error(`Could not save movie ${tmdbId}`);
  return saved.id;
}
