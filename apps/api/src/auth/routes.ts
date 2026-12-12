import type { FastifyPluginCallback } from 'fastify';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Database } from '../db/index.js';
import { users } from '../db/schema.js';
import { hashPassword, verifyPassword } from './password.js';
import { requireAuth, SESSION_COOKIE } from './plugin.js';
import { createSession, deleteSession } from './sessions.js';

interface AuthRoutesOptions {
  db: Database;
  sessionTtlMs: number;
  secureCookies: boolean;
}

const loginBody = z.object({
  email: z.email().trim(),
  password: z.string().min(1),
});

const timingDummyHash = hashPassword('timing-dummy');

export const authRoutes: FastifyPluginCallback<AuthRoutesOptions> = (
  app,
  { db, sessionTtlMs, secureCookies },
  done,
) => {
  app.post('/auth/login', async (request, reply) => {
    const body = loginBody.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: 'invalid_request' });
    }

    const [user] = await db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = lower(${body.data.email})`)
      .limit(1);

    const passwordOk = await verifyPassword(
      body.data.password,
      user?.passwordHash ?? (await timingDummyHash),
    );
    if (!user || !passwordOk) {
      return reply.code(401).send({ error: 'invalid_credentials' });
    }

    const token = await createSession(db, user.id, sessionTtlMs);
    return reply
      .setCookie(SESSION_COOKIE, token, {
        path: '/',
        httpOnly: true,
        sameSite: 'lax',
        secure: secureCookies,
        maxAge: Math.floor(sessionTtlMs / 1000),
      })
      .send({ id: user.id, email: user.email, name: user.name, avatarColor: user.avatarColor });
  });

  app.post('/auth/logout', async (request, reply) => {
    const token = request.cookies[SESSION_COOKIE];
    if (token) await deleteSession(db, token);
    return reply.clearCookie(SESSION_COOKIE, { path: '/' }).code(204).send();
  });

  app.get('/auth/me', { preHandler: requireAuth }, (request) => request.user);

  done();
};
