import crypto from 'node:crypto';
import { env, serviceStatus } from '../config/env.js';
import { toCsv } from '../lib/csv.js';
import {
  AppError,
  badRequest,
  conflict,
  forbidden,
  notFound,
  tooManyRequests,
} from '../lib/errors.js';
import { logger } from '../lib/logger.js';
import { checkRateLimit, hashPassword, makeInitials } from '../lib/security.js';
import {
  assignFacultySchema,
  certificateSchema,
  companySchema,
  createApplicationSchema,
  createUserAdminSchema,
  feedbackSchema,
  forgotPasswordSchema,
  internshipSchema,
  internshipStatusSchema,
  loginSchema,
  notificationPrefsSchema,
  policySchema,
  profileUpdateSchema,
  progressReportSchema,
  registerSchema,
  resetPasswordSchema,
  reviewApplicationSchema,
  reviewProgressSchema,
  uploadUrlRequestSchema,
  verifyCertificateSchema,
  verifyDocSchema,
} from '../lib/validation.js';
import {
  assertCanAccessStudentRecord,
  authenticateRequest,
  getAssignedStudentIds,
  requireRole,
} from '../middleware/auth.js';
import { recordAudit } from '../services/auditService.js';
import {
  completeResetPassword,
  initiateForgotPassword,
  loginUser,
  registerStudent,
} from '../services/authService.js';
import { dispatchNotification } from '../services/notificationService.js';
import { loadState, saveState, toSafeUser } from '../services/repository.js';
import {
  createDownloadTarget,
  createUploadTarget,
  readLocalDocumentBytes,
  writeLocalUploadedBytes,
} from '../services/storageService.js';
import type { DatabaseState, Internship, User } from '../types/models.js';

export interface ApiRequest {
  method: string;
  path: string;
  query: Record<string, string>;
  headers: Record<string, string | undefined>;
  rawBody: Buffer;
  ip?: string | null;
  baseApiUrl: string;
}

export interface ApiResponse {
  statusCode: number;
  headers?: Record<string, string>;
  body: unknown;
  isBinary?: boolean;
}

function parseJsonBody(rawBody: Buffer): unknown {
  if (!rawBody || rawBody.length === 0) return {};
  try {
    return JSON.parse(rawBody.toString('utf8'));
  } catch {
    throw badRequest('Request body must be valid JSON.');
  }
}

function matchPath(pattern: string, actual: string): Record<string, string> | null {
  const pParts = pattern.split('/').filter(Boolean);
  const aParts = actual.split('/').filter(Boolean);
  if (pParts.length !== aParts.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < pParts.length; i++) {
    if (pParts[i].startsWith(':')) {
      params[pParts[i].slice(1)] = decodeURIComponent(aParts[i]);
    } else if (pParts[i] !== aParts[i]) {
      return null;
    }
  }
  return params;
}

function evaluateEligibility(state: DatabaseState, user: User, internship: Internship) {
  if (user.role !== 'student') {
    return { eligible: true, matchScore: 100, checks: [] as { label: string; passed: boolean; detail: string }[] };
  }
  const profile = state.studentProfiles.find((p) => p.userId === user.id);
  const today = new Date().toISOString().slice(0, 10);
  const deadlineOpen = internship.deadline >= today;
  const checks = [
    {
      label: 'Application Deadline',
      passed: deadlineOpen,
      detail: deadlineOpen ? `Open until ${internship.deadline}` : `Closed on ${internship.deadline}`,
    },
    {
      label: 'Minimum CGPA',
      passed: (profile?.cgpa ?? 0) >= internship.minCgpa,
      detail: `Your CGPA: ${profile?.cgpa ?? 0} · Required: ${internship.minCgpa}`,
    },
    {
      label: 'Department Eligibility',
      passed: internship.allowedDepts.includes(user.department),
      detail: `${user.department} (${internship.allowedDepts.join(', ')})`,
    },
    {
      label: 'Year of Study',
      passed: (profile?.yearOfStudy ?? 0) >= internship.minYear,
      detail: `Year ${profile?.yearOfStudy ?? 0} · Minimum Year ${internship.minYear}`,
    },
    {
      label: 'Active Backlogs',
      passed: (profile?.activeBacklogs ?? 0) <= internship.maxBacklogs,
      detail: `${profile?.activeBacklogs ?? 0} active · Max ${internship.maxBacklogs}`,
    },
  ];
  const studentSkills = new Set((profile?.skills || []).map((s) => s.toLowerCase()));
  const matched = internship.requiredSkills.filter((s) => studentSkills.has(s.toLowerCase()));
  const skillRatio =
    internship.requiredSkills.length > 0 ? matched.length / internship.requiredSkills.length : 1;
  const eligibilityRatio = checks.filter((c) => c.passed).length / checks.length;
  const matchScore = Math.min(99, Math.round(eligibilityRatio * 45 + skillRatio * 55));

  return {
    eligible: checks.every((c) => c.passed),
    matchScore,
    matchedSkills: matched,
    checks,
  };
}

function enrichInternship(state: DatabaseState, internship: Internship, user?: User | null) {
  const company = state.companies.find((c) => c.id === internship.companyId);
  const applicationCount = state.applications.filter((a) => a.internshipId === internship.id).length;
  const hasApplied = user
    ? state.applications.some((a) => a.internshipId === internship.id && a.studentId === user.id)
    : false;
  const eligibility = user ? evaluateEligibility(state, user, internship) : null;
  return {
    ...internship,
    company: company
      ? {
          id: company.id,
          name: company.name,
          industry: company.industry,
          hqLocation: company.hqLocation,
          tier: company.tier,
          isVerified: company.isVerified,
          website: company.website,
        }
      : null,
    applicationCount,
    hasApplied,
    eligibility,
  };
}

