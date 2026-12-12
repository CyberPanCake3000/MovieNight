import { and, eq } from 'drizzle-orm';
import type { Database } from '../db/index.js';
import { circleMembers } from '../db/schema.js';
import { notFound } from '../errors.js';

export async function assertCircleMember(
  db: Database,
  circleId: string,
  userId: string,
): Promise<void> {
  const [membership] = await db
    .select({ role: circleMembers.role })
    .from(circleMembers)
    .where(and(eq(circleMembers.circleId, circleId), eq(circleMembers.userId, userId)))
    .limit(1);
  if (!membership) throw notFound('circle_not_found');
}
