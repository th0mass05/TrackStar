import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import Database from 'better-sqlite3';
import { migrationSources } from './registry.ts';

export type Db = Database.Database;

export function openDb(path: string): Db {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  migrate(db);
  return db;
}

/** Runs each new .sql file once, in name order. Never edit a file that has already run. */
function migrate(db: Db): void {
  db.exec('CREATE TABLE IF NOT EXISTS migrations (id TEXT PRIMARY KEY)');
  const applied = new Set(db.prepare('SELECT id FROM migrations').pluck().all());

  for (const { name, dir } of migrationSources) {
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
      const id = `${name}/${file}`;
      if (applied.has(id)) continue;
      db.transaction(() => {
        db.exec(readFileSync(join(dir, file), 'utf8'));
        db.prepare('INSERT INTO migrations (id) VALUES (?)').run(id);
      })();
    }
  }
}
