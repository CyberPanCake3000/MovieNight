import { randomInt } from 'node:crypto';
import type { Database } from '../db/index.js';
import { circleMembers, circles, users } from '../db/schema.js';
import { conflict } from '../errors.js';
import { hashPassword } from './password.js';

const AVATAR_COLORS = [
  '#1d4ed8',
  '#b91c1c',
  '#047857',
  '#7c3aed',
  '#c2410c',
  '#be185d',
  '#0f766e',
] as const;

export interface NewUser {
  name: string;
  email: string;
  password: string;
}

export async function registerUser(db: Database, { name, email, password }: NewUser) {
  const passwordHash = await hashPassword(password);
  const avatarColor = AVATAR_COLORS[randomInt(AVATAR_COLORS.length)] ?? AVATAR_COLORS[0];

  return db.transaction(async (tx) => {
    const [user] = await tx
      .insert(users)
      .values({ name, email: email.toLowerCase(), passwordHash, avatarColor })
      .onConflictDoNothing()
      .returning({
        id: users.id,
        email: users.email,
        name: users.name,
        avatarColor: users.avatarColor,
      });
    if (!user) throw conflict('email_taken');

    const [circle] = await tx
      .insert(circles)
      .values({ name: 'Just me', kind: 'personal', createdBy: user.id })
      .returning({ id: circles.id });
    if (!circle) throw new Error('personal circle not created');
    await tx.insert(circleMembers).values({ circleId: circle.id, userId: user.id, role: 'owner' });

    return user;
  });
}
