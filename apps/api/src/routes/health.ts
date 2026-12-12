import type { FastifyPluginCallback } from 'fastify';
import type pg from 'pg';
import { isDatabaseReachable } from '../db/index.js';

interface HealthRoutesOptions {
  pool: pg.Pool;
}

export const healthRoutes: FastifyPluginCallback<HealthRoutesOptions> = (app, { pool }, done) => {
  app.get('/health', async (_request, reply) => {
    const database = await isDatabaseReachable(pool);
    return reply
      .code(database ? 200 : 503)
      .send({ status: database ? 'ok' : 'degraded', database: database ? 'up' : 'down' });
  });
  done();
};
