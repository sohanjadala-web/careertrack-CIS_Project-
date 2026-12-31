# CareerTrack — Internship & Industrial Training Management System

A full-stack, cloud-architected university Internship and Industrial Training Management System built with **React + TypeScript + Vite + Tailwind CSS** and **AWS Lambda + API Gateway + Node.js + MySQL (RDS) + S3 + Cognito + SES/SNS**.

## Quick Start (Local Development)

```bash
# 1. Install dependencies for backend and frontend
npm run install:all

# 2. Optional: configure environment variables
cp .env.example backend/.env

# 3. Start both backend API (http://localhost:4000) and frontend (http://localhost:5173)
npm run dev
```

When AWS environment variables are not set and `ALLOW_LOCAL_FALLBACK=true` (default in dev), CareerTrack runs in **Local Demo Mode** using a persistent relational JSON store mirroring the exact 15-table MySQL schema, scrypt password hashing + signed JWT auth, and HMAC-signed local document upload/download tokens. The UI displays the live connection mode honestly under **System Status**.

### Local Demo Accounts (Development Seed Only)
Initialized by `backend/src/data/seedData.ts` using `LOCAL_SEED_PASSWORD` (default `ChangeMe@2026!`):
- **Student:** `aarav.patel@student.careertrack.edu`
- **Faculty Coordinator:** `priya.nair@careertrack.edu`
- **Administrator:** `admin@careertrack.edu`

> Change `LOCAL_SEED_PASSWORD` in `backend/.env` or configure Amazon Cognito for production deployments. Never use demo accounts in production.

## Scripts
- `npm run dev` — Start backend & frontend concurrently
- `npm run build` — Type-check and build both packages
- `npm test` — Run backend API, RBAC, duplicate prevention, and workflow tests
- `npm run db:migrate` — Apply MySQL schema (`-- --seed` to add seed records) to Amazon RDS

## Documentation
- [Architecture & RBAC Model](docs/ARCHITECTURE.md)
- [REST API Reference](docs/API.md)
- [AWS Deployment Guide](docs/AWS_DEPLOYMENT_GUIDE.md)
- [AWS SAM Template](infra/template.yaml)
- [MySQL 8 Schema](database/migrations/001_initial_schema.sql)
