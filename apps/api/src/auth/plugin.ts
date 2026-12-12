import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { Database } from '../db/index.js';
import { HttpError } from '../errors.js';
import { findSessionUser, type SessionUser } from './sessions.js';

export const SESSION_COOKIE = 'mn_session';

declare module 'fastify' {
  interface FastifyRequest {
    user: SessionUser | null;
  }
}

export function registerAuth(app: FastifyInstance, db: Database): void {
  app.decorateRequest('user', null);

  app.addHook('onRequest', async (request) => {
    const token = request.cookies[SESSION_COOKIE];
    request.user = token ? await findSessionUser(db, token) : null;
  });
}

export function currentUser(request: FastifyRequest): SessionUser {
  if (!request.user) throw new HttpError(401, 'unauthorized');
  return request.user;
}

export function requireAuth(request: FastifyRequest): Promise<void> {
  currentUser(request);
  return Promise.resolve();
}
