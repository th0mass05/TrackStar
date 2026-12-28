import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildRegistry, type ModuleDef } from '../shared/module.ts';

const modulesUrl = new URL('../modules/', import.meta.url);

const folders = readdirSync(modulesUrl, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

export const modules: ModuleDef[] = buildRegistry(
  await Promise.all(
    folders.map(async (folder) => {
      const { default: def } = await import(new URL(`${folder}/index.ts`, modulesUrl).href);
      return { folder, def: def as ModuleDef };
    }),
  ),
);

/** Core first, because module tables may reference core ones. */
export const migrationSources = [
  { name: 'core', dir: fileURLToPath(new URL('./migrations/', import.meta.url)) },
  ...folders.map((name) => ({ name, dir: fileURLToPath(new URL(`${name}/migrations/`, modulesUrl)) })),
].filter(({ dir }) => existsSync(dir));
