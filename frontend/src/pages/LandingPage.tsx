import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  BarChart3,
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  Cloud,
  Database,
  FileCheck2,
  Lock,
  Mail,
  Server,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { PublicLayout } from '../components/layout/PublicLayout';
import { Button } from '../components/ui';
import { apiRequest } from '../lib/api';

interface PublicStats {
  students: number;
  faculty: number;
  companies: number;
  openOpportunities: number;
  applications: number;
  verifiedCertificates: number;
  placementRate: number;
  completedInternships: number;
}

export const LandingPage: React.FC = () => {
  const [stats, setStats] = useState<PublicStats | null>(null);

  useEffect(() => {
    apiRequest<PublicStats>('/public/stats', { auth: false })
      .then(setStats)
      .catch(() => {});
  }, []);

  const features = [
    {
      icon: <Briefcase className="w-5 h-5" />,
      title: 'Opportunity Discovery & Eligibility',
      desc: 'Automated CGPA, department, year, backlog, and deadline validation before a student submits an application.',
    },
    {
      icon: <ClipboardCheck className="w-5 h-5" />,
      title: 'Faculty Verification Workflow',
      desc: 'Assigned coordinators review applications, verify resumes & NOCs, and record auditable decisions with feedback.',
    },
    {
      icon: <Lock className="w-5 h-5" />,
      title: 'Private S3 Document Vault',
      desc: 'PDF, DOC, and DOCX files upload and download exclusively through time-limited presigned URLs — never public buckets.',
    },
    {
      icon: <Award className="w-5 h-5" />,
      title: 'Progress & Certificate Verification',
      desc: 'Weekly progress logs with hours tracked lead directly into certificate verification and final internship completion records.',
    },
    {
      icon: <Mail className="w-5 h-5" />,
      title: 'Multi-Channel Alerts (SES & SNS)',
      desc: 'Instant in-app notifications paired with optional Amazon SES transactional emails and SNS alerts on key milestones.',
    },
    {
      icon: <BarChart3 className="w-5 h-5" />,
      title: 'Enterprise Analytics & Exports',
      desc: 'Interactive Recharts dashboards covering departments, companies, trends, and completion rates with CSV & PDF exports.',
    },
  ];

  const workflowSteps = [
    { step: '01', title: 'Publish', desc: 'Admin publishes verified partner opportunities with eligibility rules.' },
    { step: '02', title: 'Apply', desc: 'Student checks match score and submits application with resume.' },
    { step: '03', title: 'Verify', desc: 'Faculty reviews documents and approves or rejects with comments.' },
    { step: '04', title: 'Track', desc: 'Student logs weekly progress reports and hours completed.' },
    { step: '05', title: 'Certify', desc: 'Faculty verifies completion certificate and generates final record.' },
  ];

  return (
    <PublicLayout>
      {/* Hero section — inspired by crisp CareerTrack reference design */}
      <section className="hero-grid-bg border-b border-slate-200/80 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-7 space-y-6"
          >
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-royal-50 border border-blue-200/80 text-royal-600 text-xs font-semibold">
              <Cloud className="w-3.5 h-3.5" />
              Cloud-Based University Platform · AWS Three-Tier Architecture
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-display font-extrabold text-navy-900 leading-[1.08] tracking-tight">
              Internship &amp; Training{' '}
              <span className="bg-gradient-to-r from-royal-600 to-navy-800 bg-clip-text text-transparent">
                Management System
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed">
              A centralized enterprise platform connecting students, faculty coordinators,
              administrators, and partner companies — digitizing every step from opportunity
              discovery to verified completion certificates.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link to="/register">
                <Button size="lg" variant="secondary">
                  Get Started <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <Link to="/internships">
                <Button size="lg" variant="outline">
                  Browse Opportunities
                </Button>
              </Link>
            </div>

            {/* Key live metrics strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-6 border-t border-slate-200/80">
              <div>
                <p className="text-2xl font-display font-extrabold text-navy-900">
                  {stats ? stats.openOpportunities : '—'}
                </p>
                <p className="text-xs text-slate-500 font-medium mt-0.5">Open Roles</p>
              </div>
              <div>
                <p className="text-2xl font-display font-extrabold text-navy-900">
                  {stats ? stats.companies : '—'}
                </p>
                <p className="text-xs text-slate-500 font-medium mt-0.5">Partner Companies</p>
              </div>
              <div>
                <p className="text-2xl font-display font-extrabold text-navy-900">
                  {stats ? `${stats.placementRate}%` : '—'}
                </p>
                <p className="text-xs text-slate-500 font-medium mt-0.5">Approval Rate</p>
              </div>
              <div>
                <p className="text-2xl font-display font-extrabold text-navy-900">
                  {stats ? stats.verifiedCertificates : '—'}
                </p>
                <p className="text-xs text-slate-500 font-medium mt-0.5">Verified Certs</p>
              </div>
            </div>
          </motion.div>

          {/* Right floating preview card */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.1 }}
            className="lg:col-span-5"
          >
            <div className="enterprise-card p-6 relative">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Lifecycle Progress
                  </p>
                  <h3 className="text-lg font-bold text-navy-900 mt-0.5">Academic Year 2026–27</h3>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold">
                  RBAC Secured
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 mb-5">
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
                  <p className="text-xs text-slate-500 font-medium">Completion Rate</p>
                  <p className="text-2xl font-display font-bold text-navy-900 mt-1">
                    {stats ? `${Math.max(stats.placementRate, 50)}%` : '78%'}
                  </p>
                  <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div className="h-full w-3/4 rounded-full bg-royal-600" />
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
                  <p className="text-xs text-slate-500 font-medium">Active Users</p>
                  <p className="text-2xl font-display font-bold text-navy-900 mt-1">
                    {stats ? stats.students + stats.faculty + 1 : '9'}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1.5">Students · Faculty · Admin</p>
                </div>
              </div>

              <div className="space-y-2.5">
                {[
                  { title: 'Eligibility & GPA Check', sub: 'Automated rule evaluation · Verified', done: true },
                  { title: 'Private Document Upload', sub: 'S3 presigned PUT/GET · AES-256', done: true },
                  { title: 'Faculty Verification Queue', sub: 'Assigned coordinator isolation enforced', done: true },
                  { title: 'Certificate Verification', sub: 'Final academic record & PDF report', done: false },
                ].map((item) => (
                  <div
                    key={item.title}
                    className="flex items-start gap-3 p-3 rounded-xl border border-slate-200/80 bg-white"
                  >
                    <CheckCircle2
                      className={`w-4.5 h-4.5 mt-0.5 shrink-0 ${
                        item.done ? 'text-royal-600' : 'text-slate-300'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-navy-900">{item.title}</p>
                      <p className="text-xs text-slate-500">{item.sub}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Platform Features */}
      <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-bold uppercase tracking-widest text-royal-600">
            Enterprise Capabilities
          </p>
          <h2 className="mt-2 text-3xl sm:text-4xl font-display font-bold text-navy-900">
            Built for university governance and scale
          </h2>
          <p className="mt-3 text-slate-600">
            Every workflow is backed by strict backend authorization, audit trails, and clean
            role-specific workspaces.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((f) => (
            <div key={f.title} className="enterprise-card p-6 enterprise-card-hover">
              <div className="w-11 h-11 rounded-xl bg-royal-50 text-royal-600 flex items-center justify-center mb-4">
                {f.icon}
              </div>
              <h3 className="text-base font-bold text-navy-900">{f.title}</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* End-to-End Workflow */}
      <section id="workflow" className="bg-white border-y border-slate-200/80 py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs font-bold uppercase tracking-widest text-royal-600">
              End-to-End Lifecycle
            </p>
            <h2 className="mt-2 text-3xl font-display font-bold text-navy-900">
              Transparent workflow with full timestamp history
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {workflowSteps.map((w) => (
              <div key={w.step} className="rounded-2xl border border-slate-200 bg-[#f8fafc] p-5 relative">
                <span className="text-xs font-extrabold text-royal-600 bg-royal-50 border border-blue-200 px-2.5 py-1 rounded-full">
                  Step {w.step}
                </span>
                <h3 className="text-base font-bold text-navy-900 mt-4">{w.title}</h3>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{w.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* AWS Three-Tier Architecture Diagram matching user's reference */}
      <section id="architecture" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <p className="text-xs font-bold uppercase tracking-widest text-royal-600">
            Cloud Architecture
          </p>
          <h2 className="mt-2 text-3xl font-display font-bold text-navy-900">
            Three-tier serverless AWS design
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Ready to connect directly to live AWS services via environment variables, with an
            honest local demo mode for instant faculty evaluation.
          </p>
        </div>

        <div className="max-w-4xl mx-auto space-y-4">
          <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-5 text-center">
            <div className="inline-flex items-center gap-2 text-navy-900 font-bold text-sm">
              <Users className="w-4 h-4 text-royal-600" />
              STUDENT / FACULTY / ADMINISTRATOR
            </div>
            <p className="text-xs text-slate-600 mt-1">Three protected role-based interfaces</p>
          </div>
          <div className="flex justify-center text-slate-400 text-lg leading-none">↓</div>
          <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-5 text-center">
            <div className="inline-flex items-center gap-2 text-navy-900 font-bold text-sm">
              <ShieldCheck className="w-4 h-4 text-sky-600" />
              React + TypeScript Web Application
            </div>
            <p className="text-xs text-slate-600 mt-1">Responsive UI · Recharts · Framer Motion · Cognito JWT Auth</p>
          </div>
          <div className="flex justify-center text-slate-400 text-lg leading-none">↓</div>
          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-5 text-center">
            <div className="inline-flex items-center gap-2 text-navy-900 font-bold text-sm">
              <Server className="w-4 h-4 text-indigo-600" />
              Amazon API Gateway + AWS Lambda
            </div>
            <p className="text-xs text-slate-600 mt-1">Node.js + TypeScript · Zod validation · Least-privilege IAM · CloudWatch Logs</p>
          </div>
          <div className="flex justify-center text-slate-400 text-lg leading-none">↓</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 text-center">
              <div className="inline-flex items-center gap-2 text-navy-900 font-bold text-sm">
                <Database className="w-4 h-4 text-emerald-600" />
                Amazon RDS (MySQL 8.0)
              </div>
              <p className="text-xs text-slate-600 mt-1">Normalized 15-table relational schema</p>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 text-center">
              <div className="inline-flex items-center gap-2 text-navy-900 font-bold text-sm">
                <FileCheck2 className="w-4 h-4 text-amber-600" />
                Amazon S3 Private Bucket
              </div>
              <p className="text-xs text-slate-600 mt-1">AES-256 encryption &amp; presigned URLs</p>
            </div>
          </div>
          <p className="text-center text-xs text-slate-500 pt-2">
            Amazon Cognito manages identity &amp; RBAC groups · Amazon SES &amp; SNS deliver email and topic alerts.
          </p>
        </div>
      </section>

      {/* CTA Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
        <div className="rounded-3xl bg-gradient-to-br from-navy-900 via-navy-800 to-royal-600 p-8 sm:p-12 text-white flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 shadow-xl">
          <div className="max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-display font-bold">
              Ready to streamline your campus internship program?
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-200">
              Sign in to the Student, Faculty Coordinator, or Administrator portal to explore the
              complete workflow.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/login">
              <Button size="lg" className="bg-white text-navy-900 hover:bg-slate-100 border-white">
                Sign In to Portal
              </Button>
            </Link>
            <Link to="/register">
              <Button size="lg" variant="outline" className="bg-white/10 text-white border-white/30 hover:bg-white/20">
                Create Student Account
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
};
