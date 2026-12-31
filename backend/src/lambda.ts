import { handleApiRequest } from './routes/router.js';
import { initDatabase } from './services/repository.js';

let dbInitPromise: Promise<void> | null = null;

interface HttpApiEventV2 {
  rawPath: string;
  rawQueryString?: string;
  headers?: Record<string, string | undefined>;
  queryStringParameters?: Record<string, string | undefined>;
  body?: string;
  isBase64Encoded?: boolean;
  requestContext?: {
    http?: { method?: string; sourceIp?: string };
    domainName?: string;
    stage?: string;
  };
}

export const handler = async (event: HttpApiEventV2) => {
  if (!dbInitPromise) dbInitPromise = initDatabase();
  await dbInitPromise;
  const method = (event.requestContext?.http?.method || 'GET').toUpperCase();
  const headers: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(event.headers || {})) {
    headers[k.toLowerCase()] = v;
  }

  const rawBody = event.body
    ? Buffer.from(event.body, event.isBase64Encoded ? 'base64' : 'utf8')
    : Buffer.alloc(0);

  const stage = event.requestContext?.stage && event.requestContext.stage !== '$default'
    ? `/${event.requestContext.stage}`
    : '';
  const domain = event.requestContext?.domainName || '';
  const baseApiUrl = domain ? `https://${domain}${stage}/api` : '/api';

  const query: Record<string, string> = {};
  for (const [k, v] of Object.entries(event.queryStringParameters || {})) {
    if (v !== undefined) query[k] = v;
  }

  const res = await handleApiRequest({
    method,
    path: event.rawPath || '/',
    query,
    headers,
    rawBody,
    ip: event.requestContext?.http?.sourceIp || null,
    baseApiUrl,
  });

  if (res.isBinary && Buffer.isBuffer(res.body)) {
    return {
      statusCode: res.statusCode,
      headers: res.headers || {},
      body: res.body.toString('base64'),
      isBase64Encoded: true,
    };
  }

  return {
    statusCode: res.statusCode,
    headers: {
      'Content-Type': 'application/json',
      ...(res.headers || {}),
    },
    body: res.body === null ? '' : JSON.stringify(res.body),
  };
};
