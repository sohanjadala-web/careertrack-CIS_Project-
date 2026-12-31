# CareerTrack — REST API Reference

Base URL: `/api` (local dev: `http://localhost:4000/api`, AWS: `<ApiGatewayEndpoint>/api`).

All protected endpoints require `Authorization: Bearer <JWT>`.

## System & Health
- `GET /health` — Service liveness probe.
- `GET /system/status` — Honest status of Auth, Database, Storage, Email/SMS, and Logging modes (`live` vs `local-demo`).
- `GET /public/stats` — Aggregate public stats for the landing page.

## Authentication
- `POST /auth/register` — Register a student account (returns JWT + user).
- `POST /auth/login` — Authenticate with email and password.
- `POST /auth/forgot-password` — Initiate password reset (Cognito or local reset token preview in dev mode).
- `POST /auth/reset-password` — Complete password reset using verification code.
- `GET /auth/me` — Fetch current authenticated user & profile.
- `PUT /auth/profile` — Update user profile, skills, links, or phone.

## Internships & Companies
- `GET /internships` — List opportunities with `search`, `category`, `workMode`, `status`, `sort`, `page`, `limit`.
- `GET /internships/:id` — Internship details + live eligibility evaluation for authenticated students.
- `POST /internships` *(Admin)* — Create opportunity.
- `PUT /internships/:id` *(Admin)* — Update opportunity.
- `PATCH /internships/:id/status` *(Admin)* — Transition between `draft`, `published`, and `closed`.
- `DELETE /internships/:id` *(Admin)* — Delete opportunity.
- `GET /companies` — List partner companies.
- `POST /companies` *(Admin)* — Create partner company.
- `PUT /companies/:id` *(Admin)* — Update partner company.
- `DELETE /companies/:id` *(Admin)* — Delete company.

## Applications & Workflow
- `GET /applications` — Role-scoped list (Student: own, Faculty: assigned students, Admin: all).
- `GET /applications/:id` — Full application details + documents + status history + feedback.
- `POST /applications` *(Student)* — Submit application (validates deadline, eligibility, and prevents duplicates).
- `PATCH /applications/:id/review` *(Faculty/Admin)* — Update status (`under_review`, `approved`, `rejected`) with comments.

## Documents (S3 Presigned / Local Signed Tokens)
- `GET /documents` — Role-scoped document list.
- `POST /documents/upload-url` — Request a time-limited upload URL (`pdf`, `doc`, `docx`, validated size).
- `PUT /documents/local-upload/:token` — Local fallback binary upload endpoint using HMAC-signed token.
- `GET /documents/:id/download-url` — Request a time-limited download URL (authorization checked).
- `GET /documents/local-download/:token` — Local fallback binary download endpoint.
- `PATCH /documents/:id/verify` *(Faculty/Admin)* — Mark document `verified` or `rejected` with note.

## Progress Reports & Certificates
- `GET /progress-reports` — Role-scoped progress reports.
- `POST /progress-reports` *(Student)* — Submit weekly progress report for an approved application.
- `PATCH /progress-reports/:id/review` *(Faculty/Admin)* — Review report and submit feedback.
- `GET /certificates` — Role-scoped certificates.
- `POST /certificates` *(Student)* — Register completion certificate linked to uploaded document.
- `PATCH /certificates/:id/verify` *(Faculty/Admin)* — Verify or reject completion certificate (auto-completes application on verification).

## Notifications, Analytics & Administration
- `GET /notifications` — User notifications + unread count + preferences.
- `PATCH /notifications/:id/read` — Mark notification read.
- `POST /notifications/read-all` — Mark all read.
- `PUT /notifications/preferences` — Update email/SNS/category preferences.
- `GET /analytics/summary` — Role-scoped dashboard KPIs & Recharts time-series datasets.
- `GET /reports/export?format=csv&type=applications|students|departments` — Safe CSV export.
- `GET /admin/users` *(Admin)* — List all accounts.
- `POST /admin/users` *(Admin)* — Create faculty/student/admin account.
- `PATCH /admin/users/:id/status` *(Admin)* — Activate/deactivate account.
- `GET /admin/assignments` *(Admin/Faculty)* — List faculty-student assignments.
- `POST /admin/assignments` *(Admin)* — Assign a faculty coordinator to a student.
- `GET /admin/policies` — Fetch current internship eligibility policy.
- `PUT /admin/policies` *(Admin)* — Update policies.
- `GET /admin/audit-logs` *(Admin)* — Fetch paginated audit log entries.
- `GET /faculty/students` *(Faculty/Admin)* — List assigned students and stats.
