import { describe, expect, it } from 'vitest';
import { loadConfig } from './config.js';

describe('loadConfig', () => {
  it('works with no settings on a developer machine', () => {
    expect(loadConfig({})).toMatchObject({ PORT: 4000, TRUSTED_PROXY_HOPS: 0 });
    expect(loadConfig({}).DATABASE_URL).toContain('localhost');
  });

  it('builds a verified TLS connection from separate database settings', () => {
    const { DATABASE_URL } = loadConfig({
      NODE_ENV: 'production',
      DB_HOST: 'db.internal',
      DB_USER: 'app',
      DB_PASSWORD: 'p@ss/w:rd%',
    });
    const url = new URL(DATABASE_URL);

    expect(url.host).toBe('db.internal:5432');
    expect(decodeURIComponent(url.password)).toBe('p@ss/w:rd%');
    expect(url.searchParams.get('sslmode')).toBe('verify-full');
  });

  it('refuses to fall back to the local database in production', () => {
    expect(() => loadConfig({ NODE_ENV: 'production' })).toThrow('DATABASE_URL');
  });
});
