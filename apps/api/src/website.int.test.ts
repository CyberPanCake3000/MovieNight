import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createHarness, type Harness } from './test/harness.js';

describe('website served by the API', () => {
  let h: Harness;

  beforeAll(async () => {
    const webRoot = mkdtempSync(join(tmpdir(), 'movie-night-web-'));
    mkdirSync(join(webRoot, 'assets'));
    writeFileSync(join(webRoot, 'index.html'), '<!doctype html><title>Movie Night</title>');
    writeFileSync(join(webRoot, 'assets', 'app-123.js'), 'console.log(1)');
    h = await createHarness({ webRoot });
  });
  afterAll(async () => {
    await h.close();
  });

  const get = (url: string) => h.app.inject({ method: 'GET', url });

  it('serves the app for page addresses, including ones that match API names', async () => {
    for (const url of ['/', '/circles', '/circles/123?tab=participants']) {
      const response = await get(url);
      expect(response.statusCode).toBe(200);
      expect(response.body).toContain('Movie Night');
      expect(response.headers['cache-control']).toBe('no-cache');
    }
  });

  it('keeps the API under /api with JSON errors', async () => {
    expect((await get('/api/health')).json()).toEqual({ status: 'ok', database: 'up' });
    expect((await get('/api/circles')).statusCode).toBe(401);

    const unknown = await get('/api/nope');
    expect(unknown.statusCode).toBe(404);
    expect(unknown.json()).toEqual({ error: 'not_found' });
  });

  it('caches hashed files for a year and does not fake missing ones', async () => {
    const asset = await get('/assets/app-123.js');
    expect(asset.headers['cache-control']).toContain('immutable');
    expect(asset.headers['content-security-policy']).toContain('https://image.tmdb.org');
    expect((await get('/assets/old-999.js')).statusCode).toBe(404);
  });
});
