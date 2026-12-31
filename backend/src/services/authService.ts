import crypto from 'node:crypto';
import {
  CognitoIdentityProviderClient,
  ConfirmForgotPasswordCommand,
  ForgotPasswordCommand,
  InitiateAuthCommand,
  SignUpCommand,
} from '@aws-sdk/client-cognito-identity-provider';
import { env } from '../config/env.js';
import { badRequest, conflict, forbidden, unauthorized } from '../lib/errors.js';
import { hashPassword, makeInitials, signJwt, verifyPassword } from '../lib/security.js';
import { recordAudit } from './auditService.js';
import { saveState, toSafeUser } from './repository.js';
import type { DatabaseState, UserRole } from '../types/models.js';

export const isCognitoConfigured = () => Boolean(env.cognito.userPoolId && env.cognito.clientId);

let cognitoClient: CognitoIdentityProviderClient | null = null;
function getCognitoClient() {
  if (!cognitoClient) {
    cognitoClient = new CognitoIdentityProviderClient({ region: env.awsRegion });
  }
  return cognitoClient;
}

export async function registerStudent(
  state: DatabaseState,
  input: {
    fullName: string;
    email: string;
    password: string;
    department: string;
    phone?: string | null;
    rollNumber: string;
    yearOfStudy: number;
    cgpa: number;
    skills: string[];
  },
  ip?: string | null
) {
  if (state.users.some((u) => u.email.toLowerCase() === input.email.toLowerCase())) {
    throw conflict('An account with this email already exists.');
  }
  if (
    state.studentProfiles.some(
      (p) => p.rollNumber.toUpperCase() === input.rollNumber.toUpperCase()
    )
  ) {
    throw conflict('A student profile with this roll number is already registered.');
  }

  let cognitoSub: string | null = null;
  if (isCognitoConfigured()) {
    const res = await getCognitoClient().send(
      new SignUpCommand({
        ClientId: env.cognito.clientId,
        Username: input.email,
        Password: input.password,
        UserAttributes: [
          { Name: 'email', Value: input.email },
          { Name: 'name', Value: input.fullName },
        ],
      })
    );
    cognitoSub = res.UserSub || null;
  } else if (!env.allowLocalFallback) {
    throw badRequest('Amazon Cognito is not configured and local fallback is disabled.');
  }

  const now = new Date().toISOString();
  const userId = `usr-stu-${crypto.randomUUID().slice(0, 8)}`;
  state.users.push({
    id: userId,
    cognitoSub,
    email: input.email.toLowerCase(),
    passwordHash: isCognitoConfigured() ? null : hashPassword(input.password),
    fullName: input.fullName,
    role: 'student',
    department: input.department,
    phone: input.phone || null,
    avatarInitials: makeInitials(input.fullName),
    isActive: true,
    createdAt: now,
    updatedAt: now,
  });

  state.studentProfiles.push({
    userId,
    rollNumber: input.rollNumber.toUpperCase(),
    yearOfStudy: input.yearOfStudy,
    semester: Math.min(8, input.yearOfStudy * 2 - 1),
    cgpa: input.cgpa,
    activeBacklogs: 0,
    skills: input.skills,
    bio: null,
    linkedinUrl: null,
    githubUrl: null,
    portfolioUrl: null,
    graduationYear: new Date().getFullYear() + Math.max(0, 4 - input.yearOfStudy) + 1,
    updatedAt: now,
  });

  // Auto-assign to a coordinator in the same department if available (otherwise first active faculty).
  const facultyMatch =
    state.users.find((u) => u.role === 'faculty' && u.isActive && u.department === input.department) ||
    state.users.find((u) => u.role === 'faculty' && u.isActive);
  if (facultyMatch) {
    state.facultyAssignments.push({
      id: `fa-${crypto.randomUUID().slice(0, 8)}`,
      facultyId: facultyMatch.id,
      studentId: userId,
      assignedBy: 'usr-admin-1',
      assignedAt: now,
      isActive: true,
    });
  }

  state.notificationPreferences.push({
    userId,
    emailEnabled: true,
    snsAlertsEnabled: false,
    applicationAlerts: true,
    deadlineReminders: true,
    feedbackAlerts: true,
    updatedAt: now,
  });

  recordAudit(state, {
    actorId: userId,
    actorName: input.fullName,
    actorRole: 'student',
    action: 'USER_REGISTERED',
    entityType: 'user',
    entityId: userId,
    summary: `Student registered (${input.rollNumber.toUpperCase()}, ${input.department}).`,
    ipAddress: ip,
  });

  saveState(state);

  const token = signJwt({
    sub: userId,
    email: input.email.toLowerCase(),
    role: 'student',
    fullName: input.fullName,
    provider: isCognitoConfigured() ? 'cognito' : 'local',
  });

  return {
    token,
    user: toSafeUser(state, userId),
    authProvider: isCognitoConfigured() ? 'cognito' : 'local-demo',
  };
}

