import { fileURLToPath } from 'node:url';
import { buildApp } from './app.ts';
import { openDb } from './db.ts';

const dbPath = process.env.TRACKSTAR_DB ?? fileURLToPath(new URL('../../data/trackstar.db', import.meta.url));
// There is no login, so only this computer can connect unless HOST says otherwise.
const host = process.env.HOST ?? '127.0.0.1';
const port = Number(process.env.PORT ?? 3001);

const app = buildApp(openDb(dbPath));
console.log(`Trackstar API on ${await app.listen({ host, port })}`);
