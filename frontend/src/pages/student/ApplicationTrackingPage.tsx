import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  MessageSquare,
  Search,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Button, EmptyState, Skeleton, StatusPill } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiRequest, openDocumentDownload } from '../../lib/api';
import { companyMonogram, formatDate, formatDateTime } from '../../lib/format';
import type { Application } from '../../types';

export const ApplicationTrackingPage: React.FC = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [apps, setApps] = useState<Application[]>([]);
  const [selected, setSelected] = useState<Application | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    if (id) {
      apiRequest<Application>(`/applications/${id}`)
        .then(setSelected)
        .catch((e) => showToast(e.message, 'error'))
        .finally(() => setLoading(false));
    } else {
      apiRequest<{ items: Application[] }>('/applications')
        .then((res) => setApps(res.items))
        .catch((e) => showToast(e.message, 'error'))
        .finally(() => setLoading(false));
    }
  }, [id, showToast]);

  if (id) {
    return (
      <DashboardLayout
        title="Application Tracker"
        subtitle={selected ? `${selected.internship?.title} · ${selected.internship?.company?.name}` : 'Loading...'}
      >
        <div className="space-y-5">
          <Link to="/applications" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-navy-900">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to all applications
          </Link>

          {loading || !selected ? (
            <Skeleton className="h-64 rounded-2xl" />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 space-y-5">
                <div className="enterprise-card p-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-bold text-navy-900">{selected.internship?.title}</h2>
                      <p className="text-sm text-slate-500">
                        {selected.internship?.company?.name} · Applied {formatDate(selected.appliedAt)}
                      </p>
                    </div>
                    <StatusPill status={selected.status} />
                  </div>

                  {selected.coverLetter && (
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/70">
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">Cover Note</p>
                      <p className="text-sm text-slate-700 leading-relaxed">{selected.coverLetter}</p>
                    </div>
                  )}

                  {selected.reviewerComment && (
                    <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200/80">
                      <p className="text-xs font-bold text-royal-600 mb-1">Latest Faculty Decision Note</p>
                      <p className="text-sm text-navy-900">{selected.reviewerComment}</p>
                    </div>
                  )}
                </div>

                {/* Status timeline */}
                <div className="enterprise-card p-6">
                  <h3 className="text-sm font-bold text-navy-900 mb-4">Lifecycle Status History</h3>
                  <div className="space-y-4 border-l-2 border-slate-200 ml-2 pl-5">
                    {(selected.history || []).map((h) => (
                      <div key={h.id} className="relative">
                        <span className="w-3 h-3 rounded-full bg-royal-600 border-2 border-white shadow absolute -left-[27px] top-1" />
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusPill status={h.toStatus} />
                          <span className="text-xs text-slate-400">{formatDateTime(h.createdAt)}</span>
                        </div>
                        <p className="text-xs text-slate-700 mt-1 font-medium">{h.comment}</p>
                        <p className="text-[11px] text-slate-400">Updated by {h.changedByName}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-4 space-y-5">
                <div className="enterprise-card p-5 space-y-3">
                  <h3 className="text-sm font-bold text-navy-900">Submitted Documents</h3>
                  {(selected.documents || []).length === 0 ? (
                    <p className="text-xs text-slate-500">No documents attached yet.</p>
                  ) : (
                    (selected.documents || []).map((d) => (
                      <div key={d.id} className="p-3 rounded-xl border border-slate-200 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-navy-900 truncate">{d.fileName}</span>
                          <StatusPill status={d.verificationStatus} />
                        </div>
                        <button
                          onClick={() => openDocumentDownload(d.id).catch((e) => showToast(e.message, 'error'))}
                          className="text-xs font-semibold text-royal-600 hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          Secure Download <ExternalLink className="w-3 h-3" />
                        </button>
                      </div>
                    ))
                  )}
                </div>

                <div className="enterprise-card p-5 space-y-3">
                  <h3 className="text-sm font-bold text-navy-900 flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-royal-600" /> Faculty Feedback
                  </h3>
                  {(selected.feedback || []).length === 0 ? (
                    <p className="text-xs text-slate-500">No feedback notes recorded yet.</p>
                  ) : (
                    (selected.feedback || []).map((f) => (
                      <div key={f.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 text-xs space-y-1">
                        <p className="text-slate-700 leading-relaxed">{f.message}</p>
                        <p className="text-[11px] text-slate-400">{f.authorName} · {formatDate(f.createdAt)}</p>
                      </div>
                    ))
                  )}
                </div>

                {selected.certificate && (
                  <div className="enterprise-card p-5 bg-emerald-50/60 border-emerald-200 space-y-2">
                    <div className="flex items-center gap-2 text-emerald-700 text-xs font-bold">
                      <CheckCircle2 className="w-4 h-4" /> Completion Certificate
                    </div>
                    <p className="text-xs text-slate-700 font-mono">{selected.certificate.certificateNumber}</p>
                    <StatusPill status={selected.certificate.status} />
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </DashboardLayout>
    );
  }

  const filtered = apps.filter((a) => {
    if (statusFilter !== 'all' && a.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        a.internship?.title.toLowerCase().includes(q) ||
        a.internship?.company?.name?.toLowerCase().includes(q) ||
        a.student?.fullName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <DashboardLayout
      title={user?.role === 'student' ? 'My Applications' : 'Application Records'}
      subtitle="Track every application, timestamped status transition, and verification comment."
    >
      <div className="space-y-5">
        <div className="enterprise-card p-4 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by role, company, or student..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white text-sm outline-none focus:border-royal-600"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700"
          >
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="under_review">Under Review</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="completed">Completed</option>
          </select>
        </div>

        {loading ? (
          <Skeleton className="h-48 rounded-2xl" />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<ClipboardCheck className="w-6 h-6" />}
            title="No applications found"
            description="Submit an application or adjust your status filter to see records."
            action={user?.role === 'student' ? <Link to="/internships"><Button variant="secondary" size="sm">Browse Opportunities</Button></Link> : undefined}
          />
        ) : (
          <div className="space-y-3">
            {filtered.map((a) => (
              <Link
                key={a.id}
                to={`/applications/${a.id}`}
                className="enterprise-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 enterprise-card-hover block"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-navy-900 text-white text-xs font-bold flex items-center justify-center shrink-0">
                    {companyMonogram(a.internship?.company?.name)}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-navy-900 truncate">{a.internship?.title}</h3>
                    <p className="text-xs text-slate-500 truncate">
                      {user?.role !== 'student' && `${a.student?.fullName} · `}
                      {a.internship?.company?.name} · Applied {formatDate(a.appliedAt)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <span className="text-xs font-bold text-royal-600">{a.matchScore}% Fit</span>
                  <StatusPill status={a.status} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};
