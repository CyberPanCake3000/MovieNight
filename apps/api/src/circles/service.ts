import { and, asc, count, eq, inArray, sql } from 'drizzle-orm';
import type { Database } from '../db/index.js';
import { circleMembers, circles, users, watchItems } from '../db/schema.js';
import { conflict, notFound } from '../errors.js';

export interface CircleMemberDto {
  id: string;
  name: string;
  avatarColor: string;
  role: 'owner' | 'member';
}

export interface CircleDto {
  id: string;
  name: string;
  kind: 'personal' | 'shared';
  role: 'owner' | 'member';
  memberCount: number;
  members: CircleMemberDto[];
  movieCount: number;
  watchedCount: number;
}

export async function listMyCircles(db: Database, userId: string): Promise<CircleDto[]> {
  const mine = await db
    .select({
      id: circles.id,
      name: circles.name,
      kind: circles.kind,
      role: circleMembers.role,
    })
    .from(circleMembers)
    .innerJoin(circles, eq(circles.id, circleMembers.circleId))
    .where(eq(circleMembers.userId, userId))
    .orderBy(circles.kind, circles.name);
  if (mine.length === 0) return [];

  const ids = mine.map((circle) => circle.id);
  const [members, counts] = await Promise.all([
    db
      .select({
        circleId: circleMembers.circleId,
        id: users.id,
        name: users.name,
        avatarColor: users.avatarColor,
        role: circleMembers.role,
      })
      .from(circleMembers)
      .innerJoin(users, eq(users.id, circleMembers.userId))
      .where(inArray(circleMembers.circleId, ids))
      .orderBy(asc(circleMembers.joinedAt), asc(users.name)),
    db
      .select({
        circleId: watchItems.circleId,
        movieCount: count(),
        watchedCount: sql<number>`count(*) filter (where ${watchItems.status} = 'watched')`.mapWith(
          Number,
        ),
      })
      .from(watchItems)
      .where(inArray(watchItems.circleId, ids))
      .groupBy(watchItems.circleId),
  ]);

  return mine.map((circle) => {
    const inCircle = members
      .filter((member) => member.circleId === circle.id)
      .map(({ id, name, avatarColor, role }) => ({ id, name, avatarColor, role }));
    const tally = counts.find((row) => row.circleId === circle.id);
    return {
      ...circle,
      memberCount: inCircle.length,
      members: inCircle,
      movieCount: tally?.movieCount ?? 0,
      watchedCount: tally?.watchedCount ?? 0,
    };
  });
}

async function findCircle(db: Database, circleId: string, userId: string) {
  const [circle] = await db
    .select({ id: circles.id, kind: circles.kind, role: circleMembers.role })
    .from(circleMembers)
    .innerJoin(circles, eq(circles.id, circleMembers.circleId))
    .where(and(eq(circleMembers.circleId, circleId), eq(circleMembers.userId, userId)))
    .limit(1);
  if (!circle) throw notFound('circle_not_found');
  return circle;
}

export async function createCircle(db: Database, userId: string, name: string): Promise<string> {
  return db.transaction(async (tx) => {
    const [circle] = await tx
      .insert(circles)
      .values({ name, kind: 'shared', createdBy: userId })
      .returning({ id: circles.id });
    if (!circle) throw new Error('circle not created');
    await tx.insert(circleMembers).values({ circleId: circle.id, userId, role: 'owner' });
    return circle.id;
  });
}

export async function addMember(
  db: Database,
  circleId: string,
  userId: string,
  email: string,
): Promise<CircleMemberDto> {
  const circle = await findCircle(db, circleId, userId);
  if (circle.kind === 'personal') throw conflict('personal_circle');

  const [friend] = await db
    .select({ id: users.id, name: users.name, avatarColor: users.avatarColor })
    .from(users)
    .where(eq(sql`lower(${users.email})`, email.trim().toLowerCase()))
    .limit(1);
  if (!friend) throw notFound('user_not_found');

  const inserted = await db
    .insert(circleMembers)
    .values({ circleId, userId: friend.id, role: 'member' })
    .onConflictDoNothing()
    .returning({ userId: circleMembers.userId });
  if (inserted.length === 0) throw conflict('already_member');
  return { ...friend, role: 'member' };
}

export async function leaveCircle(db: Database, circleId: string, userId: string): Promise<void> {
  const circle = await findCircle(db, circleId, userId);
  if (circle.kind === 'personal') throw conflict('personal_circle');

  await db.transaction(async (tx) => {
    await tx
      .delete(circleMembers)
      .where(and(eq(circleMembers.circleId, circleId), eq(circleMembers.userId, userId)));
    const [next] = await tx
      .select({ userId: circleMembers.userId, role: circleMembers.role })
      .from(circleMembers)
      .where(eq(circleMembers.circleId, circleId))
      .orderBy(asc(circleMembers.joinedAt))
      .limit(1);
    if (!next) {
      await tx.delete(circles).where(eq(circles.id, circleId));
      return;
    }
    if (circle.role === 'owner') {
      const [owner] = await tx
        .select({ userId: circleMembers.userId })
        .from(circleMembers)
        .where(and(eq(circleMembers.circleId, circleId), eq(circleMembers.role, 'owner')))
        .limit(1);
      if (!owner) {
        await tx
          .update(circleMembers)
          .set({ role: 'owner' })
          .where(and(eq(circleMembers.circleId, circleId), eq(circleMembers.userId, next.userId)));
      }
    }
  });
}
