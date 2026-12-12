import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { currentUser, requireAuth } from '../auth/plugin.js';
import type { Database } from '../db/index.js';
import { listCircleTags } from '../tags/service.js';
import { assertCircleMember } from './access.js';
import { listMyCircles } from './service.js';

export const circleRoutes: FastifyPluginCallbackZod<{ db: Database }> = (app, { db }, done) => {
  app.addHook('onRequest', requireAuth);

  app.get('/circles', async (request) => listMyCircles(db, currentUser(request).id));

  app.get(
    '/circles/:circleId/tags',
    { schema: { params: z.object({ circleId: z.uuid() }) } },
    async (request) => {
      await assertCircleMember(db, request.params.circleId, currentUser(request).id);
      return listCircleTags(db, request.params.circleId);
    },
  );

  done();
};
