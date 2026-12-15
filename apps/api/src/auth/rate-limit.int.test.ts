import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createHarness, resetDatabase, type Harness } from '../test/harness.js';

describe('login rate limit', () => {
  let h: Harness;

  beforeAll(async () => {
    h = await createHarness({ authAttemptsPerMinute: 2, clientIpHeader: 'x-client-ip' });
    await resetDatabase(h.db);
  });
  afterAll(async () => {
    await h.close();
  });

  const attempt = (clientIp: string) =>
    h.app.inject({
      method: 'POST',
      url: '/auth/login',
      headers: { 'x-client-ip': clientIp },
      payload: { email: 'ghost@example.test', password: 'nope' },
    });

  it('blocks one visitor after too many attempts and lets others in', async () => {
    expect((await attempt('203.0.113.5')).statusCode).toBe(401);
    expect((await attempt('203.0.113.5')).statusCode).toBe(401);

    const blocked = await attempt('203.0.113.5');
    expect(blocked.statusCode).toBe(429);
    expect(blocked.json()).toEqual({ error: 'too_many_attempts' });

    expect((await attempt('198.51.100.7')).statusCode).toBe(401);
  });
});
