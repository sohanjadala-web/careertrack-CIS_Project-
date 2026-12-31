export type UserRole = 'student' | 'faculty' | 'admin';
export type WorkMode = 'onsite' | 'remote' | 'hybrid';
export type InternshipStatus = 'draft' | 'published' | 'closed';
export type ApplicationStatus = 'pending' | 'under_review' | 'approved' | 'rejected' | 'completed';
export type VerificationStatus = 'pending' | 'verified' | 'rejected';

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

export interface User {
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
  opportunityCount?: number;
  applicationCount?: number;
}

export interface EligibilityCheck {
  label: string;
  passed: boolean;
  detail: string;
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
  createdAt: string;
  updatedAt: string;
  company?: {
    id: string;
    name: string;
    industry: string;
    hqLocation: string;
    tier: string;
    isVerified: boolean;
    website: string | null;
  } | null;
  applicationCount?: number;
  hasApplied?: boolean;
  eligibility?: {
    eligible: boolean;
    matchScore: number;
    matchedSkills?: string[];
    checks: EligibilityCheck[];
  } | null;
}

export interface DocumentRecord {
  id: string;
  ownerId: string;
  ownerName?: string;
  ownerDept?: string;
  applicationId: string | null;
  docType: 'resume' | 'noc' | 'transcript' | 'offer_letter' | 'progress_report' | 'certificate' | 'other';
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  storageProvider: 's3' | 'local';
  storageKey: string;
  verificationStatus: VerificationStatus;
  verifiedBy: string | null;
  verifiedByName?: string | null;
  verificationNote: string | null;
  verifiedAt: string | null;
  uploadedAt: string;
}

export interface ApplicationHistoryItem {
  id: string;
  applicationId: string;
  fromStatus: string | null;
  toStatus: string;
  changedBy: string;
  changedByName: string;
  comment: string | null;
  createdAt: string;
}

export interface FeedbackItem {
  id: string;
  applicationId: string;
  authorId: string;
  authorName: string;
  recipientId: string;
  category: string;
  message: string;
  rating: number | null;
  createdAt: string;
}

export interface ProgressReport {
  id: string;
  applicationId: string;
  studentId: string;
  studentName?: string;
  internshipTitle?: string;
  companyName?: string;
  weekNumber: number;
  title: string;
  summary: string;
  tasksCompleted: string;
  challenges: string | null;
  completionPct: number;
  hoursLogged: number;
  documentId: string | null;
  status: 'submitted' | 'reviewed' | 'needs_revision';
  facultyFeedback: string | null;
  reviewedBy: string | null;
  reviewedByName?: string | null;
  submittedAt: string;
  reviewedAt: string | null;
}

export interface Certificate {
  id: string;
  applicationId: string;
  studentId: string;
  studentName?: string;
  internshipTitle?: string;
  documentId: string;
  fileName?: string;
  certificateNumber: string;
  issuerName: string;
  issueDate: string;
  completionDate: string;
  grade: string | null;
  status: VerificationStatus;
  verifiedBy: string | null;
  verifiedByName?: string | null;
  verificationNote: string | null;
  verifiedAt: string | null;
  createdAt: string;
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
  internship?: Internship | null;
  student?: User | null;
  reviewer?: { id: string; fullName: string; role: string } | null;
  assignedFaculty?: { id: string; fullName: string; email: string } | null;
  documents?: DocumentRecord[];
  history?: ApplicationHistoryItem[];
  feedback?: FeedbackItem[];
  progressReports?: ProgressReport[];
  certificate?: Certificate | null;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: string;
  channel: string;
  deliveryStatus: string;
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

export interface AnalyticsSummary {
  totals: {
    students: number;
    assignedStudents: number;
    faculty: number;
    companies: number;
    opportunities: number;
    allOpportunities: number;
    applications: number;
    pendingReviews: number;
    pendingDocuments: number;
    pendingCertificates: number;
    verifiedCertificates: number;
    completionRate: number;
    approvalRate: number;
  };
  applicationsByStatus: { status: string; label: string; count: number }[];
  departmentParticipation: { department: string; students: number; applications: number; completed: number }[];
  companyApplications: { company: string; applications: number }[];
  monthlyTrends: { month: string; applications: number; approved: number }[];
}

export interface ServiceStatusPayload {
  environment: string;
  region: string;
  allowLocalFallback: boolean;
  services: Record<string, { name: string; configured: boolean; mode: 'live' | 'local-demo'; detail: string }>;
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
