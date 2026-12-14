import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { currentUser, requireAuth } from '../auth/plugin.js';
import { assertCircleMember } from '../circles/access.js';
import type { Database } from '../db/index.js';
import { tmdbIdsInCircle } from '../watchlist/service.js';
import type { MovieProvider } from './types.js';

export const movieRoutes: FastifyPluginCallbackZod<{
  db: Database;
  provider: MovieProvider;
}> = (app, { db, provider }, done) => {
  app.addHook('onRequest', requireAuth);

  app.get(
    '/movies/search',
    {
      schema: {
        querystring: z.object({
          q: z.string().trim().min(1).max(100),
          circleId: z.uuid().optional(),
        }),
      },
    },
    async (request) => {
      const { q, circleId } = request.query;
      if (circleId) await assertCircleMember(db, circleId, currentUser(request).id);
      const results = await provider.search(q);
      const inList = circleId
        ? await tmdbIdsInCircle(
            db,
            circleId,
            results.map((movie) => movie.tmdbId),
          )
        : new Set<number>();
      return {
        source: provider.source,
        results: results.map((movie) => ({ ...movie, inList: inList.has(movie.tmdbId) })),
      };
    },
  );

  done();
};
