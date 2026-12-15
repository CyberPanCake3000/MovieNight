import { z } from 'zod';

const LOCAL_DATABASE_URL = 'postgres://movienight:movienight@localhost:5432/movienight';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.url().optional(),
  DB_HOST: z.string().optional(),
  DB_PORT: z.coerce.number().int().positive().default(5432),
  DB_NAME: z.string().default('movienight'),
  DB_USER: z.string().optional(),
  DB_PASSWORD: z.string().optional(),
  TMDB_READ_TOKEN: z.string().optional(),
  DEMO_PASSWORD: z.string().optional(),
  CLIENT_IP_HEADER: z.string().toLowerCase().optional(),
  WEB_ROOT: z.string().optional(),
});

type Env = z.infer<typeof envSchema>;

export interface Config {
  NODE_ENV: Env['NODE_ENV'];
  PORT: number;
  DATABASE_URL: string;
  TMDB_READ_TOKEN: string | undefined;
  DEMO_PASSWORD: string | undefined;
  CLIENT_IP_HEADER: string | undefined;
  WEB_ROOT: string | undefined;
}

function databaseUrl(env: Env): string {
  if (env.DATABASE_URL) return env.DATABASE_URL;
  if (env.DB_HOST && env.DB_USER && env.DB_PASSWORD) {
    const url = new URL(`postgres://${env.DB_HOST}:${env.DB_PORT}/${env.DB_NAME}`);
    url.username = encodeURIComponent(env.DB_USER);
    url.password = encodeURIComponent(env.DB_PASSWORD);
    url.searchParams.set('sslmode', 'verify-full');
    return url.toString();
  }
  if (env.NODE_ENV === 'production') {
    throw new Error('Set DATABASE_URL, or DB_HOST, DB_USER and DB_PASSWORD');
  }
  return LOCAL_DATABASE_URL;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    throw new Error(`Invalid environment configuration:\n${z.prettifyError(parsed.error)}`);
  }
  const { NODE_ENV, PORT, TMDB_READ_TOKEN, DEMO_PASSWORD, CLIENT_IP_HEADER, WEB_ROOT } =
    parsed.data;
  return {
    NODE_ENV,
    PORT,
    DATABASE_URL: databaseUrl(parsed.data),
    TMDB_READ_TOKEN,
    DEMO_PASSWORD,
    CLIENT_IP_HEADER,
    WEB_ROOT,
  };
}
