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

interface BuildAppOptions {
  pool: pg.Pool;
  movieProvider: MovieProvider;
  logger?: boolean;
  sessionTtlMs?: number;
  secureCookies?: boolean;
  trustedProxyHops?: number;
  authAttemptsPerMinute?: number;
}

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export async function buildApp({
  pool,
  movieProvider,
  logger = true,
  sessionTtlMs = SEVEN_DAYS_MS,
  secureCookies = false,
  trustedProxyHops = 0,
  authAttemptsPerMinute = 10,
}: BuildAppOptions): Promise<FastifyInstance> {
  const app = Fastify({
    logger,
    trustProxy: (_address, hop) => hop < trustedProxyHops,
  });
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  registerErrorHandler(app);

  const db = createDb(pool);

  await app.register(cookie);
  await app.register(rateLimit, {
    global: false,
    errorResponseBuilder: () => new HttpError(429, 'too_many_attempts'),
  });
  registerAuth(app, db);

  await app.register(healthRoutes, { pool });
  await app.register(authRoutes, {
    db,
    sessionTtlMs,
    secureCookies,
    attemptsPerMinute: authAttemptsPerMinute,
  });
  await app.register(publicRoutes, { db });
  await app.register(circleRoutes, { db });
  await app.register(movieRoutes, { db, provider: movieProvider });
  await app.register(watchlistRoutes, { db, provider: movieProvider });
  await app.register(pickRoutes, { db });
  await app.register(feedRoutes, { db });
  await app.register(reviewRoutes, { db });

  return app;
}
