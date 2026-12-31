import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { env } from '../config/env.js';
import { logger } from '../lib/logger.js';
import type { DatabaseState } from '../types/models.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CA_BUNDLE_PATH = path.resolve(__dirname, '../../certs/rds-global-bundle.pem');

function toMySqlDateTime(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 23).replace('T', ' ');
}

function toDateOnly(iso: string | null | undefined): string | null {
  if (!iso) return null;
  return String(iso).slice(0, 10);
}

function toIso(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (val instanceof Date) return val.toISOString();
  const s = String(val);
  const d = new Date(s.includes('T') ? s : `${s.replace(' ', 'T')}Z`);
  return Number.isNaN(d.getTime()) ? s : d.toISOString();
}

function parseJsonArray(val: unknown): string[] {
  if (Array.isArray(val)) return val.map(String);
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function buildSslConfig() {
  if (!env.db.ssl) return undefined;
  if (fs.existsSync(CA_BUNDLE_PATH)) {
    return { ca: fs.readFileSync(CA_BUNDLE_PATH, 'utf8'), rejectUnauthorized: true };
  }
  return { rejectUnauthorized: true };
}

export async function loadStateFromRds(pool: mysql.Pool): Promise<DatabaseState | null> {
  const [userRows] = await pool.query<mysql.RowDataPacket[]>('SELECT * FROM users ORDER BY created_at DESC');
  if (userRows.length === 0) return null;

  const [
    [spRows],
    [fpRows],
    [compRows],
    [intRows],
    [faRows],
    [appRows],
    [ashRows],
    [docRows],
    [prRows],
    [certRows],
    [fbRows],
    [notifRows],
    [npRows],
    [polRows],
    [auditRows],
  ] = await Promise.all([
    pool.query<mysql.RowDataPacket[]>('SELECT * FROM student_profiles'),
    pool.query<mysql.RowDataPacket[]>('SELECT * FROM faculty_profiles'),
    pool.query<mysql.RowDataPacket[]>('SELECT * FROM companies ORDER BY created_at DESC'),
    pool.query<mysql.RowDataPacket[]>('SELECT * FROM internships ORDER BY created_at DESC'),
    pool.query<mysql.RowDataPacket[]>('SELECT * FROM faculty_assignments ORDER BY assigned_at DESC'),
    pool.query<mysql.RowDataPacket[]>('SELECT * FROM applications ORDER BY applied_at DESC'),
    pool.query<mysql.RowDataPacket[]>('SELECT * FROM application_status_history ORDER BY created_at ASC'),
    pool.query<mysql.RowDataPacket[]>('SELECT * FROM documents ORDER BY uploaded_at DESC'),
    pool.query<mysql.RowDataPacket[]>('SELECT * FROM progress_reports ORDER BY submitted_at DESC'),
    pool.query<mysql.RowDataPacket[]>('SELECT * FROM certificates ORDER BY created_at DESC'),
    pool.query<mysql.RowDataPacket[]>('SELECT * FROM feedback ORDER BY created_at DESC'),
    pool.query<mysql.RowDataPacket[]>('SELECT * FROM notifications ORDER BY created_at DESC'),
    pool.query<mysql.RowDataPacket[]>('SELECT * FROM notification_preferences'),
    pool.query<mysql.RowDataPacket[]>('SELECT * FROM internship_policies'),
    pool.query<mysql.RowDataPacket[]>('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 500'),
  ]);

  return {
    users: userRows.map((r) => ({
      id: r.id,
      cognitoSub: r.cognito_sub,
      email: r.email,
      passwordHash: r.password_hash,
      fullName: r.full_name,
      role: r.role,
      department: r.department,
      phone: r.phone,
      avatarInitials: r.avatar_initials || 'CT',
      isActive: Boolean(r.is_active),
      createdAt: toIso(r.created_at),
      updatedAt: toIso(r.updated_at),
    })),
    studentProfiles: spRows.map((r) => ({
      userId: r.user_id,
      rollNumber: r.roll_number,
      yearOfStudy: Number(r.year_of_study),
      semester: Number(r.semester),
      cgpa: Number(r.cgpa),
      activeBacklogs: Number(r.active_backlogs),
      skills: parseJsonArray(r.skills_json),
      bio: r.bio,
      linkedinUrl: r.linkedin_url,
      githubUrl: r.github_url,
      portfolioUrl: r.portfolio_url,
      graduationYear: Number(r.graduation_year),
      updatedAt: toIso(r.updated_at),
    })),
    facultyProfiles: fpRows.map((r) => ({
      userId: r.user_id,
      employeeId: r.employee_id,
      designation: r.designation,
      specialization: r.specialization,
      officeRoom: r.office_room,
      maxStudents: Number(r.max_students),
      updatedAt: toIso(r.updated_at),
    })),
    companies: compRows.map((r) => ({
      id: r.id,
      name: r.name,
      industry: r.industry,
      website: r.website,
      hqLocation: r.hq_location,
      contactName: r.contact_name,
      contactEmail: r.contact_email,
      contactPhone: r.contact_phone,
      description: r.description,
      tier: r.tier,
      isVerified: Boolean(r.is_verified),
      createdAt: toIso(r.created_at),
      updatedAt: toIso(r.updated_at),
    })),
    internships: intRows.map((r) => ({
      id: r.id,
      companyId: r.company_id,
      title: r.title,
      category: r.category,
      description: r.description,
      requiredSkills: parseJsonArray(r.required_skills_json),
      eligibilityText: r.eligibility_text,
      minCgpa: Number(r.min_cgpa),
      allowedDepts: parseJsonArray(r.allowed_depts_json),
      minYear: Number(r.min_year),
      maxBacklogs: Number(r.max_backlogs),
      location: r.location,
      workMode: r.work_mode,
      durationWeeks: Number(r.duration_weeks),
      durationLabel: r.duration_label,
      stipendMonthly: Number(r.stipend_monthly),
      positions: Number(r.positions),
      deadline: toDateOnly(r.deadline instanceof Date ? r.deadline.toISOString() : String(r.deadline)) || '',
      contactEmail: r.contact_email,
      status: r.status,
      createdBy: r.created_by,
      createdAt: toIso(r.created_at),
      updatedAt: toIso(r.updated_at),
    })),
    facultyAssignments: faRows.map((r) => ({
      id: r.id,
      facultyId: r.faculty_id,
      studentId: r.student_id,
      assignedBy: r.assigned_by,
      assignedAt: toIso(r.assigned_at),
      isActive: Boolean(r.is_active),
    })),
    applications: appRows.map((r) => ({
      id: r.id,
      internshipId: r.internship_id,
      studentId: r.student_id,
      status: r.status,
      coverLetter: r.cover_letter,
      expectedStart: r.expected_start ? toDateOnly(r.expected_start instanceof Date ? r.expected_start.toISOString() : String(r.expected_start)) : null,
      portfolioLink: r.portfolio_link,
      resumeDocId: r.resume_doc_id,
      reviewedBy: r.reviewed_by,
      reviewerComment: r.reviewer_comment,
      matchScore: Number(r.match_score),
      appliedAt: toIso(r.applied_at),
      reviewedAt: r.reviewed_at ? toIso(r.reviewed_at) : null,
      updatedAt: toIso(r.updated_at),
    })),
    applicationStatusHistory: ashRows.map((r) => ({
      id: r.id,
      applicationId: r.application_id,
      fromStatus: r.from_status,
      toStatus: r.to_status,
      changedBy: r.changed_by,
      comment: r.comment,
      createdAt: toIso(r.created_at),
    })),
    documents: docRows.map((r) => ({
      id: r.id,
      ownerId: r.owner_id,
      applicationId: r.application_id,
      docType: r.doc_type,
      fileName: r.file_name,
      mimeType: r.mime_type,
      sizeBytes: Number(r.size_bytes),
      storageProvider: r.storage_provider,
      storageKey: r.storage_key,
      verificationStatus: r.verification_status,
      verifiedBy: r.verified_by,
      verificationNote: r.verification_note,
      verifiedAt: r.verified_at ? toIso(r.verified_at) : null,
      uploadedAt: toIso(r.uploaded_at),
    })),
    progressReports: prRows.map((r) => ({
      id: r.id,
      applicationId: r.application_id,
      studentId: r.student_id,
      weekNumber: Number(r.week_number),
      title: r.title,
      summary: r.summary,
      tasksCompleted: r.tasks_completed,
      challenges: r.challenges,
      completionPct: Number(r.completion_pct),
      hoursLogged: Number(r.hours_logged),
      documentId: r.document_id,
      status: r.status,
      facultyFeedback: r.faculty_feedback,
      reviewedBy: r.reviewed_by,
      submittedAt: toIso(r.submitted_at),
      reviewedAt: r.reviewed_at ? toIso(r.reviewed_at) : null,
    })),
    certificates: certRows.map((r) => ({
      id: r.id,
      applicationId: r.application_id,
      studentId: r.student_id,
      documentId: r.document_id,
      certificateNumber: r.certificate_number,
      issuerName: r.issuer_name,
      issueDate: toDateOnly(r.issue_date instanceof Date ? r.issue_date.toISOString() : String(r.issue_date)) || '',
      completionDate: toDateOnly(r.completion_date instanceof Date ? r.completion_date.toISOString() : String(r.completion_date)) || '',
      grade: r.grade,
      status: r.status,
      verifiedBy: r.verified_by,
      verificationNote: r.verification_note,
      verifiedAt: r.verified_at ? toIso(r.verified_at) : null,
      createdAt: toIso(r.created_at),
    })),
    feedback: fbRows.map((r) => ({
      id: r.id,
      applicationId: r.application_id,
      authorId: r.author_id,
      recipientId: r.recipient_id,
      category: r.category,
      message: r.message,
      rating: r.rating !== null ? Number(r.rating) : null,
      createdAt: toIso(r.created_at),
    })),
    notifications: notifRows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      title: r.title,
      message: r.message,
      type: r.type,
      channel: r.channel,
      deliveryStatus: r.delivery_status,
      linkPath: r.link_path,
      isRead: Boolean(r.is_read),
      createdAt: toIso(r.created_at),
    })),
    notificationPreferences: npRows.map((r) => ({
      userId: r.user_id,
      emailEnabled: Boolean(r.email_enabled),
      snsAlertsEnabled: Boolean(r.sns_alerts_enabled),
      applicationAlerts: Boolean(r.application_alerts),
      deadlineReminders: Boolean(r.deadline_reminders),
      feedbackAlerts: Boolean(r.feedback_alerts),
      updatedAt: toIso(r.updated_at),
    })),
    internshipPolicies: polRows.map((r) => ({
      id: r.id,
      minCgpaDefault: Number(r.min_cgpa_default),
      maxActiveBacklogs: Number(r.max_active_backlogs),
      minDurationWeeks: Number(r.min_duration_weeks),
      maxApplications: Number(r.max_applications),
      requireNoc: Boolean(r.require_noc),
      mandatoryReports: Number(r.mandatory_reports),
      academicYear: r.academic_year,
      updatedBy: r.updated_by,
      updatedAt: toIso(r.updated_at),
    })),
    auditLogs: auditRows.map((r) => ({
      id: r.id,
      actorId: r.actor_id,
      actorName: r.actor_name,
      actorRole: r.actor_role,
      action: r.action,
      entityType: r.entity_type,
      entityId: r.entity_id,
      summary: r.summary,
      ipAddress: r.ip_address,
      createdAt: toIso(r.created_at),
    })),
    resetTokens: [],
  };
}

