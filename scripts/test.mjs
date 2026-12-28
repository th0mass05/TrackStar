// Vitest fails on Windows when the working directory has a lowercase drive
// letter (c:\), which VS Code terminals often use. Run it from the real path.
import { spawnSync } from 'node:child_process';
import { realpathSync } from 'node:fs';

const { status } = spawnSync(
  process.execPath,
  ['node_modules/vitest/vitest.mjs', ...process.argv.slice(2)],
  { cwd: realpathSync.native('.'), stdio: 'inherit' },
);
process.exit(status ?? 1);
