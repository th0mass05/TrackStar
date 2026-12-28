import { buildRegistry, type ModuleDef } from '../shared/module.ts';

const found = import.meta.glob<ModuleDef>('../modules/*/index.ts', { eager: true, import: 'default' });

export const modules = buildRegistry(
  Object.entries(found).map(([path, def]) => ({ folder: path.split('/').at(-2) ?? '', def })),
);
