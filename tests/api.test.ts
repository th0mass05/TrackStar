import { expect, test } from 'vitest';
import type { ModuleState } from '../src/shared/api.ts';
import { buildApp } from '../src/server/app.ts';
import { openDb } from '../src/server/db.ts';

test('a new database has a schema but no tracked data', () => {
  const db = openDb(':memory:');
  for (const table of ['daily_values', 'records', 'targets', 'training_sessions', 'training_exercises']) {
    expect(db.prepare(`SELECT count(*) FROM ${table}`).pluck().get()).toBe(0);
  }
});

test('turning a module off is saved and keeps its data', async () => {
  const db = openDb(':memory:');
  const app = buildApp(db);
  db.prepare(
    "INSERT INTO daily_values (user_id, date, module_id, field_id, value) VALUES (1, '2026-01-01', 'steps', 'steps', '9000')",
  ).run();

  const put = await app.inject({ method: 'PUT', url: '/api/modules/steps', payload: { enabled: false } });
  expect(put.statusCode).toBe(200);

  const list = (await app.inject('/api/modules')).json<ModuleState[]>();
  expect(list.find((m) => m.id === 'steps')?.enabled).toBe(false);
  expect(db.prepare('SELECT value FROM daily_values').pluck().get()).toBe('9000');
});

test('unknown modules and invalid bodies are rejected', async () => {
  const app = buildApp(openDb(':memory:'));
  const put = (url: string, payload: object) => app.inject({ method: 'PUT', url, payload });
  expect((await put('/api/modules/nope', { enabled: true })).statusCode).toBe(404);
  expect((await put('/api/modules/steps', {})).statusCode).toBe(400);
});

test('impossible dates are rejected', () => {
  const insert = openDb(':memory:').prepare(
    "INSERT INTO daily_values (user_id, date, module_id, field_id, value) VALUES (1, ?, 'steps', 'steps', '1')",
  );
  expect(() => insert.run('2026-02-30')).toThrow('CHECK');
  expect(() => insert.run('28/12/2026')).toThrow('CHECK');
});
