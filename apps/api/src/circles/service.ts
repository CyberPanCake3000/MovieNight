import { count, eq } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { Database } from '../db/index.js';
import { circleMembers, circles } from '../db/schema.js';

export interface CircleDto {
  id: string;
  name: string;
  kind: 'personal' | 'shared';
  role: 'owner' | 'member';
  memberCount: number;
}

export async function listMyCircles(db: Database, userId: string): Promise<CircleDto[]> {
  const everyone = alias(circleMembers, 'everyone');
  const rows = await db
    .select({
      id: circles.id,
      name: circles.name,
      kind: circles.kind,
      role: circleMembers.role,
      memberCount: count(everyone.userId),
    })
    .from(circleMembers)
    .innerJoin(circles, eq(circles.id, circleMembers.circleId))
    .innerJoin(everyone, eq(everyone.circleId, circles.id))
    .where(eq(circleMembers.userId, userId))
    .groupBy(circles.id, circleMembers.role)
    .orderBy(circles.kind, circles.name);
  return rows;
}
