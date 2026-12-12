import { and, eq, inArray, isNull, or } from 'drizzle-orm';
import type { Database } from '../db/index.js';
import { tags } from '../db/schema.js';
import { toTagSlug } from '../tags.js';

type Executor = Pick<Database, 'select' | 'insert'>;

export interface TagDto {
  id: string;
  slug: string;
  label: string;
  custom: boolean;
}

export function toTagDto(tag: typeof tags.$inferSelect): TagDto {
  return { id: tag.id, slug: tag.slug, label: tag.label, custom: tag.circleId !== null };
}

const visibleIn = (circleId: string) => or(isNull(tags.circleId), eq(tags.circleId, circleId));

export async function listCircleTags(db: Database, circleId: string): Promise<TagDto[]> {
  const rows = await db.select().from(tags).where(visibleIn(circleId)).orderBy(tags.label);
  return rows.map(toTagDto);
}

export async function resolveTagIds(
  db: Executor,
  circleId: string,
  userId: string,
  labels: readonly string[],
): Promise<string[]> {
  const wanted = new Map<string, string>();
  for (const label of labels) {
    const slug = toTagSlug(label);
    if (slug && !wanted.has(slug)) wanted.set(slug, label.trim());
  }
  if (wanted.size === 0) return [];

  const existing = await db
    .select({ id: tags.id, slug: tags.slug })
    .from(tags)
    .where(and(visibleIn(circleId), inArray(tags.slug, [...wanted.keys()])));
  const idBySlug = new Map(existing.map((tag) => [tag.slug, tag.id]));

  const missing = [...wanted].filter(([slug]) => !idBySlug.has(slug));
  if (missing.length > 0) {
    const created = await db
      .insert(tags)
      .values(missing.map(([slug, label]) => ({ slug, label, circleId, createdBy: userId })))
      .returning({ id: tags.id, slug: tags.slug });
    for (const tag of created) idBySlug.set(tag.slug, tag.id);
  }

  return [...wanted.keys()].flatMap((slug) => idBySlug.get(slug) ?? []);
}
