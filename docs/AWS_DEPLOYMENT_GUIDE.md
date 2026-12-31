# CareerTrack — AWS Deployment Guide

> **Important:** The repository ships with full AWS SDK v3 integrations and infrastructure-as-code (`infra/template.yaml`). AWS services are **only** active after you provision them in your AWS account and supply environment variables.

## Step 1: Amazon Cognito (Authentication & RBAC)
1. Create a Cognito User Pool in your region (e.g., `ap-south-1`).
2. Enable email sign-in and self-service password reset.
3. Create three User Pool Groups: `student`, `faculty`, `admin`.
4. Create an App Client with `ALLOW_USER_PASSWORD_AUTH` and `ALLOW_REFRESH_TOKEN_AUTH` (no client secret for public web SPAs).
5. Record `COGNITO_USER_POOL_ID` and `COGNITO_CLIENT_ID`.

## Step 2: Amazon RDS (MySQL 8.0)
1. Provision a private RDS MySQL 8.0 instance (e.g., `db.t4g.micro` for dev/demo).
2. Restrict inbound port `3306` in the DB security group to the Lambda execution security group (or your migration bastion IP).
3. Copy `.env.example` to `backend/.env` and set `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, and `DB_SSL=true`.
4. Run migrations and optional seed data:
   ```bash
   node database/migrate.mjs --seed
   ```

## Step 3: Amazon S3 (Private Document Storage)
The SAM template creates a private S3 bucket with:
- All 4 public access blocks enabled
- AES-256 server-side encryption
- Versioning enabled
- CORS restricted to your frontend origin (`ALLOWED_ORIGINS`)

All uploads and downloads use short-lived presigned URLs (`S3_PRESIGN_EXPIRY_SECONDS=300`).

## Step 4: Amazon SES & SNS (Notifications)
1. Verify your sender address in Amazon SES (e.g., `noreply@youruniversity.edu`).
2. Request SES production access if sending to unverified student addresses.
3. The SAM template provisions an SNS topic (`careertrack-alerts-<stage>`) for institutional alerts. Subscribe email or SMS endpoints as needed.

## Step 5: Deploy API Gateway + AWS Lambda (SAM)
```bash
npm run build:backend
cd infra
sam build --use-container
sam deploy --guided
```
Supply your Cognito IDs, RDS credentials, `AllowedOrigins`, and `SesFromEmail` when prompted.

## Step 6: Host the React Frontend
```bash
cd frontend
# Set VITE_API_BASE_URL to the ApiEndpoint output from SAM + /api
npm run build
```
Deploy `frontend/dist` to **Amazon S3 + CloudFront** or **AWS Amplify Hosting** with SPA fallback routing (`/* -> /index.html`).

## Step 7: Monitoring & Least-Privilege Security
- Lambda writes structured JSON logs to CloudWatch (`/aws/lambda/careertrack-api-<stage>`).
- Review IAM policy in [lambda-least-privilege.json](../infra/iam-policies/lambda-least-privilege.json) before production cutover.
- Set `ALLOW_LOCAL_FALLBACK=false` in production so misconfigured services fail closed.
