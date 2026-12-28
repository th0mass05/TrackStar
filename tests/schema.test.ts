import { readdirSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, expect, test } from 'vitest';

const ALICE = '00000000-0000-0000-0000-00000000000a';
const BOB = '00000000-0000-0000-0000-00000000000b';
const db = new PGlite();

/** Runs SQL the way Supabase does for a signed-in user, or a visitor if null. */
function as(user: string | null, sql: string) {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('test.uid', $1, true)", [user ?? '']);
    await tx.exec(`set local role ${user ? 'authenticated' : 'anon'}`);
    return (await tx.query<Record<string, unknown>>(sql)).rows;
  });
}

beforeAll(async () => {
  // Stand-ins for what Supabase provides, including its broad default grants.
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; grant usage on schema auth, public to anon, authenticated;
    create table auth.users (id uuid primary key);
    insert into auth.users values ('${ALICE}'), ('${BOB}');
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    alter default privileges in schema public grant all on tables to anon, authenticated;
  `);
  const dir = 'supabase/migrations';
  for (const file of readdirSync(dir).sort()) await db.exec(readFileSync(`${dir}/${file}`, 'utf8'));
}, 60_000);

test('every table has row-level security and starts empty', async () => {
  const { rows } = await db.query<{ relname: string; relrowsecurity: boolean }>(
    "select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'",
  );
  expect(rows).toHaveLength(11);
  for (const { relname, relrowsecurity } of rows) {
    expect(relrowsecurity, relname).toBe(true);
    expect((await db.query(`select * from public.${relname}`)).rows, relname).toEqual([]);
    await expect(as(null, `select * from public.${relname}`), relname).rejects.toThrow('permission denied');
  }
});

test('users see and change only their own rows', async () => {
  await as(ALICE, "insert into module_settings (module_id, enabled) values ('steps', true)");
  expect(await as(ALICE, 'select module_id from module_settings')).toEqual([{ module_id: 'steps' }]);
  expect(await as(BOB, 'select module_id from module_settings')).toEqual([]);
  expect(await as(BOB, 'update module_settings set enabled = false returning *')).toEqual([]);
  expect(await as(BOB, 'delete from module_settings returning *')).toEqual([]);
  await expect(
    as(BOB, `insert into module_settings (user_id, module_id, enabled) values ('${ALICE}', 'water', true)`),
  ).rejects.toThrow('row-level security');
});

test("a workout can't use another user's exercise", async () => {
  const [exercise] = await as(
    ALICE,
    "insert into training_exercises (name, main_muscle, default_load_type) values ('Bench press', 'chest', 'barbell') returning id",
  );
  const [session] = await as(
    BOB,
    "insert into training_sessions (date, session_type) values ('2026-01-01', 'Push') returning id",
  );
  await expect(
    as(
      BOB,
      `insert into training_session_exercises (session_id, exercise_id, position, load_type)
       values (${session?.id}, ${exercise?.id}, 1, 'barbell')`,
    ),
  ).rejects.toThrow('foreign key');
  await expect(
    as(
      ALICE,
      "insert into training_exercises (name, main_muscle, default_load_type) values ('bench PRESS', 'chest', 'barbell')",
    ),
  ).rejects.toThrow('duplicate key');
});

test('turning a module off keeps its options and data', async () => {
  await as(ALICE, "insert into daily_values (date, module_id, field_id, value) values ('2026-01-01', 'steps', 'steps', '9000')");
  await as(ALICE, `update module_settings set options = '{"a":1}'`);
  // The statement the app's upsert turns into.
  await as(
    ALICE,
    `insert into module_settings (module_id, enabled) values ('steps', false)
     on conflict (user_id, module_id) do update set module_id = excluded.module_id, enabled = excluded.enabled`,
  );
  expect(await as(ALICE, 'select enabled, options from module_settings')).toEqual([{ enabled: false, options: { a: 1 } }]);
  expect(await as(ALICE, 'select value from daily_values')).toEqual([{ value: 9000 }]);
});

test('a skipped answer is null, and JSON null and impossible dates are rejected', async () => {
  const insert = (date: string, value: string) =>
    as(ALICE, `insert into daily_values (date, module_id, field_id, value) values ('${date}', 'sleep', 'hours', ${value})`);
  await insert('2026-01-02', 'null');
  await expect(insert('2026-01-03', `'null'`)).rejects.toThrow('check constraint');
  await expect(insert('2026-02-30', `'8'`)).rejects.toThrow('out of range');
});
