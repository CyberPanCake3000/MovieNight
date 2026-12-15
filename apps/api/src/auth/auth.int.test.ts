import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  createHarness,
  createUser,
  login,
  PASSWORD,
  resetDatabase,
  type Harness,
} from '../test/harness.js';

describe('auth', () => {
  let h: Harness;

  beforeAll(async () => {
    h = await createHarness();
  });
  afterAll(async () => {
    await h.close();
  });
  beforeEach(async () => {
    await resetDatabase(h.db);
    await createUser(h.db, 'Alex');
  });

  it('logs in with a case-insensitive email and returns the user', async () => {
    const response = await h.app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: 'ALEX@example.test', password: PASSWORD },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ name: 'Alex', email: 'alex@example.test' });
    const cookie = response.cookies.find((c) => c.name === 'mn_session');
    expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Lax', path: '/' });
  });

  it('answers the same way for a wrong password and an unknown email', async () => {
    const wrongPassword = await h.app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: 'alex@example.test', password: 'nope' },
    });
    const unknownEmail = await h.app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: 'ghost@example.test', password: 'nope' },
    });

    expect(wrongPassword.statusCode).toBe(401);
    expect(unknownEmail.statusCode).toBe(401);
    expect(wrongPassword.json()).toEqual(unknownEmail.json());
  });

  it('keeps the session for /auth/me and ends it on logout', async () => {
    const cookie = await login(h.app, 'alex@example.test');

    const me = await h.app.inject({ method: 'GET', url: '/auth/me', headers: { cookie } });
    expect(me.statusCode).toBe(200);
    expect(me.json()).toMatchObject({ name: 'Alex' });

    const logout = await h.app.inject({ method: 'POST', url: '/auth/logout', headers: { cookie } });
    expect(logout.statusCode).toBe(204);

    const after = await h.app.inject({ method: 'GET', url: '/auth/me', headers: { cookie } });
    expect(after.statusCode).toBe(401);
  });

  it('registers a user, signs them in and gives them a personal list', async () => {
    const response = await h.app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { name: ' Mia ', email: 'Mia@Example.test', password: 'long-enough' },
    });

    expect(response.statusCode).toBe(201);
    expect(response.json()).toMatchObject({ name: 'Mia', email: 'mia@example.test' });
    expect(response.json()).not.toHaveProperty('passwordHash');

    const session = response.cookies.find((c) => c.name === 'mn_session');
    const circles = await h.app.inject({
      method: 'GET',
      url: '/circles',
      headers: { cookie: `mn_session=${session?.value ?? ''}` },
    });
    expect(circles.json()).toMatchObject([
      { name: 'Just me', kind: 'personal', role: 'owner', memberCount: 1 },
    ]);

    const loginAgain = await h.app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: 'mia@example.test', password: 'long-enough' },
    });
    expect(loginAgain.statusCode).toBe(200);
  });

  it('refuses a taken email whatever its case, and a short password', async () => {
    const taken = await h.app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { name: 'Other Alex', email: 'ALEX@example.test', password: 'long-enough' },
    });
    expect(taken.statusCode).toBe(409);
    expect(taken.json()).toEqual({ error: 'email_taken' });
    expect(taken.cookies).toHaveLength(0);

    const short = await h.app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { name: 'Mia', email: 'mia@example.test', password: 'short' },
    });
    expect(short.statusCode).toBe(400);
  });
});
