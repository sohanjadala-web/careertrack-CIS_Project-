import crypto from 'node:crypto';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const bool = (v: string | undefined, fallback: boolean): boolean => {
  if (v === undefined || v === '') return fallback;
  return v.toLowerCase() === 'true' || v === '1';
};

const num = (v: string | undefined, fallback: number): number => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

const nodeEnv = process.env.NODE_ENV || 'development';
const allowLocalFallback = bool(process.env.ALLOW_LOCAL_FALLBACK, nodeEnv !== 'production');

// In local dev fallback mode, generate ephemeral secrets if not supplied so nothing is hardcoded.
const runtimeJwtSecret = process.env.APP_JWT_SECRET || crypto.randomBytes(32).toString('hex');
const runtimeFileSecret = process.env.FILE_SIGNING_SECRET || crypto.randomBytes(32).toString('hex');

export const env = {
  nodeEnv,
  port: num(process.env.PORT, 4000),
  allowedOrigins: (process.env.ALLOWED_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  allowLocalFallback,
  jwtSecret: runtimeJwtSecret,
  fileSigningSecret: runtimeFileSecret,
  localSeedPassword: process.env.LOCAL_SEED_PASSWORD || 'ChangeMe@2026!',
  awsRegion: process.env.AWS_REGION || process.env.BUCKET_REGION || 'ap-south-1',
  cloudWatchLogGroup: process.env.CLOUDWATCH_LOG_GROUP || '/aws/lambda/careertrack-api',
  cognito: {
    userPoolId: process.env.COGNITO_USER_POOL_ID || '',
    clientId: process.env.COGNITO_CLIENT_ID || '',
    issuer:
      process.env.COGNITO_ISSUER ||
      (process.env.COGNITO_USER_POOL_ID
        ? `https://cognito-idp.${process.env.AWS_REGION || process.env.BUCKET_REGION || 'ap-south-1'}.amazonaws.com/${process.env.COGNITO_USER_POOL_ID}`
        : ''),
  },
  db: {
    host: process.env.DB_HOST || '',
    port: num(process.env.DB_PORT, 3306),
    name: process.env.DB_NAME || 'careertrack',
    user: process.env.DB_USER || '',
    password: process.env.DB_PASSWORD || '',
    ssl: bool(process.env.DB_SSL, true),
  },
  s3: {
    bucketName: process.env.S3_BUCKET_NAME || process.env.BUCKET_NAME || '',
    presignExpirySeconds: num(process.env.S3_PRESIGN_EXPIRY_SECONDS, 300),
    maxUploadSizeMb: num(process.env.MAX_UPLOAD_SIZE_MB, 10),
  },
  notifications: {
    sesFromEmail: process.env.SES_FROM_EMAIL || '',
    snsTopicArn: process.env.SNS_TOPIC_ARN || '',
  },
  rateLimit: {
    windowMs: num(process.env.RATE_LIMIT_WINDOW_MS, 60_000),
    maxRequests: num(process.env.RATE_LIMIT_MAX_REQUESTS, 180),
  },
  localDataDir: process.env.LOCAL_DATA_DIR || path.resolve(__dirname, '../../.data'),
};

export const serviceStatus = () => {
  const cognitoConfigured = Boolean(env.cognito.userPoolId && env.cognito.clientId);
  const rdsConfigured = Boolean(env.db.host && env.db.user && env.db.name);
  const s3Configured = Boolean(env.s3.bucketName);
  const sesConfigured = Boolean(env.notifications.sesFromEmail);
  const snsConfigured = Boolean(env.notifications.snsTopicArn);
  const cloudWatchActive = Boolean(
    process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.AMPLIFY_APP_NAME
  );

  return {
    environment: env.nodeEnv,
    region: env.awsRegion,
    allowLocalFallback: env.allowLocalFallback,
    services: {
      auth: {
        name: 'Amazon Cognito',
        configured: cognitoConfigured,
        mode: cognitoConfigured ? 'live' : 'local-demo',
        detail: cognitoConfigured
          ? `User Pool ${env.cognito.userPoolId}`
          : 'Cognito env vars not set; using local scrypt + signed JWT auth.',
      },
      database: {
        name: 'Amazon RDS (MySQL)',
        configured: rdsConfigured,
        mode: rdsConfigured ? 'live' : 'local-demo',
        detail: rdsConfigured
          ? `MySQL endpoint ${env.db.host}/${env.db.name}`
          : 'DB_HOST/DB_USER not set; using persistent local relational JSON store mirroring 15 MySQL tables.',
      },
      storage: {
        name: 'Amazon S3',
        configured: s3Configured,
        mode: s3Configured ? 'live' : 'local-demo',
        detail: s3Configured
          ? `Private bucket ${env.s3.bucketName} (presigned ${env.s3.presignExpirySeconds}s)`
          : 'S3_BUCKET_NAME not set; using local private disk store with HMAC-signed time-limited URLs.',
      },
      email: {
        name: 'Amazon SES',
        configured: sesConfigured,
        mode: sesConfigured ? 'live' : 'local-demo',
        detail: sesConfigured
          ? `Sender ${env.notifications.sesFromEmail}`
          : 'SES_FROM_EMAIL not set; notifications persisted in-app as queued-local.',
      },
      alerts: {
        name: 'Amazon SNS',
        configured: snsConfigured,
        mode: snsConfigured ? 'live' : 'local-demo',
        detail: snsConfigured
          ? `Topic ${env.notifications.snsTopicArn.split(':').pop()}`
          : 'SNS_TOPIC_ARN not set; topic fan-out disabled in local mode.',
      },
      logging: {
        name: 'Amazon CloudWatch',
        configured: cloudWatchActive,
        mode: cloudWatchActive ? 'live' : 'local-demo',
        detail: cloudWatchActive
          ? `Log group ${env.cloudWatchLogGroup}`
          : 'Structured JSON logs emitted to stdout (CloudWatch-ready in Lambda).',
      },
    },
  };
};
