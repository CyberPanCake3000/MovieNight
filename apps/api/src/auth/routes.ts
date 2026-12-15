import { sql } from 'drizzle-orm';
import type { FastifyReply } from 'fastify';
import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Database } from '../db/index.js';
import { users } from '../db/schema.js';
import { hashPassword, verifyPassword } from './password.js';
import { currentUser, requireAuth, SESSION_COOKIE } from './plugin.js';
import { registerUser } from './register.js';
import { createSession, deleteSession } from './sessions.js';

interface AuthRoutesOptions {
  db: Database;
  sessionTtlMs: number;
  secureCookies: boolean;
  attemptsPerMinute: number;
}

const loginBody = z.object({
  email: z.string().trim().pipe(z.email()),
  password: z.string().min(1),
});

const registerBody = z.object({
  name: z.string().trim().min(1).max(40),
  email: z.string().trim().max(254).pipe(z.email()),
  password: z.string().min(8).max(128),
});

const timingDummyHash = hashPassword('timing-dummy');

export const authRoutes: FastifyPluginCallbackZod<AuthRoutesOptions> = (
  app,
  { db, sessionTtlMs, secureCookies, attemptsPerMinute },
  done,
) => {
  const config = { rateLimit: { max: attemptsPerMinute, timeWindow: '1 minute' } };

  const startSession = async (reply: FastifyReply, userId: string) => {
    const token = await createSession(db, userId, sessionTtlMs);
    reply.setCookie(SESSION_COOKIE, token, {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: secureCookies,
      maxAge: Math.floor(sessionTtlMs / 1000),
    });
  };

  app.post('/auth/register', { config, schema: { body: registerBody } }, async (request, reply) => {
    const user = await registerUser(db, request.body);
    await startSession(reply, user.id);
    return reply.code(201).send(user);
  });

  app.post('/auth/login', { config, schema: { body: loginBody } }, async (request, reply) => {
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

    await startSession(reply, user.id);
    return { id: user.id, email: user.email, name: user.name, avatarColor: user.avatarColor };
  });

  app.post('/auth/logout', async (request, reply) => {
    const token = request.cookies[SESSION_COOKIE];
    if (token) await deleteSession(db, token);
    return reply.clearCookie(SESSION_COOKIE, { path: '/' }).code(204).send();
  });

  app.get('/auth/me', { onRequest: requireAuth }, (request) => currentUser(request));

  done();
};
