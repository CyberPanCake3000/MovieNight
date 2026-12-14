import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod';
import { currentUser, requireAuth } from '../auth/plugin.js';
import type { Database } from '../db/index.js';
import { loadFeed } from './service.js';

export const feedRoutes: FastifyPluginCallbackZod<{ db: Database }> = (app, { db }, done) => {
  app.addHook('onRequest', requireAuth);
  app.get('/feed', async (request) => loadFeed(db, currentUser(request).id));
  done();
};
