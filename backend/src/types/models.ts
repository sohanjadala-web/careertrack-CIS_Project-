export type UserRole = 'student' | 'faculty' | 'admin';
export type WorkMode = 'onsite' | 'remote' | 'hybrid';
export type InternshipStatus = 'draft' | 'published' | 'closed';
export type ApplicationStatus = 'pending' | 'under_review' | 'approved' | 'rejected' | 'completed';
export type DocumentType =
  | 'resume'
  | 'noc'
  | 'transcript'
  | 'offer_letter'
  | 'progress_report'
  | 'certificate'
  | 'other';
export type VerificationStatus = 'pending' | 'verified' | 'rejected';
export type ProgressStatus = 'submitted' | 'reviewed' | 'needs_revision';
export type NotificationType =
  | 'application'
  | 'verification'
  | 'progress'
  | 'certificate'
  | 'system'
  | 'deadline';

export interface User {
  id: string;
  cognitoSub: string | null;
  email: string;
  passwordHash: string | null;
  fullName: string;
  role: UserRole;
  department: string;
  phone: string | null;
  avatarInitials: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StudentProfile {
  userId: string;
  rollNumber: string;
  yearOfStudy: number;
  semester: number;
  cgpa: number;
  activeBacklogs: number;
  skills: string[];
  bio: string | null;
  linkedinUrl: string | null;
  githubUrl: string | null;
  portfolioUrl: string | null;
  graduationYear: number;
  updatedAt: string;
}

export interface FacultyProfile {
  userId: string;
  employeeId: string;
  designation: string;
  specialization: string | null;
  officeRoom: string | null;
  maxStudents: number;
  updatedAt: string;
}

export interface SafeUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  department: string;
  phone: string | null;
  avatarInitials: string;
  isActive: boolean;
  createdAt: string;
  studentProfile?: StudentProfile | null;
  facultyProfile?: FacultyProfile | null;
}

export interface Company {
  id: string;
  name: string;
  industry: string;
  website: string | null;
  hqLocation: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string | null;
  description: string | null;
  tier: 'tier-1' | 'tier-2' | 'startup' | 'research';
  isVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Internship {
  id: string;
  companyId: string;
  title: string;
  category: string;
  description: string;
  requiredSkills: string[];
  eligibilityText: string;
  minCgpa: number;
  allowedDepts: string[];
  minYear: number;
  maxBacklogs: number;
  location: string;
  workMode: WorkMode;
  durationWeeks: number;
  durationLabel: string;
  stipendMonthly: number;
  positions: number;
  deadline: string;
  contactEmail: string;
  status: InternshipStatus;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface FacultyAssignment {
  id: string;
  facultyId: string;
  studentId: string;
  assignedBy: string;
  assignedAt: string;
  isActive: boolean;
}

export interface Application {
  id: string;
  internshipId: string;
  studentId: string;
  status: ApplicationStatus;
  coverLetter: string | null;
  expectedStart: string | null;
  portfolioLink: string | null;
  resumeDocId: string | null;
  reviewedBy: string | null;
  reviewerComment: string | null;
  matchScore: number;
  appliedAt: string;
  reviewedAt: string | null;
  updatedAt: string;
}

export interface ApplicationStatusHistory {
  id: string;
  applicationId: string;
  fromStatus: string | null;
  toStatus: string;
  changedBy: string;
  comment: string | null;
  createdAt: string;
}

export interface DocumentRecord {
  id: string;
  ownerId: string;
  applicationId: string | null;
  docType: DocumentType;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  storageProvider: 's3' | 'local';
  storageKey: string;
  verificationStatus: VerificationStatus;
  verifiedBy: string | null;
  verificationNote: string | null;
  verifiedAt: string | null;
  uploadedAt: string;
}

export interface ProgressReport {
  id: string;
  applicationId: string;
  studentId: string;
  weekNumber: number;
  title: string;
  summary: string;
  tasksCompleted: string;
  challenges: string | null;
  completionPct: number;
  hoursLogged: number;
  documentId: string | null;
  status: ProgressStatus;
  facultyFeedback: string | null;
  reviewedBy: string | null;
  submittedAt: string;
  reviewedAt: string | null;
}

export interface Certificate {
  id: string;
  applicationId: string;
  studentId: string;
  documentId: string;
  certificateNumber: string;
  issuerName: string;
  issueDate: string;
  completionDate: string;
  grade: string | null;
  status: VerificationStatus;
  verifiedBy: string | null;
  verificationNote: string | null;
  verifiedAt: string | null;
  createdAt: string;
}

export interface FeedbackItem {
  id: string;
  applicationId: string;
  authorId: string;
  recipientId: string;
  category: 'application' | 'document' | 'progress' | 'certificate' | 'general';
  message: string;
  rating: number | null;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  channel: 'in_app' | 'email' | 'sns' | 'multi';
  deliveryStatus: 'delivered' | 'queued_local' | 'sent_ses' | 'sent_sns' | 'failed';
  linkPath: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationPreferences {
  userId: string;
  emailEnabled: boolean;
  snsAlertsEnabled: boolean;
  applicationAlerts: boolean;
  deadlineReminders: boolean;
  feedbackAlerts: boolean;
  updatedAt: string;
}

export interface InternshipPolicy {
  id: string;
  minCgpaDefault: number;
  maxActiveBacklogs: number;
  minDurationWeeks: number;
  maxApplications: number;
  requireNoc: boolean;
  mandatoryReports: number;
  academicYear: string;
  updatedBy: string | null;
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  actorId: string | null;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  ipAddress: string | null;
  createdAt: string;
}

export interface ResetTokenRecord {
  email: string;
  code: string;
  expiresAt: string;
  used: boolean;
}

export interface DatabaseState {
  users: User[];
  studentProfiles: StudentProfile[];
  facultyProfiles: FacultyProfile[];
  companies: Company[];
  internships: Internship[];
  facultyAssignments: FacultyAssignment[];
  applications: Application[];
  applicationStatusHistory: ApplicationStatusHistory[];
  documents: DocumentRecord[];
  progressReports: ProgressReport[];
  certificates: Certificate[];
  feedback: FeedbackItem[];
  notifications: NotificationItem[];
  notificationPreferences: NotificationPreferences[];
  internshipPolicies: InternshipPolicy[];
  auditLogs: AuditLog[];
  resetTokens: ResetTokenRecord[];
}
