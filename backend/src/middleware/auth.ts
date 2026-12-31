import { env } from '../config/env.js';
import { forbidden, unauthorized } from '../lib/errors.js';
import { verifyCognitoJwt, verifyLocalJwt } from '../lib/security.js';
import { isCognitoConfigured } from '../services/authService.js';
import type { DatabaseState, User, UserRole } from '../types/models.js';

export async function authenticateRequest(
  authHeader: string | undefined,
  state: DatabaseState
): Promise<User> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw unauthorized('Missing or malformed Authorization header.');
  }
  const token = authHeader.slice(7).trim();
  if (!token) throw unauthorized('Missing bearer token.');

  let user: User | undefined;

  if (isCognitoConfigured()) {
    const claims = await verifyCognitoJwt(token);
    if (claims) {
      const sub = String(claims.sub || '');
      const email = String(claims.email || '').toLowerCase();
      user = state.users.find(
        (u) => (u.cognitoSub && u.cognitoSub === sub) || u.email.toLowerCase() === email
      );
    }
  } else if (env.allowLocalFallback) {
    const payload = verifyLocalJwt(token);
    if (payload) {
      user = state.users.find((u) => u.id === payload.sub);
    }
  }

  if (!user) {
    throw unauthorized('Invalid or expired session token.');
  }
  if (!user.isActive) {
    throw forbidden('Your account has been deactivated.');
  }
  return user;
}

export function requireRole(user: User, allowed: UserRole[]) {
  if (!allowed.includes(user.role)) {
    throw forbidden(`Access restricted to: ${allowed.join(', ')}.`);
  }
}

export function getAssignedStudentIds(state: DatabaseState, facultyId: string): Set<string> {
  return new Set(
    state.facultyAssignments
      .filter((fa) => fa.facultyId === facultyId && fa.isActive)
      .map((fa) => fa.studentId)
  );
}

export function assertCanAccessStudentRecord(
  user: User,
  studentId: string,
  state: DatabaseState
) {
  if (user.role === 'admin') return;
  if (user.role === 'student') {
    if (user.id !== studentId) {
      throw forbidden('Students cannot access another student’s private records.');
    }
    return;
  }
  if (user.role === 'faculty') {
    const assigned = getAssignedStudentIds(state, user.id);
    if (!assigned.has(studentId)) {
      throw forbidden('Faculty coordinators can only access their assigned students.');
    }
    return;
  }
  throw forbidden();
}
