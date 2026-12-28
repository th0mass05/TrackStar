// Applies new files in supabase/migrations to the project in .env.local.
// Pass --dry-run to list them without changing anything.
import { spawnSync } from 'node:child_process';

const url = process.env.POSTGRES_URL_NON_POOLING;
if (!url) {
  console.error('Set POSTGRES_URL_NON_POOLING in .env.local.');
  process.exit(1);
}
const { status } = spawnSync(
  process.execPath,
  [process.env.npm_execpath, 'exec', '--yes', '--', 'supabase@3', 'db', 'push', '--db-url', url, ...process.argv.slice(2)],
  { stdio: 'inherit' },
);
process.exit(status ?? 1);
