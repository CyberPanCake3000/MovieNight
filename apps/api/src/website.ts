import { sep } from 'node:path';
import compress from '@fastify/compress';
import helmet from '@fastify/helmet';
import fastifyStatic from '@fastify/static';
import type { FastifyInstance } from 'fastify';

export const API_PREFIX = '/api';

const isPageRequest = (method: string, path: string) =>
  (method === 'GET' || method === 'HEAD') &&
  path !== API_PREFIX &&
  !path.startsWith(`${API_PREFIX}/`) &&
  !path.slice(path.lastIndexOf('/')).includes('.');

export async function registerWebsite(app: FastifyInstance, root: string): Promise<void> {
  await app.register(compress);
  await app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        imgSrc: ["'self'", 'data:', 'https://image.tmdb.org'],
        upgradeInsecureRequests: null,
      },
    },
  });
  await app.register(fastifyStatic, {
    root,
    cacheControl: false,
    setHeaders: (reply, path) => {
      reply.header(
        'cache-control',
        path.includes(`${sep}assets${sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache',
      );
    },
  });

  app.setNotFoundHandler((request, reply) => {
    const path = request.url.split('?')[0] ?? '/';
    if (isPageRequest(request.method, path)) return reply.sendFile('index.html');
    return reply.code(404).send({ error: 'not_found' });
  });
}
