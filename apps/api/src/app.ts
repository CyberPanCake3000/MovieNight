import Fastify, { type FastifyInstance } from 'fastify';
import type pg from 'pg';
import { healthRoutes } from './routes/health.js';

interface BuildAppOptions {
  pool: pg.Pool;
  logger?: boolean;
}

export async function buildApp({ pool, logger = true }: BuildAppOptions): Promise<FastifyInstance> {
  const app = Fastify({ logger });

  await app.register(healthRoutes, { pool });

  return app;
}
