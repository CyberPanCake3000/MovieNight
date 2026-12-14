import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { currentUser, requireAuth } from '../auth/plugin.js';
import type { Database } from '../db/index.js';
import type { MovieProvider } from '../movies/types.js';
import { addToWatchlist, listWatchlist, removeWatchItem, updateWatchItem } from './service.js';

const status = z.enum(['to_watch', 'watched']);
const tagLabels = z.array(z.string().trim().min(1).max(40)).max(10);
const note = z.string().trim().max(500);

export const watchlistRoutes: FastifyPluginCallbackZod<{
  db: Database;
  provider: MovieProvider;
}> = (app, { db, provider }, done) => {
  app.addHook('onRequest', requireAuth);

  app.get(
    '/circles/:circleId/watchlist',
    {
      schema: {
        params: z.object({ circleId: z.uuid() }),
        querystring: z.object({
          status: status.optional(),
          tag: z.string().min(1).optional(),
          addedBy: z.uuid().optional(),
          sort: z.enum(['newest', 'oldest']).default('newest'),
          limit: z.coerce.number().int().min(1).max(100).default(30),
          cursor: z.string().min(1).max(200).optional(),
        }),
      },
    },
    async (request) =>
      listWatchlist(db, currentUser(request).id, request.params.circleId, request.query),
  );

  app.post(
    '/circles/:circleId/watchlist',
    {
      schema: {
        params: z.object({ circleId: z.uuid() }),
        body: z.object({
          tmdbId: z.number().int().positive(),
          tags: tagLabels.optional(),
          note: note.optional(),
        }),
      },
    },
    async (request, reply) => {
      const item = await addToWatchlist(db, provider, {
        circleId: request.params.circleId,
        userId: currentUser(request).id,
        ...request.body,
      });
      return reply.code(201).send(item);
    },
  );

  app.patch(
    '/watch-items/:itemId',
    {
      schema: {
        params: z.object({ itemId: z.uuid() }),
        body: z
          .object({
            status: status.optional(),
            note: note.nullable().optional(),
            tags: tagLabels.optional(),
          })
          .refine((body) => Object.keys(body).length > 0, 'Nothing to update'),
      },
    },
    async (request) =>
      updateWatchItem(db, currentUser(request).id, request.params.itemId, request.body),
  );

  app.delete(
    '/watch-items/:itemId',
    { schema: { params: z.object({ itemId: z.uuid() }) } },
    async (request, reply) => {
      await removeWatchItem(db, currentUser(request).id, request.params.itemId);
      return reply.code(204).send();
    },
  );

  done();
};
