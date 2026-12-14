import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { currentUser, requireAuth } from '../auth/plugin.js';
import type { Database } from '../db/index.js';
import { PICK_COUNT, pickForCircle } from './service.js';

export const pickRoutes: FastifyPluginCallbackZod<{ db: Database }> = (app, { db }, done) => {
  app.addHook('onRequest', requireAuth);

  app.post(
    '/circles/:circleId/picks',
    {
      schema: {
        params: z.object({ circleId: z.uuid() }),
        body: z.object({
          moods: z.array(z.string().min(1).max(60)).max(10).default([]),
          maxRuntime: z
            .union([z.literal(90), z.literal(120)])
            .nullable()
            .default(null),
          exclude: z.array(z.uuid()).max(300).default([]),
          count: z.number().int().min(1).max(PICK_COUNT).default(PICK_COUNT),
        }),
      },
    },
    async (request) =>
      pickForCircle(db, currentUser(request).id, request.params.circleId, request.body),
  );

  done();
};
