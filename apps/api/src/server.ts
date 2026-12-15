import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { createPool } from './db/index.js';
import { createMovieProvider } from './movies/provider.js';

const config = loadConfig();
const pool = createPool(config.DATABASE_URL, (error) => {
  app.log.error({ err: error }, 'Idle database client error');
});
const movieProvider = createMovieProvider(config.TMDB_READ_TOKEN);
const app = await buildApp({
  pool,
  movieProvider,
  secureCookies: config.NODE_ENV === 'production',
  clientIpHeader: config.CLIENT_IP_HEADER,
  webRoot: config.WEB_ROOT,
});
app.log.info(`Movie search source: ${movieProvider.source}`);

const shutdown = async (signal: string): Promise<void> => {
  app.log.info(`${signal} received, shutting down`);
  await app.close();
  await pool.end();
  process.exit(0);
};

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

await app.listen({ port: config.PORT, host: '0.0.0.0' });
