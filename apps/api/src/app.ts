import cookie from '@fastify/cookie';
import rateLimit from '@fastify/rate-limit';
import Fastify, { type FastifyInstance } from 'fastify';
import { serializerCompiler, validatorCompiler } from 'fastify-type-provider-zod';
import type pg from 'pg';
import { registerAuth } from './auth/plugin.js';
import { authRoutes } from './auth/routes.js';
import { circleRoutes } from './circles/routes.js';
import { createDb } from './db/index.js';
import { HttpError, registerErrorHandler } from './errors.js';
import { feedRoutes } from './feed/routes.js';
import { reviewRoutes } from './reviews/routes.js';
import { pickRoutes } from './picks/routes.js';
import { movieRoutes } from './movies/routes.js';
import { publicRoutes } from './public/routes.js';
import type { MovieProvider } from './movies/types.js';
import { healthRoutes } from './routes/health.js';
import { watchlistRoutes } from './watchlist/routes.js';
import { API_PREFIX, registerWebsite } from './website.js';

interface BuildAppOptions {
  pool: pg.Pool;
  movieProvider: MovieProvider;
  logger?: boolean;
  sessionTtlMs?: number;
  secureCookies?: boolean;
  clientIpHeader?: string | undefined;
  authAttemptsPerMinute?: number;
  webRoot?: string | undefined;
}

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export async function buildApp({
  pool,
  movieProvider,
  logger = true,
  sessionTtlMs = SEVEN_DAYS_MS,
  secureCookies = false,
  clientIpHeader,
  authAttemptsPerMinute = 10,
  webRoot,
}: BuildAppOptions): Promise<FastifyInstance> {
  const app = Fastify({ logger });
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  registerErrorHandler(app);

  const db = createDb(pool);

  if (webRoot) await registerWebsite(app, webRoot);

  await app.register(
    async (api) => {
      await api.register(cookie);
      await api.register(rateLimit, {
        global: false,
        keyGenerator: (request) => {
          const forwarded = clientIpHeader ? request.headers[clientIpHeader] : undefined;
          return typeof forwarded === 'string' ? forwarded : request.ip;
        },
        errorResponseBuilder: () => new HttpError(429, 'too_many_attempts'),
      });
      registerAuth(api, db);

      await api.register(healthRoutes, { pool });
      await api.register(authRoutes, {
        db,
        sessionTtlMs,
        secureCookies,
        attemptsPerMinute: authAttemptsPerMinute,
      });
      await api.register(publicRoutes, { db });
      await api.register(circleRoutes, { db });
      await api.register(movieRoutes, { db, provider: movieProvider });
      await api.register(watchlistRoutes, { db, provider: movieProvider });
      await api.register(pickRoutes, { db });
      await api.register(feedRoutes, { db });
      await api.register(reviewRoutes, { db });
    },
    { prefix: webRoot ? API_PREFIX : '' },
  );

  return app;
}
