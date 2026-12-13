import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Database } from '../db/index.js';
import { notFound } from '../errors.js';
import { getPublicMovie, listCommunityFavorites } from './service.js';

export const publicRoutes: FastifyPluginCallbackZod<{ db: Database }> = (app, { db }, done) => {
  app.get(
    '/public/favorites',
    {
      schema: {
        querystring: z.object({ limit: z.coerce.number().int().min(1).max(12).default(8) }),
      },
    },
    async (request, reply) => {
      const movies = await listCommunityFavorites(db, request.query.limit);
      return reply.header('Cache-Control', 'public, max-age=300').send({ movies });
    },
  );

  app.get(
    '/public/movies/:tmdbId',
    { schema: { params: z.object({ tmdbId: z.coerce.number().int().positive() }) } },
    async (request, reply) => {
      const movie = await getPublicMovie(db, request.params.tmdbId);
      if (!movie) throw notFound('movie_not_found');
      return reply.header('Cache-Control', 'public, max-age=300').send(movie);
    },
  );

  done();
};
