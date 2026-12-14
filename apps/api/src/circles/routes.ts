import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { currentUser, requireAuth } from '../auth/plugin.js';
import type { Database } from '../db/index.js';
import { listCircleTags } from '../tags/service.js';
import { assertCircleMember } from './access.js';
import { addMember, createCircle, leaveCircle, listMyCircles } from './service.js';

const circleParams = z.object({ circleId: z.uuid() });

export const circleRoutes: FastifyPluginCallbackZod<{ db: Database }> = (app, { db }, done) => {
  app.addHook('onRequest', requireAuth);

  app.get('/circles', async (request) => listMyCircles(db, currentUser(request).id));

  app.post(
    '/circles',
    { schema: { body: z.object({ name: z.string().trim().min(1).max(60) }) } },
    async (request, reply) => {
      const userId = currentUser(request).id;
      const id = await createCircle(db, userId, request.body.name);
      const created = (await listMyCircles(db, userId)).find((circle) => circle.id === id);
      return reply.code(201).send(created);
    },
  );

  app.post(
    '/circles/:circleId/members',
    {
      schema: {
        params: circleParams,
        body: z.object({ email: z.email().max(254) }),
      },
    },
    async (request, reply) => {
      const member = await addMember(
        db,
        request.params.circleId,
        currentUser(request).id,
        request.body.email,
      );
      return reply.code(201).send(member);
    },
  );

  app.delete(
    '/circles/:circleId/members/me',
    { schema: { params: circleParams } },
    async (request, reply) => {
      await leaveCircle(db, request.params.circleId, currentUser(request).id);
      return reply.code(204).send();
    },
  );

  app.get('/circles/:circleId/tags', { schema: { params: circleParams } }, async (request) => {
    await assertCircleMember(db, request.params.circleId, currentUser(request).id);
    return listCircleTags(db, request.params.circleId);
  });

  done();
};
