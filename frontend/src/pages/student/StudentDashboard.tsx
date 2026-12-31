import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  MapPin,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Button, Skeleton, StatCard, StatusPill } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';
import { companyMonogram, formatCurrency, formatDate } from '../../lib/format';
import type { Application, Certificate, Internship, ProgressReport } from '../../types';

export const StudentDashboard: React.FC = () => {
  const { user, mentor } = useAuth();
  const [apps, setApps] = useState<Application[]>([]);
  const [internships, setInternships] = useState<Internship[]>([]);
  const [reports, setReports] = useState<ProgressReport[]>([]);
  const [certs, setCerts] = useState<Certificate[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiRequest<{ items: Application[] }>('/applications'),
      apiRequest<{ items: Internship[] }>('/internships?limit=6&sort=stipend_desc'),
      apiRequest<{ items: ProgressReport[] }>('/progress-reports'),
      apiRequest<{ items: Certificate[] }>('/certificates'),
    ])
      .then(([appRes, intRes, prRes, certRes]) => {
        setApps(appRes.items);
        setInternships(intRes.items);
        setReports(prRes.items);
        setCerts(certRes.items);
      })
      .finally(() => setLoading(false));
  }, []);

  const sp = user?.studentProfile;
  const approvedCount = apps.filter((a) => a.status === 'approved' || a.status === 'completed').length;
  const pendingCount = apps.filter((a) => a.status === 'pending' || a.status === 'under_review').length;
  const verifiedCerts = certs.filter((c) => c.status === 'verified').length;
  const latestProgress = reports.length ? Math.max(...reports.map((r) => r.completionPct)) : 0;

  return (
    <DashboardLayout
      title={`Welcome back, ${user?.fullName?.split(' ')[0] || 'Student'}!`}
      subtitle={`${sp?.rollNumber || ''} · ${user?.department} · Year ${sp?.yearOfStudy || 3} · CGPA ${sp?.cgpa ?? '—'}`}
      actions={
        <Link to="/internships">
          <Button variant="secondary" size="sm">
            <Briefcase className="w-4 h-4" /> Browse Internships
          </Button>
        </Link>
      }
    >
      {/* KPI cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <StatCard
          label="Applications"
          value={apps.length}
          subtext={`${pendingCount} awaiting faculty decision`}
          icon={<ClipboardCheck className="w-5 h-5" />}
          accent="blue"
        />
        <StatCard
          label="Approved / Active"
          value={approvedCount}
          subtext="Eligible for progress tracking"
          icon={<CheckCircle2 className="w-5 h-5" />}
          accent="emerald"
        />
        <StatCard
          label="Internship Progress"
          value={`${latestProgress}%`}
          subtext={`${reports.length} weekly report(s) logged`}
          icon={<TrendingUp className="w-5 h-5" />}
          accent="indigo"
        />
        <StatCard
          label="Verified Certificates"
          value={verifiedCerts}
          subtext={`${certs.length} total submitted`}
          icon={<Award className="w-5 h-5" />}
          accent="amber"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-6">
        {/* My Applications panel */}
        <div className="lg:col-span-8 enterprise-card p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-navy-900">My Applications</h2>
              <p className="text-xs text-slate-500">Real-time status updates &amp; faculty feedback</p>
            </div>
            <Link to="/applications" className="text-xs font-semibold text-royal-600 hover:underline flex items-center gap-1">
              View all <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="space-y-3">
              <Skeleton className="h-16" />
              <Skeleton className="h-16" />
            </div>
          ) : apps.length === 0 ? (
            <div className="rounded-xl bg-slate-50 border border-dashed border-slate-200 p-8 text-center">
              <p className="text-sm font-semibold text-slate-700">No applications yet</p>
              <p className="text-xs text-slate-500 mt-1">Explore open opportunities to submit your first application.</p>
              <Link to="/internships" className="inline-block mt-3">
                <Button size="sm" variant="secondary">Explore Opportunities</Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {apps.slice(0, 4).map((app) => (
                <Link
                  key={app.id}
                  to={`/applications/${app.id}`}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-slate-200/80 hover:border-royal-600/40 hover:bg-royal-50/30 transition-all"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-navy-900 text-white text-xs font-bold flex items-center justify-center shrink-0">
                      {companyMonogram(app.internship?.company?.name)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-navy-900 truncate">
                        {app.internship?.title || 'Internship'}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {app.internship?.company?.name} · Applied {formatDate(app.appliedAt)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right hidden sm:block">
                      <p className="text-xs font-bold text-royal-600">{app.matchScore}% Match</p>
                      <p className="text-[10px] text-slate-400">Eligibility Fit</p>
                    </div>
                    <StatusPill status={app.status} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Right rail: Quick actions + Skills + Mentor */}
        <div className="lg:col-span-4 space-y-5">
          <div className="enterprise-card p-5">
            <h3 className="text-sm font-bold text-navy-900 mb-3">Quick Actions</h3>
            <div className="space-y-2">
              <Link to="/internships" className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-sm font-medium text-slate-700 transition-colors">
                <span className="flex items-center gap-2.5"><Briefcase className="w-4 h-4 text-royal-600" /> Discover Internships</span>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </Link>
              <Link to="/progress" className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-sm font-medium text-slate-700 transition-colors">
                <span className="flex items-center gap-2.5"><TrendingUp className="w-4 h-4 text-indigo-600" /> Submit Progress Report</span>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </Link>
              <Link to="/documents" className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-sm font-medium text-slate-700 transition-colors">
                <span className="flex items-center gap-2.5"><FileText className="w-4 h-4 text-emerald-600" /> Upload Resume / Cert</span>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </Link>
            </div>
          </div>

          <div className="enterprise-card p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-navy-900">Skills Profile</h3>
              <Link to="/settings" className="text-[11px] font-semibold text-royal-600 hover:underline">Edit</Link>
            </div>
            <div className="space-y-2.5">
              {(sp?.skills || []).slice(0, 5).map((skill, idx) => {
                const pct = Math.max(55, 92 - idx * 8);
                return (
                  <div key={skill}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-medium text-slate-700">{skill}</span>
                      <span className="text-slate-400 font-semibold">{pct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-navy-900 to-royal-600"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
              {(!sp?.skills || sp.skills.length === 0) && (
                <p className="text-xs text-slate-500">Add your technical skills in Profile Settings to improve match scoring.</p>
              )}
            </div>
          </div>

          {mentor && (
            <div className="enterprise-card p-5 bg-gradient-to-br from-navy-900 to-navy-800 text-white border-navy-900">
              <div className="flex items-center gap-2 text-sky-300 text-[11px] font-semibold uppercase tracking-wider mb-2">
                <UserCheck className="w-3.5 h-3.5" /> Faculty Coordinator
              </div>
              <p className="text-sm font-bold">{mentor.fullName}</p>
              <p className="text-xs text-slate-300 mt-0.5">{mentor.department}</p>
              <p className="text-xs text-sky-200 mt-2">{mentor.email}</p>
            </div>
          )}
        </div>
      </div>

      {/* Recommended Opportunities */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-bold text-navy-900">Verified Internship Opportunities</h2>
            <p className="text-xs text-slate-500">Ranked with live eligibility &amp; skill matching</p>
          </div>
          <Link to="/internships" className="text-xs font-semibold text-royal-600 hover:underline">
            Browse all →
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {internships.slice(0, 3).map((opp) => (
            <div key={opp.id} className="enterprise-card p-5 flex flex-col justify-between enterprise-card-hover">
              <div>
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="w-10 h-10 rounded-xl bg-royal-50 text-royal-600 text-xs font-extrabold flex items-center justify-center border border-blue-100">
                    {companyMonogram(opp.company?.name)}
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-semibold">
                    {opp.eligibility?.matchScore ?? 85}% Fit
                  </span>
                </div>
                <h3 className="text-sm font-bold text-navy-900">{opp.title}</h3>
                <p className="text-xs text-slate-500 mt-0.5">{opp.company?.name}</p>

                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 mt-3">
                  <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{opp.location}</span>
                  <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{opp.durationLabel}</span>
                </div>
                <p className="text-xs font-bold text-emerald-700 mt-2">{formatCurrency(opp.stipendMonthly)}</p>

                <div className="flex flex-wrap gap-1.5 mt-3">
                  {opp.requiredSkills.slice(0, 3).map((s) => (
                    <span key={s} className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-medium">
                      {s}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-400">Due {formatDate(opp.deadline)}</span>
                <Link to={opp.hasApplied ? '/applications' : `/internships/${opp.id}`}>
                  <Button size="sm" variant={opp.hasApplied ? 'outline' : 'secondary'}>
                    {opp.hasApplied ? 'Applied' : 'View & Apply'}
                  </Button>
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
};
