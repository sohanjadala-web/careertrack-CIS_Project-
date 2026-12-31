import { z } from 'zod';

export const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(180).toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128)
    .regex(/[A-Z]/, 'Password must include an uppercase letter.')
    .regex(/[a-z]/, 'Password must include a lowercase letter.')
    .regex(/[0-9]/, 'Password must include a number.'),
  department: z.string().trim().min(2).max(100),
  phone: z.string().trim().max(30).optional().nullable(),
  rollNumber: z.string().trim().min(3).max(40),
  yearOfStudy: z.coerce.number().int().min(1).max(5),
  cgpa: z.coerce.number().min(0).max(10),
  skills: z.array(z.string().trim().min(1).max(40)).max(20).optional().default([]),
});

export const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
  role: z.enum(['student', 'faculty', 'admin']).optional(),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
});

export const resetPasswordSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  code: z.string().trim().min(4).max(20),
  newPassword: z
    .string()
    .min(8)
    .max(128)
    .regex(/[A-Z]/, 'Must include an uppercase letter.')
    .regex(/[0-9]/, 'Must include a number.'),
});

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(30).optional().nullable(),
  department: z.string().trim().min(2).max(100).optional(),
  bio: z.string().trim().max(800).optional().nullable(),
  skills: z.array(z.string().trim().min(1).max(40)).max(25).optional(),
  cgpa: z.coerce.number().min(0).max(10).optional(),
  yearOfStudy: z.coerce.number().int().min(1).max(5).optional(),
  semester: z.coerce.number().int().min(1).max(10).optional(),
  linkedinUrl: z.string().trim().url().or(z.literal('')).optional().nullable(),
  githubUrl: z.string().trim().url().or(z.literal('')).optional().nullable(),
  portfolioUrl: z.string().trim().url().or(z.literal('')).optional().nullable(),
  designation: z.string().trim().max(100).optional(),
  specialization: z.string().trim().max(150).optional().nullable(),
  officeRoom: z.string().trim().max(60).optional().nullable(),
});

export const companySchema = z.object({
  name: z.string().trim().min(2).max(180),
  industry: z.string().trim().min(2).max(100),
  website: z.string().trim().url().or(z.literal('')).optional().nullable(),
  hqLocation: z.string().trim().min(2).max(150),
  contactName: z.string().trim().min(2).max(120),
  contactEmail: z.string().trim().email().max(180),
  contactPhone: z.string().trim().max(40).optional().nullable(),
  description: z.string().trim().max(1000).optional().nullable(),
  tier: z.enum(['tier-1', 'tier-2', 'startup', 'research']).default('tier-1'),
  isVerified: z.boolean().optional().default(true),
});

export const internshipSchema = z.object({
  companyId: z.string().trim().min(1),
  title: z.string().trim().min(3).max(180),
  category: z.string().trim().min(2).max(80),
  description: z.string().trim().min(15).max(3000),
  requiredSkills: z.array(z.string().trim().min(1).max(50)).min(1).max(20),
  eligibilityText: z.string().trim().min(5).max(500),
  minCgpa: z.coerce.number().min(0).max(10).default(6),
  allowedDepts: z.array(z.string().trim().min(1).max(100)).min(1),
  minYear: z.coerce.number().int().min(1).max(5).default(2),
  maxBacklogs: z.coerce.number().int().min(0).max(10).default(0),
  location: z.string().trim().min(2).max(150),
  workMode: z.enum(['onsite', 'remote', 'hybrid']),
  durationWeeks: z.coerce.number().int().min(2).max(52),
  durationLabel: z.string().trim().min(2).max(60),
  stipendMonthly: z.coerce.number().int().min(0).max(500000),
  positions: z.coerce.number().int().min(1).max(200),
  deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format.'),
  contactEmail: z.string().trim().email().max(180),
  status: z.enum(['draft', 'published', 'closed']).optional().default('draft'),
});

export const internshipStatusSchema = z.object({
  status: z.enum(['draft', 'published', 'closed']),
});