let syncChain: Promise<void> = Promise.resolve();

export function queueRdsSync(pool: mysql.Pool, state: DatabaseState): Promise<void> {
  const snapshot = structuredClone(state);
  syncChain = syncChain
    .then(() => syncStateToRds(pool, snapshot))
    .catch((err) => {
      logger.error('Failed to sync state to RDS MySQL', {
        error: err instanceof Error ? err.message : String(err),
      });
    });
  return syncChain;
}

export async function syncStateToRds(pool: mysql.Pool, s: DatabaseState): Promise<void> {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    for (const u of s.users) {
      await conn.query(
        `INSERT INTO users (id, cognito_sub, email, password_hash, full_name, role, department, phone, avatar_initials, is_active, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           cognito_sub=VALUES(cognito_sub), email=VALUES(email), password_hash=VALUES(password_hash),
           full_name=VALUES(full_name), role=VALUES(role), department=VALUES(department),
           phone=VALUES(phone), avatar_initials=VALUES(avatar_initials), is_active=VALUES(is_active), updated_at=VALUES(updated_at)`,
        [u.id, u.cognitoSub, u.email, u.passwordHash, u.fullName, u.role, u.department, u.phone, u.avatarInitials, u.isActive ? 1 : 0, toMySqlDateTime(u.createdAt), toMySqlDateTime(u.updatedAt)]
      );
    }

    for (const sp of s.studentProfiles) {
      await conn.query(
        `INSERT INTO student_profiles (user_id, roll_number, year_of_study, semester, cgpa, active_backlogs, skills_json, bio, linkedin_url, github_url, portfolio_url, graduation_year, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           year_of_study=VALUES(year_of_study), semester=VALUES(semester), cgpa=VALUES(cgpa),
           active_backlogs=VALUES(active_backlogs), skills_json=VALUES(skills_json), bio=VALUES(bio),
           linkedin_url=VALUES(linkedin_url), github_url=VALUES(github_url), portfolio_url=VALUES(portfolio_url),
           graduation_year=VALUES(graduation_year), updated_at=VALUES(updated_at)`,
        [sp.userId, sp.rollNumber, sp.yearOfStudy, sp.semester, sp.cgpa, sp.activeBacklogs, JSON.stringify(sp.skills), sp.bio, sp.linkedinUrl, sp.githubUrl, sp.portfolioUrl, sp.graduationYear, toMySqlDateTime(sp.updatedAt)]
      );
    }

    for (const fp of s.facultyProfiles) {
      await conn.query(
        `INSERT INTO faculty_profiles (user_id, employee_id, designation, specialization, office_room, max_students, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           designation=VALUES(designation), specialization=VALUES(specialization),
           office_room=VALUES(office_room), max_students=VALUES(max_students), updated_at=VALUES(updated_at)`,
        [fp.userId, fp.employeeId, fp.designation, fp.specialization, fp.officeRoom, fp.maxStudents, toMySqlDateTime(fp.updatedAt)]
      );
    }

    for (const c of s.companies) {
      await conn.query(
        `INSERT INTO companies (id, name, industry, website, hq_location, contact_name, contact_email, contact_phone, description, tier, is_verified, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           name=VALUES(name), industry=VALUES(industry), website=VALUES(website), hq_location=VALUES(hq_location),
           contact_name=VALUES(contact_name), contact_email=VALUES(contact_email), contact_phone=VALUES(contact_phone),
           description=VALUES(description), tier=VALUES(tier), is_verified=VALUES(is_verified), updated_at=VALUES(updated_at)`,
        [c.id, c.name, c.industry, c.website, c.hqLocation, c.contactName, c.contactEmail, c.contactPhone, c.description, c.tier, c.isVerified ? 1 : 0, toMySqlDateTime(c.createdAt), toMySqlDateTime(c.updatedAt)]
      );
    }

    for (const i of s.internships) {
      await conn.query(
        `INSERT INTO internships (id, company_id, title, category, description, required_skills_json, eligibility_text, min_cgpa, allowed_depts_json, min_year, max_backlogs, location, work_mode, duration_weeks, duration_label, stipend_monthly, positions, deadline, contact_email, status, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           company_id=VALUES(company_id), title=VALUES(title), category=VALUES(category), description=VALUES(description),
           required_skills_json=VALUES(required_skills_json), eligibility_text=VALUES(eligibility_text), min_cgpa=VALUES(min_cgpa),
           allowed_depts_json=VALUES(allowed_depts_json), min_year=VALUES(min_year), max_backlogs=VALUES(max_backlogs),
           location=VALUES(location), work_mode=VALUES(work_mode), duration_weeks=VALUES(duration_weeks),
           duration_label=VALUES(duration_label), stipend_monthly=VALUES(stipend_monthly), positions=VALUES(positions),
           deadline=VALUES(deadline), contact_email=VALUES(contact_email), status=VALUES(status), updated_at=VALUES(updated_at)`,
        [i.id, i.companyId, i.title, i.category, i.description, JSON.stringify(i.requiredSkills), i.eligibilityText, i.minCgpa, JSON.stringify(i.allowedDepts), i.minYear, i.maxBacklogs, i.location, i.workMode, i.durationWeeks, i.durationLabel, i.stipendMonthly, i.positions, toDateOnly(i.deadline), i.contactEmail, i.status, i.createdBy, toMySqlDateTime(i.createdAt), toMySqlDateTime(i.updatedAt)]
      );
    }

    for (const fa of s.facultyAssignments) {
      await conn.query(
        `INSERT INTO faculty_assignments (id, faculty_id, student_id, assigned_by, assigned_at, is_active)
         VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE is_active=VALUES(is_active)`,
        [fa.id, fa.facultyId, fa.studentId, fa.assignedBy, toMySqlDateTime(fa.assignedAt), fa.isActive ? 1 : 0]
      );
    }

    for (const a of s.applications) {
      await conn.query(
        `INSERT INTO applications (id, internship_id, student_id, status, cover_letter, expected_start, portfolio_link, resume_doc_id, reviewed_by, reviewer_comment, match_score, applied_at, reviewed_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           status=VALUES(status), cover_letter=VALUES(cover_letter), expected_start=VALUES(expected_start),
           portfolio_link=VALUES(portfolio_link), resume_doc_id=VALUES(resume_doc_id), reviewed_by=VALUES(reviewed_by),
           reviewer_comment=VALUES(reviewer_comment), match_score=VALUES(match_score), reviewed_at=VALUES(reviewed_at), updated_at=VALUES(updated_at)`,
        [a.id, a.internshipId, a.studentId, a.status, a.coverLetter, toDateOnly(a.expectedStart), a.portfolioLink, a.resumeDocId, a.reviewedBy, a.reviewerComment, a.matchScore, toMySqlDateTime(a.appliedAt), toMySqlDateTime(a.reviewedAt), toMySqlDateTime(a.updatedAt)]
      );
    }

    for (const h of s.applicationStatusHistory) {
      await conn.query(
        `INSERT IGNORE INTO application_status_history (id, application_id, from_status, to_status, changed_by, comment, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [h.id, h.applicationId, h.fromStatus, h.toStatus, h.changedBy, h.comment, toMySqlDateTime(h.createdAt)]
      );
    }

    for (const d of s.documents) {
      await conn.query(
        `INSERT INTO documents (id, owner_id, application_id, doc_type, file_name, mime_type, size_bytes, storage_provider, storage_key, verification_status, verified_by, verification_note, verified_at, uploaded_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           application_id=VALUES(application_id), verification_status=VALUES(verification_status),
           verified_by=VALUES(verified_by), verification_note=VALUES(verification_note), verified_at=VALUES(verified_at)`,
        [d.id, d.ownerId, d.applicationId, d.docType, d.fileName, d.mimeType, d.sizeBytes, d.storageProvider, d.storageKey, d.verificationStatus, d.verifiedBy, d.verificationNote, toMySqlDateTime(d.verifiedAt), toMySqlDateTime(d.uploadedAt)]
      );
    }

    for (const r of s.progressReports) {
      await conn.query(
        `INSERT INTO progress_reports (id, application_id, student_id, week_number, title, summary, tasks_completed, challenges, completion_pct, hours_logged, document_id, status, faculty_feedback, reviewed_by, submitted_at, reviewed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           status=VALUES(status), faculty_feedback=VALUES(faculty_feedback), reviewed_by=VALUES(reviewed_by), reviewed_at=VALUES(reviewed_at)`,
        [r.id, r.applicationId, r.studentId, r.weekNumber, r.title, r.summary, r.tasksCompleted, r.challenges, r.completionPct, r.hoursLogged, r.documentId, r.status, r.facultyFeedback, r.reviewedBy, toMySqlDateTime(r.submittedAt), toMySqlDateTime(r.reviewedAt)]
      );
    }

    for (const cert of s.certificates) {
      await conn.query(
        `INSERT INTO certificates (id, application_id, student_id, document_id, certificate_number, issuer_name, issue_date, completion_date, grade, status, verified_by, verification_note, verified_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           status=VALUES(status), verified_by=VALUES(verified_by), verification_note=VALUES(verification_note), verified_at=VALUES(verified_at)`,
        [cert.id, cert.applicationId, cert.studentId, cert.documentId, cert.certificateNumber, cert.issuerName, toDateOnly(cert.issueDate), toDateOnly(cert.completionDate), cert.grade, cert.status, cert.verifiedBy, cert.verificationNote, toMySqlDateTime(cert.verifiedAt), toMySqlDateTime(cert.createdAt)]
      );
    }

    for (const fb of s.feedback) {
      await conn.query(
        `INSERT IGNORE INTO feedback (id, application_id, author_id, recipient_id, category, message, rating, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [fb.id, fb.applicationId, fb.authorId, fb.recipientId, fb.category, fb.message, fb.rating, toMySqlDateTime(fb.createdAt)]
      );
    }

    for (const n of s.notifications) {
      await conn.query(
        `INSERT INTO notifications (id, user_id, title, message, type, channel, delivery_status, link_path, is_read, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE is_read=VALUES(is_read), delivery_status=VALUES(delivery_status)`,
        [n.id, n.userId, n.title, n.message, n.type, n.channel, n.deliveryStatus, n.linkPath, n.isRead ? 1 : 0, toMySqlDateTime(n.createdAt)]
      );
    }

    for (const np of s.notificationPreferences) {
      await conn.query(
        `INSERT INTO notification_preferences (user_id, email_enabled, sns_alerts_enabled, application_alerts, deadline_reminders, feedback_alerts, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           email_enabled=VALUES(email_enabled), sns_alerts_enabled=VALUES(sns_alerts_enabled),
           application_alerts=VALUES(application_alerts), deadline_reminders=VALUES(deadline_reminders),
           feedback_alerts=VALUES(feedback_alerts), updated_at=VALUES(updated_at)`,
        [np.userId, np.emailEnabled ? 1 : 0, np.snsAlertsEnabled ? 1 : 0, np.applicationAlerts ? 1 : 0, np.deadlineReminders ? 1 : 0, np.feedbackAlerts ? 1 : 0, toMySqlDateTime(np.updatedAt)]
      );
    }

    for (const p of s.internshipPolicies) {
      await conn.query(
        `INSERT INTO internship_policies (id, min_cgpa_default, max_active_backlogs, min_duration_weeks, max_applications, require_noc, mandatory_reports, academic_year, updated_by, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           min_cgpa_default=VALUES(min_cgpa_default), max_active_backlogs=VALUES(max_active_backlogs),
           min_duration_weeks=VALUES(min_duration_weeks), max_applications=VALUES(max_applications),
           require_noc=VALUES(require_noc), mandatory_reports=VALUES(mandatory_reports),
           academic_year=VALUES(academic_year), updated_by=VALUES(updated_by), updated_at=VALUES(updated_at)`,
        [p.id, p.minCgpaDefault, p.maxActiveBacklogs, p.minDurationWeeks, p.maxApplications, p.requireNoc ? 1 : 0, p.mandatoryReports, p.academicYear, p.updatedBy, toMySqlDateTime(p.updatedAt)]
      );
    }

    for (const aud of s.auditLogs) {
      await conn.query(
        `INSERT IGNORE INTO audit_logs (id, actor_id, actor_name, actor_role, action, entity_type, entity_id, summary, ip_address, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [aud.id, aud.actorId, aud.actorName, aud.actorRole, aud.action, aud.entityType, aud.entityId, aud.summary, aud.ipAddress, toMySqlDateTime(aud.createdAt)]
      );
    }

    // Reconcile deletions for internships & companies (the two admin-deletable parent tables)
    if (s.internships.length > 0) {
      await conn.query('DELETE FROM internships WHERE id NOT IN (?)', [s.internships.map((i) => i.id)]);
    }
    if (s.companies.length > 0) {
      await conn.query('DELETE FROM companies WHERE id NOT IN (?)', [s.companies.map((c) => c.id)]);
    }

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}
