import crypto from 'node:crypto';
import { env } from '../config/env.js';
import type { UserRole } from '../types/models.js';

export interface AuthTokenPayload {
  sub: string;
  email: string;
  role: UserRole;
  fullName: string;
  provider: 'cognito' | 'local';
  iat: number;
  exp: number;
}

const b64url = (input: Buffer | string) =>
  Buffer.from(input).toString('base64url');

const unb64url = (input: string) => Buffer.from(input, 'base64url');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string | null): boolean {
  if (!stored || !stored.startsWith('scrypt:')) return false;
  const parts = stored.split(':');
  if (parts.length !== 3) return false;
  const [, salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export function signJwt(
  payload: Omit<AuthTokenPayload, 'iat' | 'exp'>,
  expiresInSeconds = 60 * 60 * 12
): string {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = b64url(JSON.stringify({ ...payload, iat: now, exp: now + expiresInSeconds }));
  const data = `${header}.${body}`;
  const sig = crypto.createHmac('sha256', env.jwtSecret).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifyLocalJwt(token: string): AuthTokenPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, body, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', env.jwtSecret)
      .update(`${header}.${body}`)
      .digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(unb64url(body).toString('utf8')) as AuthTokenPayload;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

interface JwkKey extends crypto.JsonWebKey {
  kid?: string;
}

let cachedJwks: { keys: JwkKey[]; fetchedAt: number } | null = null;

async function fetchCognitoJwks(): Promise<JwkKey[]> {
  if (cachedJwks && Date.now() - cachedJwks.fetchedAt < 60 * 60 * 1000) {
    return cachedJwks.keys;
  }
  const url = `${env.cognito.issuer}/.well-known/jwks.json`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch Cognito JWKS: ${res.status}`);
  }
  const json = (await res.json()) as { keys: JwkKey[] };
  cachedJwks = { keys: json.keys, fetchedAt: Date.now() };
  return json.keys;
}

export async function verifyCognitoJwt(token: string): Promise<Record<string, unknown> | null> {
  if (!env.cognito.issuer || !env.cognito.clientId) return null;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, sigB64] = parts;
    const header = JSON.parse(unb64url(headerB64).toString('utf8')) as { kid?: string; alg?: string };
    if (header.alg !== 'RS256' || !header.kid) return null;

    const keys = await fetchCognitoJwks();
    const jwk = keys.find((k) => k.kid === header.kid);
    if (!jwk) return null;

    const publicKey = crypto.createPublicKey({ key: jwk, format: 'jwk' });
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const isValid = verifier.verify(publicKey, unb64url(sigB64));
    if (!isValid) return null;

    const claims = JSON.parse(unb64url(payloadB64).toString('utf8')) as Record<string, unknown>;
    const now = Math.floor(Date.now() / 1000);
    if (typeof claims.exp !== 'number' || claims.exp < now) return null;
    if (claims.iss !== env.cognito.issuer) return null;
    const aud = claims.aud || claims.client_id;
    if (aud !== env.cognito.clientId) return null;
    return claims;
  } catch {
    return null;
  }
}

export function signFileToken(payload: {
  storageKey: string;
  action: 'upload' | 'download';
  fileName: string;
  mimeType: string;
  maxBytes?: number;
  ownerId: string;
  exp: number;
}): string {
  const body = b64url(JSON.stringify(payload));
  const sig = crypto
    .createHmac('sha256', env.fileSigningSecret)
    .update(body)
    .digest('base64url');
  return `${body}.${sig}`;
}

export function verifyFileToken(token: string): {
  storageKey: string;
  action: 'upload' | 'download';
  fileName: string;
  mimeType: string;
  maxBytes?: number;
  ownerId: string;
  exp: number;
} | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [body, sig] = parts;
    const expected = crypto
      .createHmac('sha256', env.fileSigningSecret)
      .update(body)
      .digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(unb64url(body).toString('utf8'));
    if (typeof parsed.exp !== 'number' || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

// Simple sliding-window in-memory rate limiter (complemented by API Gateway throttling in AWS).
const buckets = new Map<string, number[]>();

export function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const windowStart = now - env.rateLimit.windowMs;
  const list = (buckets.get(key) || []).filter((ts) => ts > windowStart);
  if (list.length >= env.rateLimit.maxRequests) {
    buckets.set(key, list);
    return false;
  }
  list.push(now);
  buckets.set(key, list);
  return true;
}

export function makeInitials(fullName: string): string {
  const parts = fullName
    .replace(/^(Dr\.|Prof\.|Mr\.|Ms\.|Mrs\.)\s*/i, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'CT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
