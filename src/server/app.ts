import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import fastifyStatic from '@fastify/static';
import Fastify, { type FastifyInstance, type FastifyRequest } from 'fastify';
import type { ModuleState } from '../shared/api.ts';
import type { Db } from './db.ts';
import { modules } from './registry.ts';

/** The one place that decides whose data a request sees. Accounts would plug in here. */
function currentUserId(_request: FastifyRequest): number {
  return 1;
}

export function buildApp(db: Db): FastifyInstance {
  const app = Fastify();

  app.get('/api/modules', (request): ModuleState[] => {
    const rows = db
      .prepare('SELECT module_id, enabled FROM module_settings WHERE user_id = ?')
      .all(currentUserId(request)) as { module_id: string; enabled: number }[];
    const saved = new Map(rows.map((row) => [row.module_id, row.enabled === 1]));
    return modules.map(({ id, defaultEnabled }) => ({ id, enabled: saved.get(id) ?? defaultEnabled }));
  });

  app.put<{ Params: { id: string }; Body: { enabled: boolean } }>(
    '/api/modules/:id',
    {
      schema: {
        body: {
          type: 'object',
          required: ['enabled'],
          additionalProperties: false,
          properties: { enabled: { type: 'boolean' } },
        },
      },
    },
    (request, reply) => {
      const { id } = request.params;
      const { enabled } = request.body;
      if (!modules.some((module) => module.id === id)) {
        return reply.code(404).send({ error: `Unknown module "${id}"` });
      }
      db.prepare(
        `INSERT INTO module_settings (user_id, module_id, enabled) VALUES (?, ?, ?)
         ON CONFLICT (user_id, module_id) DO UPDATE SET enabled = excluded.enabled`,
      ).run(currentUserId(request), id, enabled ? 1 : 0);
      return reply.send({ id, enabled } satisfies ModuleState);
    },
  );

  // After `npm run build`, serve the web app from the same port.
  const dist = fileURLToPath(new URL('../../dist/', import.meta.url));
  if (existsSync(dist)) {
    app.register(fastifyStatic, { root: dist });
    app.setNotFoundHandler((request, reply) =>
      request.method === 'GET' && !request.url.startsWith('/api/')
        ? reply.sendFile('index.html')
        : reply.code(404).send({ error: 'Not found' }),
    );
  }
  return app;
}
