import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../config/env.js';
import { badRequest, forbidden } from '../lib/errors.js';
import { signFileToken, verifyFileToken } from '../lib/security.js';

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.doc', '.docx']);
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

const LOCAL_UPLOAD_ROOT = path.join(env.localDataDir, 'uploads');

let s3Client: S3Client | null = null;
export const isS3Configured = () => Boolean(env.s3.bucketName);

function getS3Client() {
  if (!s3Client) {
    s3Client = new S3Client({ region: env.awsRegion });
  }
  return s3Client;
}

export function sanitizeFileName(name: string): string {
  return path.basename(name).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 160);
}

export function validateDocumentUpload(fileName: string, mimeType: string, sizeBytes: number) {
  const safeName = sanitizeFileName(fileName);
  const ext = path.extname(safeName).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw badRequest('Only PDF, DOC, and DOCX files are allowed.');
  }
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    throw badRequest('Unsupported file MIME type. Upload a valid PDF, DOC, or DOCX document.');
  }
  const maxBytes = env.s3.maxUploadSizeMb * 1024 * 1024;
  if (sizeBytes <= 0 || sizeBytes > maxBytes) {
    throw badRequest(`File size must be between 1 byte and ${env.s3.maxUploadSizeMb} MB.`);
  }
  return safeName;
}

export async function createUploadTarget(params: {
  ownerId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  baseApiUrl: string;
}) {
  const safeName = validateDocumentUpload(params.fileName, params.mimeType, params.sizeBytes);
  const uniqueId = crypto.randomUUID();
  const storageKey = `documents/${params.ownerId}/${uniqueId}-${safeName}`;
  const expiresIn = env.s3.presignExpirySeconds;

  if (isS3Configured()) {
    // Bucket enforces default AES-256 SSE, so browser PUT presigned URLs don't require extra headers.
    const command = new PutObjectCommand({
      Bucket: env.s3.bucketName,
      Key: storageKey,
      ContentType: params.mimeType,
    });
    const uploadUrl = await getSignedUrl(getS3Client(), command, {
      expiresIn,
      signableHeaders: new Set(['content-type']),
    });
    return {
      provider: 's3' as const,
      storageKey,
      safeName,
      uploadUrl,
      method: 'PUT' as const,
      expiresIn,
    };
  }

  const token = signFileToken({
    storageKey,
    action: 'upload',
    fileName: safeName,
    mimeType: params.mimeType,
    maxBytes: env.s3.maxUploadSizeMb * 1024 * 1024,
    ownerId: params.ownerId,
    exp: Math.floor(Date.now() / 1000) + expiresIn,
  });

  return {
    provider: 'local' as const,
    storageKey,
    safeName,
    uploadUrl: `${params.baseApiUrl}/documents/local-upload/${token}`,
    method: 'PUT' as const,
    expiresIn,
  };
}

export async function createDownloadTarget(params: {
  storageKey: string;
  storageProvider: 's3' | 'local';
  fileName: string;
  mimeType: string;
  ownerId: string;
  baseApiUrl: string;
}) {
  const expiresIn = env.s3.presignExpirySeconds;
  if (params.storageProvider === 's3' && isS3Configured()) {
    const command = new GetObjectCommand({
      Bucket: env.s3.bucketName,
      Key: params.storageKey,
      ResponseContentDisposition: `inline; filename="${sanitizeFileName(params.fileName)}"`,
    });
    const downloadUrl = await getSignedUrl(getS3Client(), command, { expiresIn });
    return { provider: 's3' as const, downloadUrl, expiresIn };
  }

  const token = signFileToken({
    storageKey: params.storageKey,
    action: 'download',
    fileName: sanitizeFileName(params.fileName),
    mimeType: params.mimeType,
    ownerId: params.ownerId,
    exp: Math.floor(Date.now() / 1000) + expiresIn,
  });
  return {
    provider: 'local' as const,
    downloadUrl: `${params.baseApiUrl}/documents/local-download/${token}`,
    expiresIn,
  };
}

function resolveSafeLocalPath(storageKey: string): string {
  const normalized = path.normalize(storageKey).replace(/^(\.\.(\/|\\|$))+/, '');
  const full = path.resolve(LOCAL_UPLOAD_ROOT, normalized);
  if (!full.startsWith(path.resolve(LOCAL_UPLOAD_ROOT))) {
    throw forbidden('Invalid document path.');
  }
  return full;
}

export function writeLocalUploadedBytes(token: string, body: Buffer) {
  const payload = verifyFileToken(token);
  if (!payload || payload.action !== 'upload') {
    throw forbidden('Upload link is invalid or expired.');
  }
  if (payload.maxBytes && body.length > payload.maxBytes) {
    throw badRequest('Uploaded file exceeds allowed size limit.');
  }
  const targetPath = resolveSafeLocalPath(payload.storageKey);
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.writeFileSync(targetPath, body);
  return payload;
}

export function readLocalDocumentBytes(token: string): {
  bytes: Buffer;
  fileName: string;
  mimeType: string;
} {
  const payload = verifyFileToken(token);
  if (!payload || payload.action !== 'download') {
    throw forbidden('Download link is invalid or expired.');
  }
  const targetPath = resolveSafeLocalPath(payload.storageKey);
  if (fs.existsSync(targetPath)) {
    return {
      bytes: fs.readFileSync(targetPath),
      fileName: payload.fileName,
      mimeType: payload.mimeType,
    };
  }
  // Generate a clean placeholder PDF ONLY for seeded demo documents so faculty previews work cleanly.
  if (payload.storageKey.includes('seed-')) {
    const text = `CareerTrack Demo Document\nFile: ${payload.fileName}\nStorage Key: ${payload.storageKey}\nNote: This is a sample placeholder generated in Local Demo Mode.`;
    const pdfBuffer = buildMinimalPdf(text);
    return { bytes: pdfBuffer, fileName: payload.fileName, mimeType: 'application/pdf' };
  }
  throw badRequest('Stored file bytes not found. Please re-upload the document.');
}

function buildMinimalPdf(text: string): Buffer {
  const escaped = text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const lines = escaped.split('\n');
  const streamLines = lines
    .map((line, i) => `BT /F1 12 Tf 50 ${740 - i * 20} Td (${line}) Tj ET`)
    .join('\n');
  const objs = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R >> >> /MediaBox [0 0 612 792] /Contents 5 0 R >> endobj',
    '4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
    `5 0 obj << /Length ${Buffer.byteLength(streamLines, 'utf8')} >> stream\n${streamLines}\nendstream endobj`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  for (const obj of objs) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj + '\n';
  }
  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) {
    pdf += String(off).padStart(10, '0') + ' 00000 n \n';
  }
  pdf += `trailer << /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(pdf, 'utf8');
}
