import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Mail,
  MapPin,
  Users,
  XCircle,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { PublicLayout } from '../../components/layout/PublicLayout';
import { Button, Skeleton, StatusPill } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';
import { companyMonogram, formatCurrency, formatDate } from '../../lib/format';
import type { Internship } from '../../types';

export const InternshipDetailsPage: React.FC = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const [opp, setOpp] = useState<Internship | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    apiRequest<Internship>(`/internships/${id}`, { auth: Boolean(user) })
      .then(setOpp)
      .catch((e) => setError(e instanceof Error ? e.message : 'Opportunity not found.'))
      .finally(() => setLoading(false));
  }, [id, user]);

  const body = loading ? (
    <div className="space-y-4">
      <Skeleton className="h-32 rounded-2xl" />
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  ) : error || !opp ? (
    <div className="enterprise-card p-10 text-center space-y-3">
      <p className="text-base font-bold text-navy-900">{error || 'Opportunity not found.'}</p>
      <Link to="/internships"><Button variant="outline">Back to Opportunities</Button></Link>
    </div>
  ) : (
    <div className="space-y-6">
      <Link to="/internships" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-navy-900">
        <ArrowLeft className="w-3.5 h-3.5" /> Back to opportunities
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-6">
          <div className="enterprise-card p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="w-14 h-14 rounded-2xl bg-navy-900 text-white font-bold text-lg flex items-center justify-center shrink-0">
                  {companyMonogram(opp.company?.name)}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-royal-600">{opp.company?.name}</span>
                    <StatusPill status={opp.status} />
                  </div>
                  <h2 className="text-2xl font-display font-bold text-navy-900 mt-1">{opp.title}</h2>
                  <p className="text-xs text-slate-500 mt-1">{opp.category} · {opp.company?.industry}</p>
                </div>
              </div>
              <div className="text-left sm:text-right">
                <p className="text-xl font-display font-extrabold text-emerald-700">{formatCurrency(opp.stipendMonthly)}</p>
                <p className="text-xs text-slate-500">Monthly Stipend</p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-100 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                <div className="flex items-center gap-1.5 text-slate-500 mb-1"><MapPin className="w-3.5 h-3.5" />Location</div>
                <p className="font-semibold text-navy-900">{opp.location}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                <div className="flex items-center gap-1.5 text-slate-500 mb-1"><Clock className="w-3.5 h-3.5" />Duration</div>
                <p className="font-semibold text-navy-900">{opp.durationLabel} ({opp.workMode})</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                <div className="flex items-center gap-1.5 text-slate-500 mb-1"><Users className="w-3.5 h-3.5" />Positions</div>
                <p className="font-semibold text-navy-900">{opp.positions} openings</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                <div className="flex items-center gap-1.5 text-slate-500 mb-1"><Calendar className="w-3.5 h-3.5" />Deadline</div>
                <p className="font-semibold text-navy-900">{formatDate(opp.deadline)}</p>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-navy-900 mb-2">Role Description</h3>
              <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">{opp.description}</p>
            </div>

            <div>
              <h3 className="text-sm font-bold text-navy-900 mb-2">Required Skills</h3>
              <div className="flex flex-wrap gap-2">
                {opp.requiredSkills.map((s) => (
                  <span key={s} className="px-3 py-1 rounded-full bg-royal-50 text-royal-600 border border-blue-200/70 text-xs font-semibold">
                    {s}
                  </span>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Eligibility Criteria</h3>
              <p className="text-sm text-slate-700 font-medium">{opp.eligibilityText}</p>
              <p className="text-xs text-slate-500 flex items-center gap-1.5 pt-2">
                <Mail className="w-3.5 h-3.5" /> Coordinator contact: {opp.contactEmail}
              </p>
            </div>
          </div>
        </div>

        {/* Action & Eligibility Sidebar */}
        <div className="lg:col-span-4 space-y-5">
          <div className="enterprise-card p-6 space-y-4">
            {user?.role === 'student' && opp.eligibility && (
              <>
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-navy-900">Your Eligibility Check</h3>
                  <span className="text-sm font-extrabold text-royal-600">{opp.eligibility.matchScore}% Fit</span>
                </div>
                <div className="space-y-2.5">
                  {opp.eligibility.checks.map((c) => (
                    <div key={c.label} className="flex items-start gap-2.5 text-xs">
                      {c.passed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <p className="font-semibold text-navy-900">{c.label}</p>
                        <p className="text-slate-500">{c.detail}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}

            {!user ? (
              <div className="space-y-3">
                <p className="text-sm text-slate-600">Sign in with your student account to verify eligibility and submit an application.</p>
                <Link to="/login" className="block">
                  <Button size="lg" variant="secondary" className="w-full">Sign In to Apply</Button>
                </Link>
              </div>
            ) : user.role === 'student' ? (
              opp.hasApplied ? (
                <div className="space-y-2">
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 font-semibold">
                    You have already submitted an application for this role.
                  </div>
                  <Link to="/applications" className="block">
                    <Button variant="outline" className="w-full">Track My Application</Button>
                  </Link>
                </div>
              ) : (
                <Link to={`/internships/${opp.id}/apply`} className="block">
                  <Button
                    size="lg"
                    variant="secondary"
                    className="w-full"
                    disabled={opp.eligibility ? !opp.eligibility.eligible : false}
                  >
                    {opp.eligibility && !opp.eligibility.eligible ? 'Not Eligible to Apply' : 'Apply Now'}
                  </Button>
                </Link>
              )
            ) : (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                Viewing as <strong className="capitalize">{user.role}</strong>. Applications are submitted by students.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  if (!user) {
    return (
      <PublicLayout>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">{body}</div>
      </PublicLayout>
    );
  }
  return <DashboardLayout title="Internship Details" subtitle={opp?.company?.name}>{body}</DashboardLayout>;
};
