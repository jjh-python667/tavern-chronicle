import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { createServerApp, type RuntimeNetworkState } from './app.js';

const HOST = process.env.HOST || '127.0.0.1';
const PORT = process.env.PORT !== undefined && process.env.PORT !== '' ? Number(process.env.PORT) : 3456;
const DATA_DIR = process.env.DATA_DIR || join(homedir(), '.tavern-chronicle');
const DB_PATH = process.env.DB_PATH || join(DATA_DIR, 'chronicle.db');
const GM_TOKEN = process.env.GM_TOKEN || undefined;
const JOIN_RATE_LIMIT_PER_MIN =
  process.env.JOIN_RATE_LIMIT_PER_MIN && Number.isFinite(Number(process.env.JOIN_RATE_LIMIT_PER_MIN))
    ? Math.max(1, Math.floor(Number(process.env.JOIN_RATE_LIMIT_PER_MIN)))
    : undefined;

function resolveStaticDir(): string | undefined {
  if (process.env.STATIC_DIR) return process.env.STATIC_DIR;
  const currentDir = dirname(fileURLToPath(import.meta.url));
  const candidate = resolve(currentDir, '../../web/dist');
  return existsSync(join(candidate, 'index.html')) ? candidate : undefined;
}

async function main() {
  const staticDir = resolveStaticDir();
  const runtimeInfo: RuntimeNetworkState = {
    host: HOST,
    port: PORT,
    staticUiReady: Boolean(staticDir)
  };
  const { app } = await createServerApp({
    dbPath: DB_PATH,
    staticDir,
    gmToken: GM_TOKEN,
    joinRateLimitPerMin: JOIN_RATE_LIMIT_PER_MIN,
    runtimeInfo
  });

  const shutdown = async () => {
    await app.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  await app.listen({ host: HOST, port: PORT });
  const address = app.server.address();
  const actualPort = typeof address === 'object' && address ? address.port : PORT;
  runtimeInfo.port = actualPort;

  const connectHost = HOST === '0.0.0.0' || HOST === '::' ? '127.0.0.1' : HOST;
  const url = `http://${connectHost}:${actualPort}`;
  console.log(`TAVERN_SERVER_READY ${JSON.stringify({ url, port: actualPort, host: HOST })}`);
  console.log(`[tavern-server] listening on ${url} (bind=${HOST}, static=${staticDir ?? 'none'}, db=${DB_PATH})`);
}

main().catch((err) => {
  console.error('[tavern-server] fatal startup error:', err);
  process.exit(1);
});
