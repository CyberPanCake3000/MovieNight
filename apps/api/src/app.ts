import cookie from '@fastify/cookie';
import Fastify, { type FastifyInstance } from 'fastify';
import type pg from 'pg';
import { registerAuth } from './auth/plugin.js';
import { authRoutes } from './auth/routes.js';
import { createDb } from './db/index.js';
import { healthRoutes } from './routes/health.js';

interface BuildAppOptions {
  pool: pg.Pool;
  logger?: boolean;
  sessionTtlMs?: number;
  secureCookies?: boolean;
}

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export async function buildApp({
  pool,
  logger = true,
  sessionTtlMs = SEVEN_DAYS_MS,
  secureCookies = false,
}: BuildAppOptions): Promise<FastifyInstance> {
  const app = Fastify({ logger });
  const db = createDb(pool);

  await app.register(cookie);
  registerAuth(app, db);

  await app.register(healthRoutes, { pool });
  await app.register(authRoutes, { db, sessionTtlMs, secureCookies });

  return app;
}
