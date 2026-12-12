import { sql } from 'drizzle-orm';
import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Database } from '../db/index.js';
import { users } from '../db/schema.js';
import { hashPassword, verifyPassword } from './password.js';
import { currentUser, requireAuth, SESSION_COOKIE } from './plugin.js';
import { createSession, deleteSession } from './sessions.js';

interface AuthRoutesOptions {
  db: Database;
  sessionTtlMs: number;
  secureCookies: boolean;
}

const loginBody = z.object({
  email: z.string().trim().pipe(z.email()),
  password: z.string().min(1),
});

const timingDummyHash = hashPassword('timing-dummy');

export const authRoutes: FastifyPluginCallbackZod<AuthRoutesOptions> = (
  app,
  { db, sessionTtlMs, secureCookies },
  done,
) => {
  app.post('/auth/login', { schema: { body: loginBody } }, async (request, reply) => {
    const { email, password } = request.body;

    const [user] = await db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = lower(${email})`)
      .limit(1);

    const passwordOk = await verifyPassword(
      password,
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

  app.get('/auth/me', { onRequest: requireAuth }, (request) => currentUser(request));

  done();
};
