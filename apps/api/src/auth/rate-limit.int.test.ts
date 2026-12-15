import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createHarness, resetDatabase, type Harness } from '../test/harness.js';

describe('login rate limit', () => {
  let h: Harness;

  beforeAll(async () => {
    h = await createHarness({ authAttemptsPerMinute: 2, trustedProxyHops: 2 });
    await resetDatabase(h.db);
  });
  afterAll(async () => {
    await h.close();
  });

  const attempt = (forwardedFor: string) =>
    h.app.inject({
      method: 'POST',
      url: '/auth/login',
      headers: { 'x-forwarded-for': forwardedFor },
      payload: { email: 'ghost@example.test', password: 'nope' },
    });

  it('blocks one visitor after too many attempts, even with a spoofed header', async () => {
    expect((await attempt('203.0.113.5, 10.0.0.9')).statusCode).toBe(401);
    expect((await attempt('1.1.1.1, 203.0.113.5, 10.0.0.9')).statusCode).toBe(401);

    const blocked = await attempt('2.2.2.2, 203.0.113.5, 10.0.0.9');
    expect(blocked.statusCode).toBe(429);
    expect(blocked.json()).toEqual({ error: 'too_many_attempts' });

    expect((await attempt('198.51.100.7, 10.0.0.9')).statusCode).toBe(401);
  });
});
