import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { requireAuth } from '../auth/plugin.js';
import type { MovieProvider } from './types.js';

export const movieRoutes: FastifyPluginCallbackZod<{ provider: MovieProvider }> = (
  app,
  { provider },
  done,
) => {
  app.addHook('onRequest', requireAuth);

  app.get(
    '/movies/search',
    { schema: { querystring: z.object({ q: z.string().trim().min(1).max(100) }) } },
    async (request) => ({
      source: provider.source,
      results: await provider.search(request.query.q),
    }),
  );

  done();
};
