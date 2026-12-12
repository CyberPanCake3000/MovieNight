import type { FastifyPluginAsync } from 'fastify';
import type pg from 'pg';
import { isDatabaseReachable } from '../db.js';

interface HealthRoutesOptions {
  pool: pg.Pool;
}

export const healthRoutes: FastifyPluginAsync<HealthRoutesOptions> = async (app, { pool }) => {
  app.get('/health', async (_request, reply) => {
    const database = await isDatabaseReachable(pool);
    return reply
      .code(database ? 200 : 503)
      .send({ status: database ? 'ok' : 'degraded', database: database ? 'up' : 'down' });
  });
};