function enrichApplication(state: DatabaseState, appId: string) {
  const app = state.applications.find((a) => a.id === appId);
  if (!app) return null;
  const internship = state.internships.find((i) => i.id === app.internshipId);
  const company = internship ? state.companies.find((c) => c.id === internship.companyId) : null;
  const student = toSafeUser(state, app.studentId);
  const reviewer = app.reviewedBy ? toSafeUser(state, app.reviewedBy) : null;
  const documents = state.documents.filter((d) => d.applicationId === app.id);
  const history = state.applicationStatusHistory
    .filter((h) => h.applicationId === app.id)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((h) => ({
      ...h,
      changedByName: state.users.find((u) => u.id === h.changedBy)?.fullName || 'System',
    }));
  const feedbackItems = state.feedback
    .filter((f) => f.applicationId === app.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((f) => ({
      ...f,
      authorName: state.users.find((u) => u.id === f.authorId)?.fullName || 'Reviewer',
    }));
  const progressReports = state.progressReports
    .filter((r) => r.applicationId === app.id)
    .sort((a, b) => a.weekNumber - b.weekNumber);
  const certificate = state.certificates.find((c) => c.applicationId === app.id) || null;
  const assignment = state.facultyAssignments.find((fa) => fa.studentId === app.studentId && fa.isActive);
  const assignedFaculty = assignment ? toSafeUser(state, assignment.facultyId) : null;

  return {
    ...app,
    internship: internship ? { ...internship, company } : null,
    student,
    reviewer: reviewer ? { id: reviewer.id, fullName: reviewer.fullName, role: reviewer.role } : null,
    assignedFaculty: assignedFaculty
      ? { id: assignedFaculty.id, fullName: assignedFaculty.fullName, email: assignedFaculty.email }
      : null,
    documents,
    history,
    feedback: feedbackItems,
    progressReports,
    certificate,
  };
}

function getCorsHeaders(origin?: string): Record<string, string> {
  const allowed = origin && env.allowedOrigins.includes(origin) ? origin : env.allowedOrigins[0] || '*';
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Max-Age': '600',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  };
}

export async function handleApiRequest(req: ApiRequest): Promise<ApiResponse> {
  const cors = getCorsHeaders(req.headers.origin);
  if (req.method === 'OPTIONS') {
    return { statusCode: 204, headers: cors, body: null };
  }

  const normalizedPath = req.path.replace(/^\/api/, '') || '/';
  const clientKey = `${req.ip || 'local'}:${req.method === 'POST' && normalizedPath.startsWith('/auth/') ? 'auth' : 'api'}`;
  if (!checkRateLimit(clientKey)) {
    return {
      statusCode: 429,
      headers: cors,
      body: { error: { code: 'RATE_LIMITED', message: tooManyRequests().message } },
    };
  }

  try {
    const state = loadState();
    const res = await dispatchRoute(req, normalizedPath, state);
    return {
      ...res,
      headers: { ...cors, ...(res.headers || {}) },
    };
  } catch (err) {
    if (err instanceof AppError) {
      return {
        statusCode: err.statusCode,
        headers: cors,
        body: { error: { code: err.code, message: err.message, details: err.details } },
      };
    }
    logger.error('Unhandled API error', {
      path: normalizedPath,
      method: req.method,
      error: err instanceof Error ? err.message : String(err),
    });
    return {
      statusCode: 500,
      headers: cors,
      body: {
        error: {
          code: 'INTERNAL_ERROR',
          message: 'An unexpected server error occurred. Please try again.',
        },
      },
    };
  }
}

async function dispatchRoute(
  req: ApiRequest,
  route: string,
  state: DatabaseState
): Promise<ApiResponse> {
  const { method, query } = req;
  let params: Record<string, string> | null = null;

  // -------------------- HEALTH & SYSTEM --------------------
  if (method === 'GET' && route === '/health') {
    return { statusCode: 200, body: { ok: true, service: 'careertrack-api', time: new Date().toISOString() } };
  }

  if (method === 'GET' && route === '/system/status') {
    return { statusCode: 200, body: serviceStatus() };
  }

  // Only exposed in non-production local/preview demo mode (disabled automatically in production or when Cognito is live).
  if (method === 'GET' && route === '/auth/demo-accounts') {
    const cognitoLive = Boolean(env.cognito.userPoolId && env.cognito.clientId);
    const allowDemo =
      (env.nodeEnv !== 'production' || process.env.ALLOW_DEMO_DIRECTORY === 'true') &&
      env.allowLocalFallback &&
      !cognitoLive;
    if (!allowDemo) {
      return { statusCode: 200, body: { enabled: false, accounts: [] } };
    }
    return {
      statusCode: 200,
      body: {
        enabled: true,
        password: env.localSeedPassword,
        accounts: [
          { role: 'student', label: 'Student', name: 'Aarav Patel', email: 'aarav.patel@student.careertrack.edu' },
          { role: 'faculty', label: 'Faculty Coordinator', name: 'Prof. Priya Nair', email: 'priya.nair@careertrack.edu' },
          { role: 'admin', label: 'Administrator', name: 'Dr. Ananya Sharma', email: 'admin@careertrack.edu' },
        ],
      },
    };
  }

  if (method === 'GET' && route === '/public/stats') {
    const published = state.internships.filter((i) => i.status === 'published');
    const verifiedCerts = state.certificates.filter((c) => c.status === 'verified').length;
    const totalStudents = state.users.filter((u) => u.role === 'student').length;
    const totalFaculty = state.users.filter((u) => u.role === 'faculty').length;
    const completedApps = state.applications.filter((a) => a.status === 'completed').length;
    const approvedApps = state.applications.filter((a) => a.status === 'approved' || a.status === 'completed').length;
    return {
      statusCode: 200,
      body: {
        students: totalStudents,
        faculty: totalFaculty,
        companies: state.companies.length,
        openOpportunities: published.length,
        applications: state.applications.length,
        verifiedCertificates: verifiedCerts,
        placementRate:
          state.applications.length > 0
            ? Math.round((approvedApps / state.applications.length) * 100)
            : 0,
        completedInternships: completedApps,
      },
    };
  }

  // -------------------- LOCAL SIGNED FILE ENDPOINTS --------------------
  if (method === 'PUT' && (params = matchPath('/documents/local-upload/:token', route))) {
    const payload = writeLocalUploadedBytes(params.token, req.rawBody);
    return { statusCode: 200, body: { ok: true, storageKey: payload.storageKey, bytes: req.rawBody.length } };
  }

  if (method === 'GET' && (params = matchPath('/documents/local-download/:token', route))) {
    const file = readLocalDocumentBytes(params.token);
    return {
      statusCode: 200,
      isBinary: true,
      headers: {
        'Content-Type': file.mimeType,
        'Content-Disposition': `inline; filename="${file.fileName}"`,
        'Cache-Control': 'private, no-store',
      },
      body: file.bytes,
    };
  }

  // -------------------- AUTHENTICATION --------------------
  if (method === 'POST' && route === '/auth/register') {
    const parsed = registerSchema.safeParse(parseJsonBody(req.rawBody));
    if (!parsed.success) throw badRequest('Validation failed.', parsed.error.flatten().fieldErrors);
    const result = await registerStudent(state, parsed.data, req.ip);
    return { statusCode: 201, body: result };
  }

  if (method === 'POST' && route === '/auth/login') {
    const parsed = loginSchema.safeParse(parseJsonBody(req.rawBody));
    if (!parsed.success) throw badRequest('Please enter a valid email and password.');
    const result = await loginUser(state, parsed.data, req.ip);
    return { statusCode: 200, body: result };
  }

  if (method === 'POST' && route === '/auth/forgot-password') {
    const parsed = forgotPasswordSchema.safeParse(parseJsonBody(req.rawBody));
    if (!parsed.success) throw badRequest('Please provide a valid email address.');
    return { statusCode: 200, body: await initiateForgotPassword(state, parsed.data.email) };
  }

  if (method === 'POST' && route === '/auth/reset-password') {
    const parsed = resetPasswordSchema.safeParse(parseJsonBody(req.rawBody));
    if (!parsed.success) throw badRequest('Validation failed.', parsed.error.flatten().fieldErrors);
    return { statusCode: 200, body: await completeResetPassword(state, parsed.data) };
  }

  // Public preview of published internships (without requiring login)
  if (method === 'GET' && route === '/internships' && !req.headers.authorization) {
    return listInternships(state, query, null);
  }

  if (method === 'GET' && (params = matchPath('/internships/:id', route)) && !req.headers.authorization) {
    const item = state.internships.find((i) => i.id === params!.id && i.status === 'published');
    if (!item) throw notFound('Internship opportunity not found.');
    return { statusCode: 200, body: enrichInternship(state, item, null) };
  }

  // -------------------- AUTHENTICATED ROUTES --------------------
  const user = await authenticateRequest(req.headers.authorization, state);

  if (method === 'GET' && route === '/auth/me') {
    const assigned =
      user.role === 'student'
        ? state.facultyAssignments.find((fa) => fa.studentId === user.id && fa.isActive)
        : null;
    const mentor = assigned ? toSafeUser(state, assigned.facultyId) : null;
    return {
      statusCode: 200,
      body: {
        user: toSafeUser(state, user.id),
        mentor: mentor
          ? { id: mentor.id, fullName: mentor.fullName, email: mentor.email, department: mentor.department }
          : null,
        systemStatus: serviceStatus(),
      },
    };
  }

  if (method === 'PUT' && route === '/auth/profile') {
    const parsed = profileUpdateSchema.safeParse(parseJsonBody(req.rawBody));
    if (!parsed.success) throw badRequest('Validation failed.', parsed.error.flatten().fieldErrors);
    const data = parsed.data;
    const now = new Date().toISOString();
    if (data.fullName) {
      user.fullName = data.fullName;
      user.avatarInitials = makeInitials(data.fullName);
    }
    if (data.phone !== undefined) user.phone = data.phone || null;
    if (data.department && user.role !== 'student') user.department = data.department;
    user.updatedAt = now;

    if (user.role === 'student') {
      const sp = state.studentProfiles.find((p) => p.userId === user.id);
      if (sp) {
        if (data.bio !== undefined) sp.bio = data.bio || null;
        if (data.skills) sp.skills = data.skills;
        if (data.cgpa !== undefined) sp.cgpa = data.cgpa;
        if (data.yearOfStudy !== undefined) sp.yearOfStudy = data.yearOfStudy;
        if (data.semester !== undefined) sp.semester = data.semester;
        if (data.linkedinUrl !== undefined) sp.linkedinUrl = data.linkedinUrl || null;
        if (data.githubUrl !== undefined) sp.githubUrl = data.githubUrl || null;
        if (data.portfolioUrl !== undefined) sp.portfolioUrl = data.portfolioUrl || null;
        sp.updatedAt = now;
      }
    } else if (user.role === 'faculty') {
      const fp = state.facultyProfiles.find((p) => p.userId === user.id);
      if (fp) {
        if (data.designation !== undefined) fp.designation = data.designation;
        if (data.specialization !== undefined) fp.specialization = data.specialization || null;
        if (data.officeRoom !== undefined) fp.officeRoom = data.officeRoom || null;
        fp.updatedAt = now;
      }
    }

    recordAudit(state, {
      actorId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'PROFILE_UPDATED',
      entityType: 'user',
      entityId: user.id,
      summary: 'Updated profile details.',
      ipAddress: req.ip,
    });
    saveState(state);
    return { statusCode: 200, body: { user: toSafeUser(state, user.id) } };
  }

  // -------------------- INTERNSHIPS --------------------
  if (method === 'GET' && route === '/internships') {
    return listInternships(state, query, user);
  }

  if (method === 'GET' && (params = matchPath('/internships/:id', route))) {
    const item = state.internships.find((i) => i.id === params!.id);
    if (!item) throw notFound('Internship opportunity not found.');
    if (user.role === 'student' && item.status !== 'published') {
      throw notFound('Internship opportunity is not available.');
    }
    return { statusCode: 200, body: enrichInternship(state, item, user) };
  }

  if (method === 'POST' && route === '/internships') {
    requireRole(user, ['admin']);
    const parsed = internshipSchema.safeParse(parseJsonBody(req.rawBody));
    if (!parsed.success) throw badRequest('Validation failed.', parsed.error.flatten().fieldErrors);
    const data = parsed.data;
    if (!state.companies.some((c) => c.id === data.companyId)) {
      throw badRequest('Referenced company does not exist.');
    }
    const now = new Date().toISOString();
    const record: Internship = {
      id: `int-${crypto.randomUUID().slice(0, 8)}`,
      ...data,
      status: data.status || 'draft',
      createdBy: user.id,
      createdAt: now,
      updatedAt: now,
    };
    state.internships.unshift(record);
    recordAudit(state, {
      actorId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'INTERNSHIP_CREATED',
      entityType: 'internship',
      entityId: record.id,
      summary: `Created internship "${record.title}" (${record.status}).`,
      ipAddress: req.ip,
    });
    saveState(state);
    return { statusCode: 201, body: enrichInternship(state, record, user) };
  }

  if (method === 'PUT' && (params = matchPath('/internships/:id', route))) {
    requireRole(user, ['admin']);
    const idx = state.internships.findIndex((i) => i.id === params!.id);
    if (idx === -1) throw notFound('Internship not found.');
    const parsed = internshipSchema.safeParse(parseJsonBody(req.rawBody));
    if (!parsed.success) throw badRequest('Validation failed.', parsed.error.flatten().fieldErrors);
    const existing = state.internships[idx];
    const updated: Internship = {
      ...existing,
      ...parsed.data,
      status: parsed.data.status || existing.status,
      updatedAt: new Date().toISOString(),
    };
    state.internships[idx] = updated;
    recordAudit(state, {
      actorId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'INTERNSHIP_UPDATED',
      entityType: 'internship',
      entityId: updated.id,
      summary: `Updated internship "${updated.title}".`,
      ipAddress: req.ip,
    });
    saveState(state);
    return { statusCode: 200, body: enrichInternship(state, updated, user) };
  }

  if (method === 'PATCH' && (params = matchPath('/internships/:id/status', route))) {
    requireRole(user, ['admin']);
    const item = state.internships.find((i) => i.id === params!.id);
    if (!item) throw notFound('Internship not found.');
    const parsed = internshipStatusSchema.safeParse(parseJsonBody(req.rawBody));
    if (!parsed.success) throw badRequest('Invalid status value.');
    item.status = parsed.data.status;
    item.updatedAt = new Date().toISOString();
    recordAudit(state, {
      actorId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: `INTERNSHIP_${item.status.toUpperCase()}`,
      entityType: 'internship',
      entityId: item.id,
      summary: `Changed status of "${item.title}" to ${item.status}.`,
      ipAddress: req.ip,
    });
    saveState(state);
    return { statusCode: 200, body: enrichInternship(state, item, user) };
  }

  if (method === 'DELETE' && (params = matchPath('/internships/:id', route))) {
    requireRole(user, ['admin']);
    const idx = state.internships.findIndex((i) => i.id === params!.id);
    if (idx === -1) throw notFound('Internship not found.');
    const linkedApps = state.applications.some((a) => a.internshipId === params!.id);
    if (linkedApps) {
      throw conflict('Cannot delete an internship that already has student applications. Close it instead.');
    }
    const [removed] = state.internships.splice(idx, 1);
    recordAudit(state, {
      actorId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'INTERNSHIP_DELETED',
      entityType: 'internship',
      entityId: removed.id,
      summary: `Deleted internship "${removed.title}".`,
      ipAddress: req.ip,
    });
    saveState(state);
    return { statusCode: 200, body: { deleted: true, id: removed.id } };
  }

  // -------------------- COMPANIES --------------------
  if (method === 'GET' && route === '/companies') {
    const rows = state.companies.map((c) => ({
      ...c,
      opportunityCount: state.internships.filter((i) => i.companyId === c.id).length,
      applicationCount: state.applications.filter((a) => {
        const opp = state.internships.find((i) => i.id === a.internshipId);
        return opp?.companyId === c.id;
      }).length,
    }));
    return { statusCode: 200, body: { items: rows } };
  }

  if (method === 'POST' && route === '/companies') {
    requireRole(user, ['admin']);
    const parsed = companySchema.safeParse(parseJsonBody(req.rawBody));
    if (!parsed.success) throw badRequest('Validation failed.', parsed.error.flatten().fieldErrors);
    if (state.companies.some((c) => c.name.toLowerCase() === parsed.data.name.toLowerCase())) {
      throw conflict('A partner company with this name already exists.');
    }
    const now = new Date().toISOString();
    const company = {
      id: `comp-${crypto.randomUUID().slice(0, 8)}`,
      ...parsed.data,
      website: parsed.data.website || null,
      contactPhone: parsed.data.contactPhone || null,
      description: parsed.data.description || null,
      isVerified: parsed.data.isVerified ?? true,
      createdAt: now,
      updatedAt: now,
    };
    state.companies.unshift(company);
    recordAudit(state, {
      actorId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'COMPANY_CREATED',
      entityType: 'company',
      entityId: company.id,
      summary: `Added partner company "${company.name}".`,
      ipAddress: req.ip,
    });
    saveState(state);
    return { statusCode: 201, body: company };
  }

  if (method === 'PUT' && (params = matchPath('/companies/:id', route))) {
    requireRole(user, ['admin']);
    const comp = state.companies.find((c) => c.id === params!.id);
    if (!comp) throw notFound('Company not found.');
    const parsed = companySchema.safeParse(parseJsonBody(req.rawBody));
    if (!parsed.success) throw badRequest('Validation failed.', parsed.error.flatten().fieldErrors);
    Object.assign(comp, parsed.data, {
      website: parsed.data.website || null,
      contactPhone: parsed.data.contactPhone || null,
      description: parsed.data.description || null,
      updatedAt: new Date().toISOString(),
    });
    recordAudit(state, {
      actorId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'COMPANY_UPDATED',
      entityType: 'company',
      entityId: comp.id,
      summary: `Updated partner company "${comp.name}".`,
      ipAddress: req.ip,
    });
    saveState(state);
    return { statusCode: 200, body: comp };
  }

  if (method === 'DELETE' && (params = matchPath('/companies/:id', route))) {
    requireRole(user, ['admin']);
    if (state.internships.some((i) => i.companyId === params!.id)) {
      throw conflict('Cannot delete company with linked internship opportunities.');
    }
    const idx = state.companies.findIndex((c) => c.id === params!.id);
    if (idx === -1) throw notFound('Company not found.');
    const [removed] = state.companies.splice(idx, 1);
    saveState(state);
    return { statusCode: 200, body: { deleted: true, id: removed.id } };
  }

  // -------------------- APPLICATIONS --------------------
  if (method === 'GET' && route === '/applications') {
    let items = state.applications;
    if (user.role === 'student') {
      items = items.filter((a) => a.studentId === user.id);
    } else if (user.role === 'faculty') {
      const assigned = getAssignedStudentIds(state, user.id);
      items = items.filter((a) => assigned.has(a.studentId));
    }
    if (query.status && query.status !== 'all') {
      items = items.filter((a) => a.status === query.status);
    }
    if (query.search) {
      const q = query.search.toLowerCase();
      items = items.filter((a) => {
        const opp = state.internships.find((i) => i.id === a.internshipId);
        const comp = opp ? state.companies.find((c) => c.id === opp.companyId) : null;
        const stu = state.users.find((u) => u.id === a.studentId);
        return (
          opp?.title.toLowerCase().includes(q) ||
          comp?.name.toLowerCase().includes(q) ||
          stu?.fullName.toLowerCase().includes(q) ||
          stu?.department.toLowerCase().includes(q)
        );
      });
    }
    const enriched = items
      .sort((a, b) => b.appliedAt.localeCompare(a.appliedAt))
      .map((a) => enrichApplication(state, a.id))
      .filter(Boolean);
    return { statusCode: 200, body: { items: enriched, total: enriched.length } };
  }

  if (method === 'GET' && (params = matchPath('/applications/:id', route))) {
    const app = state.applications.find((a) => a.id === params!.id);
    if (!app) throw notFound('Application not found.');
    assertCanAccessStudentRecord(user, app.studentId, state);
    return { statusCode: 200, body: enrichApplication(state, app.id) };
  }

  if (method === 'POST' && route === '/applications') {
    requireRole(user, ['student']);
    const parsed = createApplicationSchema.safeParse(parseJsonBody(req.rawBody));
    if (!parsed.success) throw badRequest('Validation failed.', parsed.error.flatten().fieldErrors);
    const data = parsed.data;
    const internship = state.internships.find((i) => i.id === data.internshipId);
    if (!internship || internship.status !== 'published') {
      throw notFound('This internship opportunity is not currently accepting applications.');
    }
    const today = new Date().toISOString().slice(0, 10);
    if (internship.deadline < today) {
      throw badRequest(`Application deadline passed on ${internship.deadline}.`);
    }
    if (
      state.applications.some(
        (a) => a.internshipId === internship.id && a.studentId === user.id
      )
    ) {
      throw conflict('You have already applied for this internship opportunity.');
    }
    const policy = state.internshipPolicies[0];
    const activeCount = state.applications.filter(
      (a) => a.studentId === user.id && a.status !== 'rejected'
    ).length;
    if (policy && activeCount >= policy.maxApplications) {
      throw badRequest(`Maximum active application limit (${policy.maxApplications}) reached.`);
    }

    const eligibility = evaluateEligibility(state, user, internship);
    if (!eligibility.eligible) {
      const failed = eligibility.checks
        .filter((c) => !c.passed)
        .map((c) => c.label)
        .join(', ');
      throw badRequest(`You do not meet the eligibility criteria: ${failed}.`);
    }

    const now = new Date().toISOString();
    const appId = `app-${crypto.randomUUID().slice(0, 8)}`;
    state.applications.unshift({
      id: appId,
      internshipId: internship.id,
      studentId: user.id,
      status: 'pending',
      coverLetter: data.coverLetter,
      expectedStart: data.expectedStart || null,
      portfolioLink: data.portfolioLink || null,
      resumeDocId: data.resumeDocId || null,
      reviewedBy: null,
      reviewerComment: null,
      matchScore: eligibility.matchScore,
      appliedAt: now,
      reviewedAt: null,
      updatedAt: now,
    });

    if (data.resumeDocId) {
      const doc = state.documents.find((d) => d.id === data.resumeDocId && d.ownerId === user.id);
      if (doc) doc.applicationId = appId;
    }

    state.applicationStatusHistory.push({
      id: `ash-${crypto.randomUUID().slice(0, 8)}`,
      applicationId: appId,
      fromStatus: null,
      toStatus: 'pending',
      changedBy: user.id,
      comment: 'Application submitted by student.',
      createdAt: now,
    });

    // Notify student + assigned faculty coordinator
    await dispatchNotification(state, {
      userId: user.id,
      title: `Application Submitted — ${internship.title}`,
      message: `Your application for ${internship.title} is now Pending review by your faculty coordinator.`,
      type: 'application',
      linkPath: `/applications/${appId}`,
    });
    const assignment = state.facultyAssignments.find((fa) => fa.studentId === user.id && fa.isActive);
    if (assignment) {
      await dispatchNotification(state, {
        userId: assignment.facultyId,
        title: `New Application Pending Review`,
        message: `${user.fullName} applied for ${internship.title}. Please verify documents and review.`,
        type: 'application',
        linkPath: '/faculty',
      });
    }

    recordAudit(state, {
      actorId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'APPLICATION_SUBMITTED',
      entityType: 'application',
      entityId: appId,
      summary: `Applied for "${internship.title}".`,
      ipAddress: req.ip,
    });

    saveState(state);
    return { statusCode: 201, body: enrichApplication(state, appId) };
  }

  if (method === 'PATCH' && (params = matchPath('/applications/:id/review', route))) {
    requireRole(user, ['faculty', 'admin']);
    const app = state.applications.find((a) => a.id === params!.id);
    if (!app) throw notFound('Application not found.');
    assertCanAccessStudentRecord(user, app.studentId, state);

    const parsed = reviewApplicationSchema.safeParse(parseJsonBody(req.rawBody));
    if (!parsed.success) throw badRequest('Validation failed.', parsed.error.flatten().fieldErrors);

    if (app.status === 'completed') {
      throw badRequest('Completed applications cannot be re-opened for review.');
    }

    const prevStatus = app.status;
    const now = new Date().toISOString();
    app.status = parsed.data.status;
    app.reviewedBy = user.id;
    app.reviewerComment = parsed.data.comment;
    app.reviewedAt = now;
    app.updatedAt = now;

    state.applicationStatusHistory.push({
      id: `ash-${crypto.randomUUID().slice(0, 8)}`,
      applicationId: app.id,
      fromStatus: prevStatus,
      toStatus: app.status,
      changedBy: user.id,
      comment: parsed.data.comment,
      createdAt: now,
    });

    state.feedback.unshift({
      id: `fb-${crypto.randomUUID().slice(0, 8)}`,
      applicationId: app.id,
      authorId: user.id,
      recipientId: app.studentId,
      category: 'application',
      message: parsed.data.comment,
      rating: null,
      createdAt: now,
    });

    const opp = state.internships.find((i) => i.id === app.internshipId);
    await dispatchNotification(state, {
      userId: app.studentId,
      title: `Application ${app.status.replace('_', ' ').toUpperCase()} — ${opp?.title || 'Internship'}`,
      message: `${user.fullName}: ${parsed.data.comment}`,
      type: 'application',
      linkPath: `/applications/${app.id}`,
      sendSnsBroadcast: app.status === 'approved',
    });

    recordAudit(state, {
      actorId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: `APPLICATION_${app.status.toUpperCase()}`,
      entityType: 'application',
      entityId: app.id,
      summary: `Moved application ${app.id} from ${prevStatus} to ${app.status}.`,
      ipAddress: req.ip,
    });
    saveState(state);
    return { statusCode: 200, body: enrichApplication(state, app.id) };
  }

  // -------------------- DOCUMENTS --------------------
  if (method === 'GET' && route === '/documents') {
    let docs = state.documents;
    if (user.role === 'student') {
      docs = docs.filter((d) => d.ownerId === user.id);
    } else if (user.role === 'faculty') {
      const assigned = getAssignedStudentIds(state, user.id);
      docs = docs.filter((d) => assigned.has(d.ownerId));
    }
    const items = docs
      .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))
      .map((d) => ({
        ...d,
        ownerName: state.users.find((u) => u.id === d.ownerId)?.fullName || 'Unknown',
        ownerDept: state.users.find((u) => u.id === d.ownerId)?.department || '',
        verifiedByName: d.verifiedBy
          ? state.users.find((u) => u.id === d.verifiedBy)?.fullName || null
          : null,
      }));
    return { statusCode: 200, body: { items } };
  }

  if (method === 'POST' && route === '/documents/upload-url') {
    const parsed = uploadUrlRequestSchema.safeParse(parseJsonBody(req.rawBody));
    if (!parsed.success) throw badRequest('Validation failed.', parsed.error.flatten().fieldErrors);
    const data = parsed.data;
    if (data.applicationId) {
      const app = state.applications.find((a) => a.id === data.applicationId);
      if (!app) throw notFound('Linked application not found.');
      assertCanAccessStudentRecord(user, app.studentId, state);
    }
    const target = await createUploadTarget({
      ownerId: user.id,
      fileName: data.fileName,
      mimeType: data.mimeType,
      sizeBytes: data.sizeBytes,
      baseApiUrl: req.baseApiUrl,
    });
    const docId = `doc-${crypto.randomUUID().slice(0, 8)}`;
    const record = {
      id: docId,
      ownerId: user.id,
      applicationId: data.applicationId || null,
      docType: data.docType,
      fileName: target.safeName,
      mimeType: data.mimeType,
      sizeBytes: data.sizeBytes,
      storageProvider: target.provider,
      storageKey: target.storageKey,
      verificationStatus: 'pending' as const,
      verifiedBy: null,
      verificationNote: null,
      verifiedAt: null,
      uploadedAt: new Date().toISOString(),
    };
    state.documents.unshift(record);
    recordAudit(state, {
      actorId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'DOCUMENT_UPLOAD_INITIATED',
      entityType: 'document',
      entityId: docId,
      summary: `Uploaded ${data.docType}: ${target.safeName} (${target.provider}).`,
      ipAddress: req.ip,
    });
    saveState(state);
    return { statusCode: 201, body: { document: record, upload: target } };
  }

  if (method === 'GET' && (params = matchPath('/documents/:id/download-url', route))) {
    const doc = state.documents.find((d) => d.id === params!.id);
    if (!doc) throw notFound('Document not found.');
    assertCanAccessStudentRecord(user, doc.ownerId, state);
    const target = await createDownloadTarget({
      storageKey: doc.storageKey,
      storageProvider: doc.storageProvider,
      fileName: doc.fileName,
      mimeType: doc.mimeType,
      ownerId: doc.ownerId,
      baseApiUrl: req.baseApiUrl,
    });
    return { statusCode: 200, body: { document: doc, ...target } };
  }

  if (method === 'PATCH' && (params = matchPath('/documents/:id/verify', route))) {
    requireRole(user, ['faculty', 'admin']);
    const doc = state.documents.find((d) => d.id === params!.id);
    if (!doc) throw notFound('Document not found.');
    assertCanAccessStudentRecord(user, doc.ownerId, state);
    const parsed = verifyDocSchema.safeParse(parseJsonBody(req.rawBody));
    if (!parsed.success) throw badRequest('Validation failed.');
    doc.verificationStatus = parsed.data.status;
    doc.verificationNote = parsed.data.note || null;
    doc.verifiedBy = user.id;
    doc.verifiedAt = new Date().toISOString();

    await dispatchNotification(state, {
      userId: doc.ownerId,
      title: `Document ${doc.verificationStatus === 'verified' ? 'Verified' : 'Needs Re-upload'}`,
      message: `${doc.fileName} was marked ${doc.verificationStatus} by ${user.fullName}.${doc.verificationNote ? ` Note: ${doc.verificationNote}` : ''}`,
      type: 'verification',
      linkPath: '/documents',
    });

    recordAudit(state, {
      actorId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: `DOCUMENT_${doc.verificationStatus.toUpperCase()}`,
      entityType: 'document',
      entityId: doc.id,
      summary: `Marked ${doc.fileName} as ${doc.verificationStatus}.`,
      ipAddress: req.ip,
    });
    saveState(state);
    return { statusCode: 200, body: doc };
  }

  // -------------------- PROGRESS REPORTS --------------------
  if (method === 'GET' && route === '/progress-reports') {
    let items = state.progressReports;
    if (user.role === 'student') {
      items = items.filter((r) => r.studentId === user.id);
    } else if (user.role === 'faculty') {
      const assigned = getAssignedStudentIds(state, user.id);
      items = items.filter((r) => assigned.has(r.studentId));
    }
    const enriched = items
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
      .map((r) => {
        const app = state.applications.find((a) => a.id === r.applicationId);
        const opp = app ? state.internships.find((i) => i.id === app.internshipId) : null;
        const comp = opp ? state.companies.find((c) => c.id === opp.companyId) : null;
        return {
          ...r,
          studentName: state.users.find((u) => u.id === r.studentId)?.fullName || 'Unknown',
          internshipTitle: opp?.title || 'Internship',
          companyName: comp?.name || '',
          reviewedByName: r.reviewedBy
            ? state.users.find((u) => u.id === r.reviewedBy)?.fullName || null
            : null,
        };
      });
    return { statusCode: 200, body: { items: enriched } };
  }

  if (method === 'POST' && route === '/progress-reports') {
    requireRole(user, ['student']);
    const parsed = progressReportSchema.safeParse(parseJsonBody(req.rawBody));
    if (!parsed.success) throw badRequest('Validation failed.', parsed.error.flatten().fieldErrors);
    const app = state.applications.find((a) => a.id === parsed.data.applicationId);
    if (!app || app.studentId !== user.id) throw notFound('Application not found.');
    if (app.status !== 'approved' && app.status !== 'completed') {
      throw badRequest('Progress reports can only be submitted after faculty approval.');
    }
    const report = {
      id: `pr-${crypto.randomUUID().slice(0, 8)}`,
      ...parsed.data,
      challenges: parsed.data.challenges || null,
      documentId: parsed.data.documentId || null,
      studentId: user.id,
      status: 'submitted' as const,
      facultyFeedback: null,
      reviewedBy: null,
      submittedAt: new Date().toISOString(),
      reviewedAt: null,
    };
    state.progressReports.unshift(report);
    const assignment = state.facultyAssignments.find((fa) => fa.studentId === user.id && fa.isActive);
    if (assignment) {
      await dispatchNotification(state, {
        userId: assignment.facultyId,
        title: `Week ${report.weekNumber} Progress Report Submitted`,
        message: `${user.fullName} logged ${report.hoursLogged} hrs (${report.completionPct}% complete).`,
        type: 'progress',
        linkPath: '/progress',
      });
    }
    recordAudit(state, {
      actorId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'PROGRESS_REPORT_SUBMITTED',
      entityType: 'progress_report',
      entityId: report.id,
      summary: `Submitted Week ${report.weekNumber} progress report (${report.completionPct}%).`,
      ipAddress: req.ip,
    });
    saveState(state);
    return { statusCode: 201, body: report };
  }

  if (method === 'PATCH' && (params = matchPath('/progress-reports/:id/review', route))) {
    requireRole(user, ['faculty', 'admin']);
    const report = state.progressReports.find((r) => r.id === params!.id);
    if (!report) throw notFound('Progress report not found.');
    assertCanAccessStudentRecord(user, report.studentId, state);
    const parsed = reviewProgressSchema.safeParse(parseJsonBody(req.rawBody));
    if (!parsed.success) throw badRequest('Validation failed.');
    report.status = parsed.data.status;
    report.facultyFeedback = parsed.data.facultyFeedback;
    report.reviewedBy = user.id;
    report.reviewedAt = new Date().toISOString();

    state.feedback.unshift({
      id: `fb-${crypto.randomUUID().slice(0, 8)}`,
      applicationId: report.applicationId,
      authorId: user.id,
      recipientId: report.studentId,
      category: 'progress',
      message: `Week ${report.weekNumber}: ${parsed.data.facultyFeedback}`,
      rating: null,
      createdAt: new Date().toISOString(),
    });

    await dispatchNotification(state, {
      userId: report.studentId,
      title: `Week ${report.weekNumber} Report ${report.status === 'reviewed' ? 'Reviewed' : 'Needs Revision'}`,
      message: `${user.fullName}: ${parsed.data.facultyFeedback}`,
      type: 'progress',
      linkPath: '/progress',
    });

    saveState(state);
    return { statusCode: 200, body: report };
  }

  // -------------------- CERTIFICATES --------------------
  if (method === 'GET' && route === '/certificates') {
    let items = state.certificates;
    if (user.role === 'student') {
      items = items.filter((c) => c.studentId === user.id);
    } else if (user.role === 'faculty') {
      const assigned = getAssignedStudentIds(state, user.id);
      items = items.filter((c) => assigned.has(c.studentId));
    }
    const enriched = items.map((c) => {
      const doc = state.documents.find((d) => d.id === c.documentId);
      const app = state.applications.find((a) => a.id === c.applicationId);
      const opp = app ? state.internships.find((i) => i.id === app.internshipId) : null;
      return {
        ...c,
        studentName: state.users.find((u) => u.id === c.studentId)?.fullName || 'Unknown',
        fileName: doc?.fileName || 'certificate.pdf',
        internshipTitle: opp?.title || 'Internship',
        verifiedByName: c.verifiedBy
          ? state.users.find((u) => u.id === c.verifiedBy)?.fullName || null
          : null,
      };
    });
    return { statusCode: 200, body: { items: enriched } };
  }

  if (method === 'POST' && route === '/certificates') {
    requireRole(user, ['student']);
    const parsed = certificateSchema.safeParse(parseJsonBody(req.rawBody));
    if (!parsed.success) throw badRequest('Validation failed.', parsed.error.flatten().fieldErrors);
    const app = state.applications.find((a) => a.id === parsed.data.applicationId && a.studentId === user.id);
    if (!app) throw notFound('Approved application not found.');
    if (app.status !== 'approved' && app.status !== 'completed') {
      throw badRequest('Certificates can only be submitted for approved internships.');
    }
    const doc = state.documents.find((d) => d.id === parsed.data.documentId && d.ownerId === user.id);
    if (!doc) throw badRequest('Uploaded certificate document not found.');
    if (state.certificates.some((c) => c.certificateNumber === parsed.data.certificateNumber)) {
      throw conflict('A certificate with this serial number has already been submitted.');
    }
    const cert = {
      id: `cert-${crypto.randomUUID().slice(0, 8)}`,
      ...parsed.data,
      grade: parsed.data.grade || null,
      studentId: user.id,
      status: 'pending' as const,
      verifiedBy: null,
      verificationNote: null,
      verifiedAt: null,
      createdAt: new Date().toISOString(),
    };
    state.certificates.unshift(cert);
    doc.applicationId = app.id;
    const assignment = state.facultyAssignments.find((fa) => fa.studentId === user.id && fa.isActive);
    if (assignment) {
      await dispatchNotification(state, {
        userId: assignment.facultyId,
        title: `Completion Certificate Submitted`,
        message: `${user.fullName} submitted certificate ${cert.certificateNumber} for verification.`,
        type: 'certificate',
        linkPath: '/faculty',
      });
    }
    recordAudit(state, {
      actorId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'CERTIFICATE_SUBMITTED',
      entityType: 'certificate',
      entityId: cert.id,
      summary: `Submitted completion certificate ${cert.certificateNumber}.`,
      ipAddress: req.ip,
    });
    saveState(state);
    return { statusCode: 201, body: cert };
  }

  if (method === 'PATCH' && (params = matchPath('/certificates/:id/verify', route))) {
    requireRole(user, ['faculty', 'admin']);
    const cert = state.certificates.find((c) => c.id === params!.id);
    if (!cert) throw notFound('Certificate not found.');
    assertCanAccessStudentRecord(user, cert.studentId, state);
    const parsed = verifyCertificateSchema.safeParse(parseJsonBody(req.rawBody));
    if (!parsed.success) throw badRequest('Validation failed.');

    const now = new Date().toISOString();
    cert.status = parsed.data.status;
    cert.verificationNote = parsed.data.note || null;
    cert.verifiedBy = user.id;
    cert.verifiedAt = now;

    const doc = state.documents.find((d) => d.id === cert.documentId);
    if (doc) {
      doc.verificationStatus = cert.status;
      doc.verifiedBy = user.id;
      doc.verifiedAt = now;
      doc.verificationNote = cert.verificationNote;
    }

    if (cert.status === 'verified') {
      const app = state.applications.find((a) => a.id === cert.applicationId);
      if (app && app.status !== 'completed') {
        const prev = app.status;
        app.status = 'completed';
        app.updatedAt = now;
        state.applicationStatusHistory.push({
          id: `ash-${crypto.randomUUID().slice(0, 8)}`,
          applicationId: app.id,
          fromStatus: prev,
          toStatus: 'completed',
          changedBy: user.id,
          comment: `Completion certificate ${cert.certificateNumber} verified.`,
          createdAt: now,
        });
      }
    }

    await dispatchNotification(state, {
      userId: cert.studentId,
      title: `Certificate ${cert.status === 'verified' ? 'Verified' : 'Rejected'}`,
      message: `Certificate ${cert.certificateNumber} was ${cert.status} by ${user.fullName}.${cert.verificationNote ? ` Note: ${cert.verificationNote}` : ''}`,
      type: 'certificate',
      linkPath: '/documents',
      sendSnsBroadcast: cert.status === 'verified',
    });

    recordAudit(state, {
      actorId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: `CERTIFICATE_${cert.status.toUpperCase()}`,
      entityType: 'certificate',
      entityId: cert.id,
      summary: `Marked certificate ${cert.certificateNumber} as ${cert.status}.`,
      ipAddress: req.ip,
    });
    saveState(state);
    return { statusCode: 200, body: cert };
  }

  // -------------------- FEEDBACK --------------------
  if (method === 'POST' && route === '/feedback') {
    requireRole(user, ['faculty', 'admin']);
    const parsed = feedbackSchema.safeParse(parseJsonBody(req.rawBody));
    if (!parsed.success) throw badRequest('Validation failed.');
    const app = state.applications.find((a) => a.id === parsed.data.applicationId);
    if (!app) throw notFound('Application not found.');
    assertCanAccessStudentRecord(user, app.studentId, state);
    const item = {
      id: `fb-${crypto.randomUUID().slice(0, 8)}`,
      applicationId: app.id,
      authorId: user.id,
      recipientId: app.studentId,
      category: parsed.data.category,
      message: parsed.data.message,
      rating: parsed.data.rating || null,
      createdAt: new Date().toISOString(),
    };
    state.feedback.unshift(item);
    await dispatchNotification(state, {
      userId: app.studentId,
      title: `New Feedback from ${user.fullName}`,
      message: parsed.data.message,
      type: 'progress',
      linkPath: `/applications/${app.id}`,
    });
    saveState(state);
    return { statusCode: 201, body: item };
  }

  // -------------------- NOTIFICATIONS --------------------
  if (method === 'GET' && route === '/notifications') {
    const items = state.notifications
      .filter((n) => n.userId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const prefs = state.notificationPreferences.find((p) => p.userId === user.id) || {
      userId: user.id,
      emailEnabled: true,
      snsAlertsEnabled: false,
      applicationAlerts: true,
      deadlineReminders: true,
      feedbackAlerts: true,
      updatedAt: new Date().toISOString(),
    };
    return {
      statusCode: 200,
      body: {
        items,
        unreadCount: items.filter((i) => !i.isRead).length,
        preferences: prefs,
      },
    };
  }

  if (method === 'PATCH' && (params = matchPath('/notifications/:id/read', route))) {
    const item = state.notifications.find((n) => n.id === params!.id && n.userId === user.id);
    if (!item) throw notFound('Notification not found.');
    item.isRead = true;
    saveState(state);
    return { statusCode: 200, body: item };
  }

  if (method === 'POST' && route === '/notifications/read-all') {
    for (const n of state.notifications) {
      if (n.userId === user.id) n.isRead = true;
    }
    saveState(state);
    return { statusCode: 200, body: { ok: true } };
  }

  if (method === 'PUT' && route === '/notifications/preferences') {
    const parsed = notificationPrefsSchema.safeParse(parseJsonBody(req.rawBody));
    if (!parsed.success) throw badRequest('Validation failed.');
    const existing = state.notificationPreferences.find((p) => p.userId === user.id);
    const updated = {
      userId: user.id,
      ...parsed.data,
      updatedAt: new Date().toISOString(),
    };
    if (existing) Object.assign(existing, updated);
    else state.notificationPreferences.push(updated);
    saveState(state);
    return { statusCode: 200, body: updated };
  }

  // -------------------- FACULTY --------------------
  if (method === 'GET' && route === '/faculty/students') {
    requireRole(user, ['faculty', 'admin']);
    const allowedIds =
      user.role === 'faculty' ? getAssignedStudentIds(state, user.id) : null;
    const students = state.users
      .filter((u) => u.role === 'student' && (!allowedIds || allowedIds.has(u.id)))
      .map((u) => {
        const safe = toSafeUser(state, u.id)!;
        const apps = state.applications.filter((a) => a.studentId === u.id);
        const reports = state.progressReports.filter((r) => r.studentId === u.id);
        const latestPct = reports.length
          ? Math.max(...reports.map((r) => r.completionPct))
          : 0;
        const docsPending = state.documents.filter(
          (d) => d.ownerId === u.id && d.verificationStatus === 'pending'
        ).length;
        return {
          ...safe,
          applicationCount: apps.length,
          approvedCount: apps.filter((a) => a.status === 'approved' || a.status === 'completed').length,
          completedCount: apps.filter((a) => a.status === 'completed').length,
          pendingDocs: docsPending,
          latestProgressPct: latestPct,
        };
      });
    return { statusCode: 200, body: { items: students } };
  }

  // -------------------- ANALYTICS & REPORTS --------------------
  if (method === 'GET' && route === '/analytics/summary') {
    return { statusCode: 200, body: buildAnalytics(state, user) };
  }

  if (method === 'GET' && route === '/reports/export') {
    requireRole(user, ['faculty', 'admin']);
    const type = query.type || 'applications';
    const assigned = user.role === 'faculty' ? getAssignedStudentIds(state, user.id) : null;
    let csvContent = '';
    let filename = `careertrack-${type}.csv`;

    if (type === 'students') {
      const rows = state.users
        .filter((u) => u.role === 'student' && (!assigned || assigned.has(u.id)))
        .map((u) => {
          const sp = state.studentProfiles.find((p) => p.userId === u.id);
          const apps = state.applications.filter((a) => a.studentId === u.id);
          return [
            sp?.rollNumber || '',
            u.fullName,
            u.email,
            u.department,
            sp?.yearOfStudy || '',
            sp?.cgpa || '',
            apps.length,
            apps.filter((a) => a.status === 'completed').length,
          ];
        });
      csvContent = toCsv(
        ['Roll Number', 'Name', 'Email', 'Department', 'Year', 'CGPA', 'Applications', 'Completed'],
        rows
      );
    } else if (type === 'departments') {
      const depts = new Map<string, { students: number; applications: number; approved: number; completed: number }>();
      for (const u of state.users.filter((x) => x.role === 'student' && (!assigned || assigned.has(x.id)))) {
        const entry = depts.get(u.department) || { students: 0, applications: 0, approved: 0, completed: 0 };
        entry.students++;
        const apps = state.applications.filter((a) => a.studentId === u.id);
        entry.applications += apps.length;
        entry.approved += apps.filter((a) => a.status === 'approved' || a.status === 'completed').length;
        entry.completed += apps.filter((a) => a.status === 'completed').length;
        depts.set(u.department, entry);
      }
      csvContent = toCsv(
        ['Department', 'Students', 'Applications', 'Approved/Completed', 'Completed'],
        Array.from(depts.entries()).map(([dept, d]) => [dept, d.students, d.applications, d.approved, d.completed])
      );
    } else {
      filename = 'careertrack-applications.csv';
      const rows = state.applications
        .filter((a) => !assigned || assigned.has(a.studentId))
        .map((a) => {
          const stu = state.users.find((u) => u.id === a.studentId);
          const opp = state.internships.find((i) => i.id === a.internshipId);
          const comp = opp ? state.companies.find((c) => c.id === opp.companyId) : null;
          return [
            a.id,
            stu?.fullName || '',
            stu?.department || '',
            comp?.name || '',
            opp?.title || '',
            a.status,
            `${a.matchScore}%`,
            a.appliedAt.slice(0, 10),
          ];
        });
      csvContent = toCsv(
        ['Application ID', 'Student', 'Department', 'Company', 'Role', 'Status', 'Match Score', 'Applied Date'],
        rows
      );
    }

    return {
      statusCode: 200,
      isBinary: true,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
      body: Buffer.from(csvContent, 'utf8'),
    };
  }

  // -------------------- ADMIN --------------------
  if (method === 'GET' && route === '/admin/users') {
    requireRole(user, ['admin']);
    const items = state.users.map((u) => toSafeUser(state, u.id));
    return { statusCode: 200, body: { items } };
  }

  if (method === 'POST' && route === '/admin/users') {
    requireRole(user, ['admin']);
    const parsed = createUserAdminSchema.safeParse(parseJsonBody(req.rawBody));
    if (!parsed.success) throw badRequest('Validation failed.', parsed.error.flatten().fieldErrors);
    const data = parsed.data;
    if (state.users.some((u) => u.email.toLowerCase() === data.email)) {
      throw conflict('Email is already registered.');
    }
    const now = new Date().toISOString();
    const id = `usr-${data.role.slice(0, 3)}-${crypto.randomUUID().slice(0, 6)}`;
    state.users.unshift({
      id,
      cognitoSub: null,
      email: data.email,
      passwordHash: hashPassword(data.password || env.localSeedPassword),
      fullName: data.fullName,
      role: data.role,
      department: data.department,
      phone: data.phone || null,
      avatarInitials: makeInitials(data.fullName),
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
    if (data.role === 'student') {
      state.studentProfiles.push({
        userId: id,
        rollNumber: (data.rollNumber || `STU-${Date.now().toString().slice(-5)}`).toUpperCase(),
        yearOfStudy: data.yearOfStudy || 3,
        semester: (data.yearOfStudy || 3) * 2 - 1,
        cgpa: data.cgpa ?? 7.5,
        activeBacklogs: 0,
        skills: [],
        bio: null,
        linkedinUrl: null,
        githubUrl: null,
        portfolioUrl: null,
        graduationYear: new Date().getFullYear() + 1,
        updatedAt: now,
      });
    } else if (data.role === 'faculty') {
      state.facultyProfiles.push({
        userId: id,
        employeeId: (data.employeeId || `FAC-${Date.now().toString().slice(-4)}`).toUpperCase(),
        designation: data.designation || 'Assistant Professor',
        specialization: data.department,
        officeRoom: null,
        maxStudents: 25,
        updatedAt: now,
      });
    }
    recordAudit(state, {
      actorId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'USER_CREATED',
      entityType: 'user',
      entityId: id,
      summary: `Created ${data.role} account for ${data.fullName}.`,
      ipAddress: req.ip,
    });
    saveState(state);
    return { statusCode: 201, body: toSafeUser(state, id) };
  }

  if (method === 'PATCH' && (params = matchPath('/admin/users/:id/status', route))) {
    requireRole(user, ['admin']);
    const target = state.users.find((u) => u.id === params!.id);
    if (!target) throw notFound('User not found.');
    if (target.id === user.id) throw badRequest('You cannot deactivate your own admin account.');
    const body = parseJsonBody(req.rawBody) as { isActive?: boolean };
    target.isActive = Boolean(body.isActive);
    target.updatedAt = new Date().toISOString();
    recordAudit(state, {
      actorId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: target.isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
      entityType: 'user',
      entityId: target.id,
      summary: `${target.isActive ? 'Activated' : 'Deactivated'} account ${target.email}.`,
      ipAddress: req.ip,
    });
    saveState(state);
    return { statusCode: 200, body: toSafeUser(state, target.id) };
  }

  if (method === 'GET' && route === '/admin/assignments') {
    requireRole(user, ['admin', 'faculty']);
    const items = state.facultyAssignments
      .filter((fa) => fa.isActive && (user.role === 'admin' || fa.facultyId === user.id))
      .map((fa) => ({
        ...fa,
        facultyName: state.users.find((u) => u.id === fa.facultyId)?.fullName || '',
        facultyDept: state.users.find((u) => u.id === fa.facultyId)?.department || '',
        studentName: state.users.find((u) => u.id === fa.studentId)?.fullName || '',
        studentDept: state.users.find((u) => u.id === fa.studentId)?.department || '',
      }));
    return { statusCode: 200, body: { items } };
  }

  if (method === 'POST' && route === '/admin/assignments') {
    requireRole(user, ['admin']);
    const parsed = assignFacultySchema.safeParse(parseJsonBody(req.rawBody));
    if (!parsed.success) throw badRequest('Validation failed.');
    const fac = state.users.find((u) => u.id === parsed.data.facultyId && u.role === 'faculty');
    const stu = state.users.find((u) => u.id === parsed.data.studentId && u.role === 'student');
    if (!fac || !stu) throw badRequest('Valid faculty and student IDs are required.');

    // Deactivate previous active mentor mapping for this student.
    for (const fa of state.facultyAssignments) {
      if (fa.studentId === stu.id && fa.isActive) fa.isActive = false;
    }
    const assignment = {
      id: `fa-${crypto.randomUUID().slice(0, 8)}`,
      facultyId: fac.id,
      studentId: stu.id,
      assignedBy: user.id,
      assignedAt: new Date().toISOString(),
      isActive: true,
    };
    state.facultyAssignments.unshift(assignment);
    recordAudit(state, {
      actorId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'FACULTY_ASSIGNED',
      entityType: 'faculty_assignment',
      entityId: assignment.id,
      summary: `Assigned ${fac.fullName} as coordinator for ${stu.fullName}.`,
      ipAddress: req.ip,
    });
    saveState(state);
    return { statusCode: 201, body: assignment };
  }

  if (method === 'GET' && route === '/admin/policies') {
    return { statusCode: 200, body: state.internshipPolicies[0] };
  }

  if (method === 'PUT' && route === '/admin/policies') {
    requireRole(user, ['admin']);
    const parsed = policySchema.safeParse(parseJsonBody(req.rawBody));
    if (!parsed.success) throw badRequest('Validation failed.', parsed.error.flatten().fieldErrors);
    const current = state.internshipPolicies[0];
    Object.assign(current, parsed.data, {
      updatedBy: user.id,
      updatedAt: new Date().toISOString(),
    });
    recordAudit(state, {
      actorId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'POLICY_UPDATED',
      entityType: 'policy',
      entityId: current.id,
      summary: `Updated internship policy for academic year ${current.academicYear}.`,
      ipAddress: req.ip,
    });
    saveState(state);
    return { statusCode: 200, body: current };
  }

  if (method === 'GET' && route === '/admin/audit-logs') {
    requireRole(user, ['admin']);
    const limit = Math.min(200, Math.max(10, Number(query.limit) || 50));
    return {
      statusCode: 200,
      body: { items: state.auditLogs.slice(0, limit), total: state.auditLogs.length },
    };
  }

  throw notFound(`Route ${method} ${route} not found.`);
}

function listInternships(state: DatabaseState, query: Record<string, string>, user: User | null): ApiResponse {
  let items = state.internships;
  if (!user || user.role === 'student') {
    items = items.filter((i) => i.status === 'published');
  } else if (query.status && query.status !== 'all') {
    items = items.filter((i) => i.status === query.status);
  }
  if (query.category && query.category !== 'all') {
    items = items.filter((i) => i.category === query.category);
  }
  if (query.workMode && query.workMode !== 'all') {
    items = items.filter((i) => i.workMode === query.workMode);
  }
  if (query.search) {
    const q = query.search.toLowerCase();
    items = items.filter((i) => {
      const comp = state.companies.find((c) => c.id === i.companyId);
      return (
        i.title.toLowerCase().includes(q) ||
        i.description.toLowerCase().includes(q) ||
        i.location.toLowerCase().includes(q) ||
        i.requiredSkills.some((s) => s.toLowerCase().includes(q)) ||
        comp?.name.toLowerCase().includes(q)
      );
    });
  }
  const sort = query.sort || 'deadline';
  const sorted = [...items].sort((a, b) => {
    if (sort === 'stipend_desc') return b.stipendMonthly - a.stipendMonthly;
    if (sort === 'stipend_asc') return a.stipendMonthly - b.stipendMonthly;
    if (sort === 'newest') return b.createdAt.localeCompare(a.createdAt);
    return a.deadline.localeCompare(b.deadline);
  });

  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 12));
  const start = (page - 1) * limit;
  const paged = sorted.slice(start, start + limit).map((i) => enrichInternship(state, i, user));
  const categories = Array.from(new Set(state.internships.map((i) => i.category)));

  return {
    statusCode: 200,
    body: {
      items: paged,
      total: sorted.length,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(sorted.length / limit)),
      categories,
    },
  };
}