export async function loginUser(
  state: DatabaseState,
  input: { email: string; password: string; role?: UserRole },
  ip?: string | null
) {
  const email = input.email.toLowerCase();

  if (isCognitoConfigured()) {
    try {
      const authRes = await getCognitoClient().send(
        new InitiateAuthCommand({
          ClientId: env.cognito.clientId,
          AuthFlow: 'USER_PASSWORD_AUTH',
          AuthParameters: { USERNAME: email, PASSWORD: input.password },
        })
      );
      const idToken = authRes.AuthenticationResult?.IdToken;
      if (!idToken) throw unauthorized('Cognito authentication did not return a token.');
      const user = state.users.find((u) => u.email.toLowerCase() === email);
      if (!user) throw unauthorized('Account is not provisioned in the university directory.');
      if (!user.isActive) throw forbidden('This account has been deactivated. Contact an administrator.');
      if (input.role && user.role !== input.role) {
        throw forbidden(`This account is registered as ${user.role}, not ${input.role}.`);
      }
      return {
        token: idToken,
        user: toSafeUser(state, user.id),
        authProvider: 'cognito',
      };
    } catch (err) {
      if (err instanceof Error && (err.name === 'NotAuthorizedException' || err.name === 'UserNotFoundException')) {
        throw unauthorized('Invalid email or password.');
      }
      throw err;
    }
  }

  if (!env.allowLocalFallback) {
    throw badRequest('Amazon Cognito is not configured and local fallback is disabled.');
  }

  const user = state.users.find((u) => u.email.toLowerCase() === email);
  if (!user || !verifyPassword(input.password, user.passwordHash)) {
    throw unauthorized('Invalid email or password.');
  }
  if (!user.isActive) {
    throw forbidden('This account has been deactivated by an administrator.');
  }
  if (input.role && user.role !== input.role) {
    throw forbidden(`Selected role does not match your account (${user.role}).`);
  }

  recordAudit(state, {
    actorId: user.id,
    actorName: user.fullName,
    actorRole: user.role,
    action: 'USER_LOGIN',
    entityType: 'user',
    entityId: user.id,
    summary: `Signed in via local demo auth.`,
    ipAddress: ip,
  });
  saveState(state);

  const token = signJwt({
    sub: user.id,
    email: user.email,
    role: user.role,
    fullName: user.fullName,
    provider: 'local',
  });

  return {
    token,
    user: toSafeUser(state, user.id),
    authProvider: 'local-demo',
  };
}

export async function initiateForgotPassword(state: DatabaseState, emailRaw: string) {
  const email = emailRaw.toLowerCase();
  if (isCognitoConfigured()) {
    await getCognitoClient().send(
      new ForgotPasswordCommand({
        ClientId: env.cognito.clientId,
        Username: email,
      })
    );
    return { message: 'If an account matches this email, Cognito has sent a verification code.' };
  }

  const user = state.users.find((u) => u.email.toLowerCase() === email);
  if (!user) {
    return { message: 'If an account matches this email, a reset code has been generated.' };
  }
  const code = String(crypto.randomInt(100000, 999999));
  state.resetTokens.push({
    email,
    code,
    expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
    used: false,
  });
  saveState(state);

  // In local dev mode only, surface the code so flows can be tested without SES.
  return {
    message: 'Password reset code generated (local dev mode — SES not configured).',
    devResetCode: env.nodeEnv !== 'production' ? code : undefined,
  };
}

export async function completeResetPassword(
  state: DatabaseState,
  input: { email: string; code: string; newPassword: string }
) {
  const email = input.email.toLowerCase();
  if (isCognitoConfigured()) {
    await getCognitoClient().send(
      new ConfirmForgotPasswordCommand({
        ClientId: env.cognito.clientId,
        Username: email,
        ConfirmationCode: input.code,
        Password: input.newPassword,
      })
    );
    return { message: 'Password updated via Amazon Cognito. You can now sign in.' };
  }

  const record = [...state.resetTokens]
    .reverse()
    .find(
      (t) =>
        t.email === email &&
        t.code === input.code &&
        !t.used &&
        new Date(t.expiresAt).getTime() > Date.now()
    );
  if (!record) {
    throw badRequest('Invalid or expired reset verification code.');
  }
  const user = state.users.find((u) => u.email.toLowerCase() === email);
  if (!user) {
    throw badRequest('Account not found.');
  }
  record.used = true;
  user.passwordHash = hashPassword(input.newPassword);
  user.updatedAt = new Date().toISOString();
  recordAudit(state, {
    actorId: user.id,
    actorName: user.fullName,
    actorRole: user.role,
    action: 'PASSWORD_RESET',
    entityType: 'user',
    entityId: user.id,
    summary: 'Completed password reset flow.',
  });
  saveState(state);
  return { message: 'Password has been reset successfully. You may now sign in.' };
}
