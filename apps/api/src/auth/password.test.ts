import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './password.js';

describe('password hashing', () => {
  it('verifies the original password', async () => {
    const stored = await hashPassword('watch-tonight');
    expect(await verifyPassword('watch-tonight', stored)).toBe(true);
  });

  it('rejects a wrong password', async () => {
    const stored = await hashPassword('watch-tonight');
    expect(await verifyPassword('watch-tomorrow', stored)).toBe(false);
  });

  it('salts every hash', async () => {
    expect(await hashPassword('same')).not.toBe(await hashPassword('same'));
  });

  it('rejects a malformed hash instead of throwing', async () => {
    expect(await verifyPassword('anything', 'not-a-hash')).toBe(false);
  });
});
