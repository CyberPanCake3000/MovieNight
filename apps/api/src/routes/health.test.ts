import type pg from 'pg';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../app.js';
import { LocalCatalogProvider } from '../movies/local-catalog-provider.js';

const movieProvider = new LocalCatalogProvider([]);

function fakePool(query: () => Promise<unknown>): pg.Pool {
  return { query: vi.fn(query) } as unknown as pg.Pool;
}

describe('GET /health', () => {
  let app: FastifyInstance | undefined;

  afterEach(async () => {
    await app?.close();
  });

  it('returns 200 when the database is reachable', async () => {
    app = await buildApp({
      pool: fakePool(() => Promise.resolve({})),
      movieProvider,
      logger: false,
    });

    const response = await app.inject({ method: 'GET', url: '/health' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'ok', database: 'up' });
  });

  it('returns 503 when the database is down', async () => {
    app = await buildApp({
      pool: fakePool(() => Promise.reject(new Error('connection refused'))),
      movieProvider,
      logger: false,
    });

    const response = await app.inject({ method: 'GET', url: '/health' });

    expect(response.statusCode).toBe(503);
    expect(response.json()).toEqual({ status: 'degraded', database: 'down' });
  });
});
