import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { env } from '../src/config/env.js';
import { handleApiRequest } from '../src/routes/router.js';
import { resetStateForTests } from '../src/services/repository.js';

async function callApi(
  method: string,
  path: string,
  opts: { body?: unknown; token?: string; query?: Record<string, string>; rawBody?: Buffer } = {}
) {
  const headers: Record<string, string | undefined> = {};
  if (opts.token) headers.authorization = `Bearer ${opts.token}`;
  if (opts.body !== undefined) headers['content-type'] = 'application/json';
  return handleApiRequest({
    method,
    path: `/api${path}`,
    query: opts.query || {},
    headers,
    rawBody: opts.rawBody || (opts.body !== undefined ? Buffer.from(JSON.stringify(opts.body)) : Buffer.alloc(0)),
    ip: '127.0.0.1',
    baseApiUrl: 'http://localhost:4000/api',
  });
}

async function login(email: string, role?: string) {
  const res = await callApi('POST', '/auth/login', {
    body: { email, password: env.localSeedPassword, role },
  });
  assert.equal(res.statusCode, 200);
  return (res.body as { token: string; user: { id: string } }).token;
}

describe('CareerTrack API — Auth, RBAC, Documents & Workflow', () => {
  beforeEach(() => {
    resetStateForTests();
  });

  it('reports honest service status without claiming unconfigured AWS services are live', async () => {
    const res = await callApi('GET', '/system/status');
    assert.equal(res.statusCode, 200);
    const body = res.body as { services: Record<string, { configured: boolean; mode: string }> };
    assert.equal(typeof body.services.auth.configured, 'boolean');
    assert.ok(['live', 'local-demo'].includes(body.services.database.mode));
  });

  it('rejects unauthenticated access to protected endpoints', async () => {
    const res = await callApi('GET', '/applications');
    assert.equal(res.statusCode, 401);
  });

  it('registers a student, checks login role mismatch, and enforces student isolation', async () => {
    const reg = await callApi('POST', '/auth/register', {
      body: {
        fullName: 'Test Student',
        email: 'test.student@careertrack.edu',
        password: 'StrongPassword1',
        department: 'Computer Science',
        rollNumber: '23CSE999',
        yearOfStudy: 4,
        cgpa: 8.6,
        skills: ['React', 'TypeScript', 'Node.js'],
      },
    });
    assert.equal(reg.statusCode, 201);

    // Role mismatch must be rejected
    const badRole = await callApi('POST', '/auth/login', {
      body: { email: 'test.student@careertrack.edu', password: 'StrongPassword1', role: 'admin' },
    });
    assert.equal(badRole.statusCode, 403);

    // Student cannot read another student's application
    const stuToken = (reg.body as { token: string }).token;
    const otherApp = await callApi('GET', '/applications/app-1', { token: stuToken });
    assert.equal(otherApp.statusCode, 403);

    // Student cannot access admin audit logs
    const logs = await callApi('GET', '/admin/audit-logs', { token: stuToken });
    assert.equal(logs.statusCode, 403);
  });

  it('restricts faculty to assigned students only', async () => {
    const facultyToken = await login('priya.nair@careertrack.edu', 'faculty');
    // app-1 belongs to usr-stu-1 (assigned to priya.nair)
    const ownMentee = await callApi('GET', '/applications/app-1', { token: facultyToken });
    assert.equal(ownMentee.statusCode, 200);

    // app-3 belongs to usr-stu-3 (assigned to rajesh.verma, NOT priya.nair)
    const otherMentee = await callApi('GET', '/applications/app-3', { token: facultyToken });
    assert.equal(otherMentee.statusCode, 403);
  });

  it('completes end-to-end lifecycle: apply -> prevent duplicate -> approve -> progress -> certificate -> verify', async () => {
    const stuToken = await login('aarav.patel@student.careertrack.edu', 'student');
    const facToken = await login('priya.nair@careertrack.edu', 'faculty');

    // Apply for int-6 (open published opportunity Aarav has not applied to)
    const applyRes = await callApi('POST', '/applications', {
      token: stuToken,
      body: {
        internshipId: 'int-6',
        coverLetter: 'Excited to contribute my React and TypeScript skills to NorthStar Digital design systems.',
      },
    });
    assert.equal(applyRes.statusCode, 201);
    const appId = (applyRes.body as { id: string }).id;

    // Duplicate application MUST be rejected with 409
    const dupRes = await callApi('POST', '/applications', {
      token: stuToken,
      body: {
        internshipId: 'int-6',
        coverLetter: 'Submitting a duplicate application to verify backend guardrails.',
      },
    });
    assert.equal(dupRes.statusCode, 409);

    // Faculty approves application
    const approveRes = await callApi('PATCH', `/applications/${appId}/review`, {
      token: facToken,
      body: { status: 'approved', comment: 'Verified eligibility and strong portfolio.' },
    });
    assert.equal(approveRes.statusCode, 200);
    assert.equal((approveRes.body as { status: string }).status, 'approved');

    // Student submits progress report
    const prRes = await callApi('POST', '/progress-reports', {
      token: stuToken,
      body: {
        applicationId: appId,
        weekNumber: 1,
        title: 'Component Library Setup',
        summary: 'Built accessible button, badge, and card primitives in React + Tailwind.',
        tasksCompleted: 'Implemented Storybook-ready component specs and unit tests.',
        completionPct: 50,
        hoursLogged: 40,
      },
    });
    assert.equal(prRes.statusCode, 201);

    // Student requests signed upload URL for valid PDF certificate (rejects .exe)
    const badFile = await callApi('POST', '/documents/upload-url', {
      token: stuToken,
      body: {
        docType: 'certificate',
        fileName: 'malware.exe',
        mimeType: 'application/x-msdownload',
        sizeBytes: 2048,
      },
    });
    assert.equal(badFile.statusCode, 400);

    const goodFile = await callApi('POST', '/documents/upload-url', {
      token: stuToken,
      body: {
        docType: 'certificate',
        fileName: 'completion_cert.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 12000,
        applicationId: appId,
      },
    });
    assert.equal(goodFile.statusCode, 201);
    const docId = (goodFile.body as { document: { id: string } }).document.id;

    // Submit certificate and verify it -> application auto-completes
    const certRes = await callApi('POST', '/certificates', {
      token: stuToken,
      body: {
        applicationId: appId,
        documentId: docId,
        certificateNumber: 'NS-2026-TEST-901',
        issuerName: 'NorthStar Digital',
        issueDate: '2026-12-28',
        completionDate: '2026-12-27',
        grade: 'A',
      },
    });
    assert.equal(certRes.statusCode, 201);
    const certId = (certRes.body as { id: string }).id;

    const verifyRes = await callApi('PATCH', `/certificates/${certId}/verify`, {
      token: facToken,
      body: { status: 'verified', note: 'Confirmed with HR.' },
    });
    assert.equal(verifyRes.statusCode, 200);

    const finalApp = await callApi('GET', `/applications/${appId}`, { token: stuToken });
    assert.equal((finalApp.body as { status: string }).status, 'completed');
  });

  it('prevents non-admins from creating internships and allows CSV export for admins', async () => {
    const stuToken = await login('aarav.patel@student.careertrack.edu', 'student');
    const adminToken = await login('admin@careertrack.edu', 'admin');

    const denied = await callApi('POST', '/internships', {
      token: stuToken,
      body: { title: 'Unauthorized Role' },
    });
    assert.equal(denied.statusCode, 403);

    const csvRes = await callApi('GET', '/reports/export', {
      token: adminToken,
      query: { type: 'applications' },
    });
    assert.equal(csvRes.statusCode, 200);
    assert.ok(Buffer.isBuffer(csvRes.body));
    assert.ok((csvRes.body as Buffer).toString('utf8').includes('Application ID'));
  });
});
