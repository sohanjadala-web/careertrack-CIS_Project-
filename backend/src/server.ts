import http from 'node:http';
import { env, serviceStatus } from './config/env.js';
import { logger } from './lib/logger.js';
import { handleApiRequest } from './routes/router.js';
import { initDatabase } from './services/repository.js';

const dbReady = initDatabase().catch((err) => {
  logger.error('Database initialization failed', {
    error: err instanceof Error ? err.message : String(err),
  });
  if (!env.allowLocalFallback) {
    throw err;
  }
});

const server = http.createServer(async (req, res) => {
  await dbReady;
  const host = req.headers.host || `localhost:${env.port}`;
  const protoHeader = req.headers['x-forwarded-proto'];
  const proto = (Array.isArray(protoHeader) ? protoHeader[0] : protoHeader) || 'http';
  const url = new URL(req.url || '/', `${proto}://${host}`);

  const chunks: Buffer[] = [];
  req.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
  req.on('end', async () => {
    const rawBody = Buffer.concat(chunks);
    const headers: Record<string, string | undefined> = {};
    for (const [k, v] of Object.entries(req.headers)) {
      headers[k.toLowerCase()] = Array.isArray(v) ? v.join(',') : v;
    }
    const query: Record<string, string> = {};
    url.searchParams.forEach((v, k) => {
      query[k] = v;
    });

    const apiRes = await handleApiRequest({
      method: (req.method || 'GET').toUpperCase(),
      path: url.pathname,
      query,
      headers,
      rawBody,
      ip:
        (Array.isArray(req.headers['x-forwarded-for'])
          ? req.headers['x-forwarded-for'][0]
          : req.headers['x-forwarded-for']?.split(',')[0].trim()) ||
        req.socket.remoteAddress ||
        '127.0.0.1',
      baseApiUrl: `${proto}://${host}/api`,
    });

    const outHeaders: Record<string, string> = { ...(apiRes.headers || {}) };
    if (apiRes.isBinary && Buffer.isBuffer(apiRes.body)) {
      res.writeHead(apiRes.statusCode, outHeaders);
      res.end(apiRes.body);
      return;
    }

    if (!outHeaders['Content-Type']) {
      outHeaders['Content-Type'] = 'application/json; charset=utf-8';
    }
    res.writeHead(apiRes.statusCode, outHeaders);
    res.end(apiRes.body === null ? '' : JSON.stringify(apiRes.body));
  });
});

const listenHost = process.env.HOST || '0.0.0.0';
const listenPort = Number(process.env.PORT || env.port);

server.listen(listenPort, listenHost, () => {
  const status = serviceStatus();
  logger.info(`CareerTrack API listening on http://${listenHost}:${listenPort}`, {
    authMode: status.services.auth.mode,
    databaseMode: status.services.database.mode,
    storageMode: status.services.storage.mode,
    emailMode: status.services.email.mode,
    amplifyApp: process.env.AMPLIFY_APP_NAME || undefined,
    amplifyEnv: process.env.AMPLIFY_ENVIRONMENT_NAME || undefined,
  });
});
