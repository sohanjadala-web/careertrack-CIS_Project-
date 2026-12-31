-- =====================================================================
-- CareerTrack — Normalized MySQL 8.0 Schema (Amazon RDS)
-- Migration: 001_initial_schema.sql
-- =====================================================================

CREATE TABLE IF NOT EXISTS users (
  id                VARCHAR(36)  NOT NULL,
  cognito_sub       VARCHAR(128) NULL UNIQUE,
  email             VARCHAR(190) NOT NULL UNIQUE,
  password_hash     VARCHAR(255) NULL,
  full_name         VARCHAR(150) NOT NULL,
  role              ENUM('student', 'faculty', 'admin') NOT NULL,
  department        VARCHAR(100) NOT NULL,
  phone             VARCHAR(30)  NULL,
  avatar_initials   VARCHAR(8)   NULL,
  is_active         BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  INDEX idx_users_role_dept (role, department),
  INDEX idx_users_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS student_profiles (
  user_id             VARCHAR(36)   NOT NULL,
  roll_number         VARCHAR(50)   NOT NULL UNIQUE,
  year_of_study       TINYINT       NOT NULL,
  semester            TINYINT       NOT NULL,
  cgpa                DECIMAL(3,2)  NOT NULL,
  active_backlogs     TINYINT       NOT NULL DEFAULT 0,
  skills_json         JSON          NOT NULL,
  bio                 TEXT          NULL,
  linkedin_url        VARCHAR(255)  NULL,
  github_url          VARCHAR(255)  NULL,
  portfolio_url       VARCHAR(255)  NULL,
  graduation_year     SMALLINT      NOT NULL,
  updated_at          DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (user_id),
  CONSTRAINT fk_student_profiles_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT chk_student_cgpa CHECK (cgpa >= 0.00 AND cgpa <= 10.00),
  CONSTRAINT chk_student_year CHECK (year_of_study BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS faculty_profiles (
  user_id            VARCHAR(36)  NOT NULL,
  employee_id        VARCHAR(50)  NOT NULL UNIQUE,
  designation        VARCHAR(100) NOT NULL,
  specialization     VARCHAR(150) NULL,
  office_room        VARCHAR(60)  NULL,
  max_students       SMALLINT     NOT NULL DEFAULT 25,
  updated_at         DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (user_id),
  CONSTRAINT fk_faculty_profiles_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS companies (
  id              VARCHAR(36)  NOT NULL,
  name            VARCHAR(180) NOT NULL,
  industry        VARCHAR(100) NOT NULL,
  website         VARCHAR(255) NULL,
  hq_location     VARCHAR(150) NOT NULL,
  contact_name    VARCHAR(120) NOT NULL,
  contact_email   VARCHAR(190) NOT NULL,
  contact_phone   VARCHAR(40)  NULL,
  description     TEXT         NULL,
  tier            ENUM('tier-1', 'tier-2', 'startup', 'research') NOT NULL DEFAULT 'tier-1',
  is_verified     BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at      DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at      DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_companies_name (name),
  INDEX idx_companies_industry (industry)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS internships (
  id                    VARCHAR(36)   NOT NULL,
  company_id            VARCHAR(36)   NOT NULL,
  title                 VARCHAR(180)  NOT NULL,
  category              VARCHAR(80)   NOT NULL,
  description           TEXT          NOT NULL,
  required_skills_json  JSON          NOT NULL,
  eligibility_text      TEXT          NOT NULL,
  min_cgpa              DECIMAL(3,2)  NOT NULL DEFAULT 6.00,
  allowed_depts_json    JSON          NOT NULL,
  min_year              TINYINT       NOT NULL DEFAULT 2,
  max_backlogs          TINYINT       NOT NULL DEFAULT 0,
  location              VARCHAR(150)  NOT NULL,
  work_mode             ENUM('onsite', 'remote', 'hybrid') NOT NULL,
  duration_weeks        SMALLINT      NOT NULL,
  duration_label        VARCHAR(60)   NOT NULL,
  stipend_monthly       INT           NOT NULL DEFAULT 0,
  positions             SMALLINT      NOT NULL DEFAULT 1,
  deadline              DATE          NOT NULL,
  contact_email         VARCHAR(190)  NOT NULL,
  status                ENUM('draft', 'published', 'closed') NOT NULL DEFAULT 'draft',
  created_by            VARCHAR(36)   NOT NULL,
  created_at            DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at            DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT fk_internships_company FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE RESTRICT,
  CONSTRAINT fk_internships_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT,
  INDEX idx_internships_status_deadline (status, deadline),
  INDEX idx_internships_category (category),
  INDEX idx_internships_company (company_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS faculty_assignments (
  id           VARCHAR(36) NOT NULL,
  faculty_id   VARCHAR(36) NOT NULL,
  student_id   VARCHAR(36) NOT NULL,
  assigned_by  VARCHAR(36) NOT NULL,
  assigned_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  is_active    BOOLEAN     NOT NULL DEFAULT TRUE,
  PRIMARY KEY (id),
  UNIQUE KEY uq_active_student_assignment (student_id, faculty_id),
  CONSTRAINT fk_fa_faculty FOREIGN KEY (faculty_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_fa_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_fa_admin   FOREIGN KEY (assigned_by) REFERENCES users(id) ON DELETE RESTRICT,
  INDEX idx_fa_faculty_active (faculty_id, is_active),
  INDEX idx_fa_student_active (student_id, is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS applications (
  id                VARCHAR(36)  NOT NULL,
  internship_id     VARCHAR(36)  NOT NULL,
  student_id        VARCHAR(36)  NOT NULL,
  status            ENUM('pending', 'under_review', 'approved', 'rejected', 'completed') NOT NULL DEFAULT 'pending',
  cover_letter      TEXT         NULL,
  expected_start    DATE         NULL,
  portfolio_link    VARCHAR(255) NULL,
  resume_doc_id     VARCHAR(36)  NULL,
  reviewed_by       VARCHAR(36)  NULL,
  reviewer_comment  TEXT         NULL,
  match_score       TINYINT      NOT NULL DEFAULT 0,
  applied_at        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  reviewed_at       DATETIME(3)  NULL,
  updated_at        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_application_student_internship (student_id, internship_id),
  CONSTRAINT fk_apps_internship FOREIGN KEY (internship_id) REFERENCES internships(id) ON DELETE RESTRICT,
  CONSTRAINT fk_apps_student    FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_apps_reviewer   FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_apps_status (status),
  INDEX idx_apps_applied_at (applied_at),
  INDEX idx_apps_internship (internship_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS application_status_history (
  id              VARCHAR(36) NOT NULL,
  application_id  VARCHAR(36) NOT NULL,
  from_status     VARCHAR(30) NULL,
  to_status       VARCHAR(30) NOT NULL,
  changed_by      VARCHAR(36) NOT NULL,
  comment         TEXT        NULL,
  created_at      DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT fk_ash_app  FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE,
  CONSTRAINT fk_ash_user FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE RESTRICT,
  INDEX idx_ash_app_time (application_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS documents (
  id                   VARCHAR(36)  NOT NULL,
  owner_id             VARCHAR(36)  NOT NULL,
  application_id       VARCHAR(36)  NULL,
  doc_type             ENUM('resume', 'noc', 'transcript', 'offer_letter', 'progress_report', 'certificate', 'other') NOT NULL,
  file_name            VARCHAR(255) NOT NULL,
  mime_type            VARCHAR(120) NOT NULL,
  size_bytes           INT UNSIGNED NOT NULL,
  storage_provider     ENUM('s3', 'local') NOT NULL DEFAULT 'local',
  storage_key          VARCHAR(512) NOT NULL UNIQUE,
  verification_status  ENUM('pending', 'verified', 'rejected') NOT NULL DEFAULT 'pending',
  verified_by          VARCHAR(36)  NULL,
  verification_note    TEXT         NULL,
  verified_at          DATETIME(3)  NULL,
  uploaded_at          DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT fk_docs_owner    FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_docs_app      FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE SET NULL,
  CONSTRAINT fk_docs_verifier FOREIGN KEY (verified_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_docs_owner_type (owner_id, doc_type),
  INDEX idx_docs_status (verification_status),
  INDEX idx_docs_app (application_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS progress_reports (
  id                VARCHAR(36)  NOT NULL,
  application_id    VARCHAR(36)  NOT NULL,
  student_id        VARCHAR(36)  NOT NULL,
  week_number       SMALLINT     NOT NULL,
  title             VARCHAR(180) NOT NULL,
  summary           TEXT         NOT NULL,
  tasks_completed   TEXT         NOT NULL,
  challenges        TEXT         NULL,
  completion_pct    TINYINT      NOT NULL DEFAULT 0,
  hours_logged      SMALLINT     NOT NULL DEFAULT 40,
  document_id       VARCHAR(36)  NULL,
  status            ENUM('submitted', 'reviewed', 'needs_revision') NOT NULL DEFAULT 'submitted',
  faculty_feedback  TEXT         NULL,
  reviewed_by       VARCHAR(36)  NULL,
  submitted_at      DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  reviewed_at       DATETIME(3)  NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_pr_app      FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE,
  CONSTRAINT fk_pr_student  FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_pr_doc      FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE SET NULL,
  CONSTRAINT fk_pr_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT chk_pr_pct CHECK (completion_pct BETWEEN 0 AND 100),
  INDEX idx_pr_app_week (application_id, week_number)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS certificates (
  id                  VARCHAR(36)  NOT NULL,
  application_id      VARCHAR(36)  NOT NULL,
  student_id          VARCHAR(36)  NOT NULL,
  document_id         VARCHAR(36)  NOT NULL,
  certificate_number  VARCHAR(100) NOT NULL UNIQUE,
  issuer_name         VARCHAR(180) NOT NULL,
  issue_date          DATE         NOT NULL,
  completion_date     DATE         NOT NULL,
  grade               VARCHAR(16)  NULL,
  status              ENUM('pending', 'verified', 'rejected') NOT NULL DEFAULT 'pending',
  verified_by         VARCHAR(36)  NULL,
  verification_note   TEXT         NULL,
  verified_at         DATETIME(3)  NULL,
  created_at          DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT fk_cert_app      FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE,
  CONSTRAINT fk_cert_student  FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_cert_doc      FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE RESTRICT,
  CONSTRAINT fk_cert_verifier FOREIGN KEY (verified_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_cert_status (status),
  INDEX idx_cert_student (student_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS feedback (
  id              VARCHAR(36) NOT NULL,
  application_id  VARCHAR(36) NOT NULL,
  author_id       VARCHAR(36) NOT NULL,
  recipient_id    VARCHAR(36) NOT NULL,
  category        ENUM('application', 'document', 'progress', 'certificate', 'general') NOT NULL DEFAULT 'general',
  message         TEXT        NOT NULL,
  rating          TINYINT     NULL,
  created_at      DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT fk_fb_app       FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE,
  CONSTRAINT fk_fb_author    FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_fb_recipient FOREIGN KEY (recipient_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_fb_app_created (application_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notifications (
  id              VARCHAR(36)  NOT NULL,
  user_id         VARCHAR(36)  NOT NULL,
  title           VARCHAR(180) NOT NULL,
  message         TEXT         NOT NULL,
  type            ENUM('application', 'verification', 'progress', 'certificate', 'system', 'deadline') NOT NULL DEFAULT 'system',
  channel         ENUM('in_app', 'email', 'sns', 'multi') NOT NULL DEFAULT 'in_app',
  delivery_status ENUM('delivered', 'queued_local', 'sent_ses', 'sent_sns', 'failed') NOT NULL DEFAULT 'delivered',
  link_path       VARCHAR(255) NULL,
  is_read         BOOLEAN      NOT NULL DEFAULT FALSE,
  created_at      DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_notif_user_read (user_id, is_read, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notification_preferences (
  user_id            VARCHAR(36) NOT NULL,
  email_enabled      BOOLEAN     NOT NULL DEFAULT TRUE,
  sns_alerts_enabled BOOLEAN     NOT NULL DEFAULT FALSE,
  application_alerts BOOLEAN     NOT NULL DEFAULT TRUE,
  deadline_reminders BOOLEAN     NOT NULL DEFAULT TRUE,
  feedback_alerts    BOOLEAN     NOT NULL DEFAULT TRUE,
  updated_at         DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (user_id),
  CONSTRAINT fk_np_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS internship_policies (
  id                    VARCHAR(36)  NOT NULL,
  min_cgpa_default      DECIMAL(3,2) NOT NULL DEFAULT 6.50,
  max_active_backlogs   TINYINT      NOT NULL DEFAULT 1,
  min_duration_weeks    SMALLINT     NOT NULL DEFAULT 6,
  max_applications      TINYINT      NOT NULL DEFAULT 5,
  require_noc           BOOLEAN      NOT NULL DEFAULT TRUE,
  mandatory_reports     TINYINT      NOT NULL DEFAULT 4,
  academic_year         VARCHAR(20)  NOT NULL DEFAULT '2026-2027',
  updated_by            VARCHAR(36)  NULL,
  updated_at            DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT fk_pol_user FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_logs (
  id           VARCHAR(36)  NOT NULL,
  actor_id     VARCHAR(36)  NULL,
  actor_name   VARCHAR(150) NOT NULL,
  actor_role   VARCHAR(30)  NOT NULL,
  action       VARCHAR(100) NOT NULL,
  entity_type  VARCHAR(60)  NOT NULL,
  entity_id    VARCHAR(64)  NULL,
  summary      VARCHAR(500) NOT NULL,
  ip_address   VARCHAR(64)  NULL,
  created_at   DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT fk_audit_actor FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_audit_time (created_at),
  INDEX idx_audit_entity (entity_type, entity_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
