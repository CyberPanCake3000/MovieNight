import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { currentUser, requireAuth } from '../auth/plugin.js';
import type { Database } from '../db/index.js';
import { listCircleReviews } from './circle.js';
import { getMyReview, saveMyReview } from './service.js';

const params = z.object({ tmdbId: z.coerce.number().int().positive() });

export const reviewRoutes: FastifyPluginCallbackZod<{ db: Database }> = (app, { db }, done) => {
  app.addHook('onRequest', requireAuth);

  app.get('/reviews/mine/:tmdbId', { schema: { params } }, async (request) =>
    getMyReview(db, currentUser(request).id, request.params.tmdbId),
  );

  app.put(
    '/reviews/mine/:tmdbId',
    {
      schema: {
        params,
        body: z.object({
          rating: z.number().int().min(1).max(5),
          comment: z
            .string()
            .trim()
            .max(280)
            .nullish()
            .transform((value) =>
              value === undefined || value === null || value === '' ? null : value,
            ),
          circleIds: z.array(z.uuid()).max(20).default([]),
        }),
      },
    },
    async (request) =>
      saveMyReview(db, currentUser(request).id, request.params.tmdbId, request.body),
  );

  app.get(
    '/circles/:circleId/reviews',
    {
      schema: {
        params: z.object({ circleId: z.uuid() }),
        querystring: z.object({
          limit: z.coerce.number().int().min(1).max(50).default(20),
          cursor: z.string().max(100).optional(),
        }),
      },
    },
    async (request) =>
      listCircleReviews(db, currentUser(request).id, request.params.circleId, request.query),
  );

  done();
};
