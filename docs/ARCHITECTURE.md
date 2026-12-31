# CareerTrack — System Architecture

## 1. Three-Tier AWS Cloud Architecture

CareerTrack implements a strict, least-privilege three-tier cloud architecture suitable for university-scale internship and industrial training governance.

```mermaid
flowchart TB
  subgraph Clients["Presentation Layer"]
    S["Student Portal (React + TS)"]
    F["Faculty Portal (React + TS)"]
    A["Admin Portal (React + TS)"]
  end

  subgraph Edge["Identity & API Layer"]
    COG["Amazon Cognito (User Pool + RBAC Groups)"]
    APIGW["Amazon API Gateway (HTTP API + CORS)"]
  end

  subgraph Logic["Business Logic Layer"]
    LAM["AWS Lambda (Node.js + TypeScript Router)"]
    CW["Amazon CloudWatch (Structured JSON Logs)"]
  end

  subgraph Data["Data & Storage Layer"]
    RDS["Amazon RDS (MySQL 8.0, Normalized 15 Tables)"]
    S3["Amazon S3 (Private Bucket, AES-256, Presigned URLs)"]
  end

  subgraph Notify["Notifications Layer"]
    SES["Amazon SES (Transactional Email)"]
    SNS["Amazon SNS (Topic / Alert Fan-out)"]
  end

  S --> APIGW
  F --> APIGW
  A --> APIGW
  S -. "JWT Auth" .-> COG
  F -. "JWT Auth" .-> COG
  A -. "JWT Auth" .-> COG
  APIGW --> LAM
  LAM -. "JWKS Verify" .-> COG
  LAM --> RDS
  LAM --> S3
  LAM --> SES
  LAM --> SNS
  LAM --> CW
```

## 2. End-to-End Application Workflow

1. **Admin publishes opportunity** (`draft` -> `published`) with company, stipend, eligibility rules, skills, and deadline.
2. **Student discovers opportunity**, runs live eligibility check (CGPA, department, year, backlogs, deadline), and submits an application with resume/supporting documents.
3. **Duplicate prevention** enforced at both the API layer (`409 Conflict`) and MySQL schema (`UNIQUE (student_id, internship_id)`).
4. **Faculty coordinator reviews** assigned student applications, opens documents via time-limited presigned URLs, verifies/rejects documents, and approves or rejects applications with comments.
5. **Status history & notifications** record every transition with timestamps, actor ID, and comments, dispatching SES/SNS/in-app alerts.
6. **Progress monitoring**: approved students submit weekly progress reports and hours logged; faculty review and leave feedback.
7. **Certificate verification**: students upload completion certificates; faculty verify certificates, moving the application to `completed`.
8. **Analytics & export**: role-scoped Recharts analytics, CSV export (formula-injection protected), and PDF summary reports.

## 3. Role-Based Access Control (RBAC)

| Resource | Student | Faculty Coordinator | Administrator |
|---|---|---|---|
| Public opportunities | Read (published) | Read (all) | Read/Write/Delete |
| Applications | Own only (create/read) | Assigned students only (review) | All (read/override) |
| Documents | Own only (upload/read) | Assigned students only (verify) | All (read/verify) |
| Progress reports | Own only (create/read) | Assigned students only (review) | All (read) |
| Certificates | Own only (submit/read) | Assigned students only (verify) | All (read/verify) |
| Companies & Users | Denied | Read companies/assigned students | Full CRUD |
| Faculty assignments | Denied | Read own mentees | Assign/Reassign |
| Internship policies | Read | Read | Read/Update |
| Audit logs | Denied | Denied | Read |

## 4. Dual Runtime (Honest AWS vs. Local Demo Mode)

The backend reads AWS configuration strictly from environment variables (`backend/.env` or Lambda environment). It never pretends an AWS service is connected when unconfigured:

- `GET /api/system/status` reports the real mode of each service (`cognito` vs `local-demo`, `rds-mysql` vs `local-json-store`, `s3` vs `local-signed-store`, `ses-sns` vs `local-in-app`).
- In production (`ALLOW_LOCAL_FALLBACK=false`), missing AWS credentials fail closed rather than silently falling back.