export const createApplicationSchema = z.object({
  internshipId: z.string().trim().min(1),
  coverLetter: z.string().trim().min(20, 'Please include a short cover note (min 20 chars).').max(2500),
  expectedStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  portfolioLink: z.string().trim().url().or(z.literal('')).optional().nullable(),
  resumeDocId: z.string().trim().optional().nullable(),
});

export const reviewApplicationSchema = z.object({
  status: z.enum(['under_review', 'approved', 'rejected']),
  comment: z.string().trim().min(3, 'Please provide a brief review comment.').max(1200),
});

export const uploadUrlRequestSchema = z.object({
  docType: z.enum(['resume', 'noc', 'transcript', 'offer_letter', 'progress_report', 'certificate', 'other']),
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.string().trim().min(3).max(120),
  sizeBytes: z.coerce.number().int().positive(),
  applicationId: z.string().trim().optional().nullable(),
});

export const verifyDocSchema = z.object({
  status: z.enum(['verified', 'rejected']),
  note: z.string().trim().max(600).optional().default(''),
});

export const progressReportSchema = z.object({
  applicationId: z.string().trim().min(1),
  weekNumber: z.coerce.number().int().min(1).max(52),
  title: z.string().trim().min(3).max(180),
  summary: z.string().trim().min(10).max(2500),
  tasksCompleted: z.string().trim().min(5).max(2000),
  challenges: z.string().trim().max(1200).optional().nullable(),
  completionPct: z.coerce.number().int().min(0).max(100),
  hoursLogged: z.coerce.number().int().min(1).max(120),
  documentId: z.string().trim().optional().nullable(),
});

export const reviewProgressSchema = z.object({
  status: z.enum(['reviewed', 'needs_revision']),
  facultyFeedback: z.string().trim().min(3).max(1200),
});

export const certificateSchema = z.object({
  applicationId: z.string().trim().min(1),
  documentId: z.string().trim().min(1),
  certificateNumber: z.string().trim().min(4).max(100),
  issuerName: z.string().trim().min(2).max(180),
  issueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  completionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  grade: z.string().trim().max(16).optional().nullable(),
});

export const verifyCertificateSchema = z.object({
  status: z.enum(['verified', 'rejected']),
  note: z.string().trim().max(800).optional().default(''),
});

export const feedbackSchema = z.object({
  applicationId: z.string().trim().min(1),
  message: z.string().trim().min(3).max(1200),
  category: z.enum(['application', 'document', 'progress', 'certificate', 'general']).default('general'),
  rating: z.coerce.number().int().min(1).max(5).optional().nullable(),
});

export const notificationPrefsSchema = z.object({
  emailEnabled: z.boolean(),
  snsAlertsEnabled: z.boolean(),
  applicationAlerts: z.boolean(),
  deadlineReminders: z.boolean(),
  feedbackAlerts: z.boolean(),
});

export const createUserAdminSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).max(128).optional(),
  role: z.enum(['student', 'faculty', 'admin']),
  department: z.string().trim().min(2).max(100),
  phone: z.string().trim().max(30).optional().nullable(),
  rollNumber: z.string().trim().max(40).optional(),
  employeeId: z.string().trim().max(40).optional(),
  designation: z.string().trim().max(100).optional(),
  cgpa: z.coerce.number().min(0).max(10).optional(),
  yearOfStudy: z.coerce.number().int().min(1).max(5).optional(),
});

export const assignFacultySchema = z.object({
  facultyId: z.string().trim().min(1),
  studentId: z.string().trim().min(1),
});

export const policySchema = z.object({
  minCgpaDefault: z.coerce.number().min(0).max(10),
  maxActiveBacklogs: z.coerce.number().int().min(0).max(10),
  minDurationWeeks: z.coerce.number().int().min(2).max(52),
  maxApplications: z.coerce.number().int().min(1).max(30),
  requireNoc: z.boolean(),
  mandatoryReports: z.coerce.number().int().min(1).max(24),
  academicYear: z.string().trim().min(4).max(20),
});