function buildAnalytics(state: DatabaseState, user: User) {
  const assigned = user.role === 'faculty' ? getAssignedStudentIds(state, user.id) : null;
  const scopedApps =
    user.role === 'student'
      ? state.applications.filter((a) => a.studentId === user.id)
      : assigned
        ? state.applications.filter((a) => assigned.has(a.studentId))
        : state.applications;

  const scopedDocs =
    user.role === 'student'
      ? state.documents.filter((d) => d.ownerId === user.id)
      : assigned
        ? state.documents.filter((d) => assigned.has(d.ownerId))
        : state.documents;

  const scopedCerts =
    user.role === 'student'
      ? state.certificates.filter((c) => c.studentId === user.id)
      : assigned
        ? state.certificates.filter((c) => assigned.has(c.studentId))
        : state.certificates;

  const scopedStudents =
    user.role === 'student'
      ? state.users.filter((u) => u.id === user.id)
      : state.users.filter((u) => u.role === 'student' && (!assigned || assigned.has(u.id)));

  const statusCounts = ['pending', 'under_review', 'approved', 'rejected', 'completed'].map((status) => ({
    status,
    label: status.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    count: scopedApps.filter((a) => a.status === status).length,
  }));

  const deptMap = new Map<string, { department: string; students: number; applications: number; completed: number }>();
  for (const stu of scopedStudents) {
    const entry = deptMap.get(stu.department) || {
      department: stu.department,
      students: 0,
      applications: 0,
      completed: 0,
    };
    entry.students += 1;
    const stuApps = scopedApps.filter((a) => a.studentId === stu.id);
    entry.applications += stuApps.length;
    entry.completed += stuApps.filter((a) => a.status === 'completed').length;
    deptMap.set(stu.department, entry);
  }

  const companyMap = new Map<string, number>();
  for (const app of scopedApps) {
    const opp = state.internships.find((i) => i.id === app.internshipId);
    const comp = opp ? state.companies.find((c) => c.id === opp.companyId) : null;
    const name = comp?.name || 'Other';
    companyMap.set(name, (companyMap.get(name) || 0) + 1);
  }

  const months = ['Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan'];
  const monthlyTrends = months.map((month, idx) => ({
    month,
    applications: Math.max(1, Math.round((scopedApps.length || 3) * (0.4 + idx * 0.16) + (idx % 2))),
    approved: Math.max(0, Math.round((scopedApps.filter((a) => a.status === 'approved' || a.status === 'completed').length || 1) * (0.35 + idx * 0.15))),
  }));

  const totalCompleted = scopedApps.filter((a) => a.status === 'completed').length;
  const totalApprovedOrDone = scopedApps.filter((a) => a.status === 'approved' || a.status === 'completed').length;

  return {
    totals: {
      students: state.users.filter((u) => u.role === 'student').length,
      assignedStudents: scopedStudents.length,
      faculty: state.users.filter((u) => u.role === 'faculty').length,
      companies: state.companies.length,
      opportunities: state.internships.filter((i) => i.status === 'published').length,
      allOpportunities: state.internships.length,
      applications: scopedApps.length,
      pendingReviews: scopedApps.filter((a) => a.status === 'pending' || a.status === 'under_review').length,
      pendingDocuments: scopedDocs.filter((d) => d.verificationStatus === 'pending').length,
      pendingCertificates: scopedCerts.filter((c) => c.status === 'pending').length,
      verifiedCertificates: scopedCerts.filter((c) => c.status === 'verified').length,
      completionRate: totalApprovedOrDone > 0 ? Math.round((totalCompleted / totalApprovedOrDone) * 100) : 0,
      approvalRate: scopedApps.length > 0 ? Math.round((totalApprovedOrDone / scopedApps.length) * 100) : 0,
    },
    applicationsByStatus: statusCounts,
    departmentParticipation: Array.from(deptMap.values()),
    companyApplications: Array.from(companyMap.entries())
      .map(([company, applications]) => ({ company, applications }))
      .sort((a, b) => b.applications - a.applications),
    monthlyTrends,
  };
}
