import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  Download,
  ExternalLink,
  FileCheck2,
  Search,
  Users,
  XCircle,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import {
  Button,
  EmptyState,
  Field,
  inputCls,
  Modal,
  StatCard,
  StatusPill,
} from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { apiRequest, downloadCsvReport, openDocumentDownload } from '../../lib/api';
import { formatBytes, formatDate } from '../../lib/format';
import type { Application, Certificate, DocumentRecord, User } from '../../types';

interface AssignedStudent extends User {
  applicationCount: number;
  approvedCount: number;
  completedCount: number;
  pendingDocs: number;
  latestProgressPct: number;
}

export const FacultyDashboard: React.FC = () => {
  const { showToast } = useToast();
  const [tab, setTab] = useState<'applications' | 'students' | 'verifications'>('applications');
  const [apps, setApps] = useState<Application[]>([]);
  const [students, setStudents] = useState<AssignedStudent[]>([]);
  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [certs, setCerts] = useState<Certificate[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');

  // Review modal state
  const [reviewApp, setReviewApp] = useState<Application | null>(null);
  const [reviewStatus, setReviewStatus] = useState<'under_review' | 'approved' | 'rejected'>('approved');
  const [reviewComment, setReviewComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Doc / cert note modal
  const [verifyTarget, setVerifyTarget] = useState<{
    kind: 'doc' | 'cert';
    id: string;
    label: string;
    status: 'verified' | 'rejected';
  } | null>(null);
  const [verifyNote, setVerifyNote] = useState('');

  const loadAll = useCallback(async () => {
    const [aRes, sRes, dRes, cRes] = await Promise.all([
      apiRequest<{ items: Application[] }>('/applications'),
      apiRequest<{ items: AssignedStudent[] }>('/faculty/students'),
      apiRequest<{ items: DocumentRecord[] }>('/documents'),
      apiRequest<{ items: Certificate[] }>('/certificates'),
    ]);
    setApps(aRes.items);
    setStudents(sRes.items);
    setDocs(dRes.items);
    setCerts(cRes.items);
  }, []);

  useEffect(() => {
    loadAll().catch(() => showToast('Failed to load coordinator data.', 'error'));
  }, [loadAll, showToast]);

  const filteredApps = apps.filter((a) => {
    if (statusFilter !== 'all' && a.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        a.student?.fullName.toLowerCase().includes(q) ||
        a.internship?.title.toLowerCase().includes(q) ||
        a.internship?.company?.name?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewApp) return;
    setSubmitting(true);
    try {
      await apiRequest(`/applications/${reviewApp.id}/review`, {
        method: 'PATCH',
        body: JSON.stringify({ status: reviewStatus, comment: reviewComment }),
      });
      showToast(`Application marked ${reviewStatus.replace('_', ' ')}.`, 'success');
      setReviewApp(null);
      setReviewComment('');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Review failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyTarget) return;
    setSubmitting(true);
    try {
      const path =
        verifyTarget.kind === 'doc'
          ? `/documents/${verifyTarget.id}/verify`
          : `/certificates/${verifyTarget.id}/verify`;
      await apiRequest(path, {
        method: 'PATCH',
        body: JSON.stringify({ status: verifyTarget.status, note: verifyNote }),
      });
      showToast(
        `${verifyTarget.kind === 'doc' ? 'Document' : 'Certificate'} ${verifyTarget.status}.`,
        'success'
      );
      setVerifyTarget(null);
      setVerifyNote('');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Verification failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const pendingReviews = apps.filter((a) => a.status === 'pending' || a.status === 'under_review').length;
  const pendingDocs = docs.filter((d) => d.verificationStatus === 'pending').length;
  const pendingCerts = certs.filter((c) => c.status === 'pending').length;

  return (
    <DashboardLayout
      title="Faculty Coordinator Desk"
      subtitle="Scoped strictly to your assigned students — every decision is audited."
      actions={
        <Button
          variant="outline"
          size="sm"
          onClick={() => downloadCsvReport('students').catch(() => showToast('Export failed.', 'error'))}
        >
          <Download className="w-4 h-4" /> Export Student CSV
        </Button>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <StatCard label="Assigned Students" value={students.length} icon={<Users className="w-5 h-5" />} accent="navy" />
        <StatCard label="Pending Applications" value={pendingReviews} icon={<ClipboardCheck className="w-5 h-5" />} accent="amber" />
        <StatCard label="Docs to Verify" value={pendingDocs} icon={<FileCheck2 className="w-5 h-5" />} accent="blue" />
        <StatCard label="Pending Certificates" value={pendingCerts} icon={<Award className="w-5 h-5" />} accent="emerald" />
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="inline-flex p-1 rounded-xl bg-slate-200/70 gap-1">
          {[
            { id: 'applications', label: `Applications (${apps.length})` },
            { id: 'students', label: `Assigned Students (${students.length})` },
            { id: 'verifications', label: `Docs & Certs (${pendingDocs + pendingCerts} pending)` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                tab === t.id ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'applications' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student or role..."
                className="pl-8 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs outline-none focus:border-royal-600"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs outline-none focus:border-royal-600"
            >
              <option value="all">All statuses</option>
              <option value="pending">Pending</option>
              <option value="under_review">Under Review</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="completed">Completed</option>
            </select>
          </div>
        )}
      </div>

      {tab === 'applications' && (
        filteredApps.length === 0 ? (
          <EmptyState
            icon={<ClipboardCheck className="w-6 h-6" />}
            title="No matching applications"
            description="No student applications match the selected filters."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredApps.map((app) => (
              <div key={app.id} className="enterprise-card p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-navy-900">{app.student?.fullName}</h3>
                    <p className="text-xs text-slate-500">
                      {app.student?.studentProfile?.rollNumber} · {app.student?.department} · CGPA{' '}
                      {app.student?.studentProfile?.cgpa}
                    </p>
                  </div>
                  <StatusPill status={app.status} />
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                  <p className="text-xs font-bold text-navy-900">{app.internship?.title}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {app.internship?.company?.name} · Applied {formatDate(app.appliedAt)} · Match {app.matchScore}%
                  </p>
                  {app.coverLetter && (
                    <p className="text-xs text-slate-600 mt-2 line-clamp-2">{app.coverLetter}</p>
                  )}
                </div>

                {app.documents && app.documents.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Submitted Documents
                    </p>
                    {app.documents.map((d) => (
                      <div key={d.id} className="flex items-center justify-between gap-2 text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white">
                        <span className="truncate font-medium text-slate-700">{d.fileName}</span>
                        <div className="flex items-center gap-2 shrink-0">
                          <StatusPill status={d.verificationStatus} />
                          <button
                            onClick={() => openDocumentDownload(d.id).catch((e) => showToast(e.message, 'error'))}
                            className="text-royal-600 hover:underline font-semibold flex items-center gap-0.5 cursor-pointer"
                          >
                            Open <ExternalLink className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <span className="text-[11px] text-slate-500 truncate max-w-[200px]">
                    {app.reviewerComment ? `Last note: ${app.reviewerComment}` : 'Awaiting coordinator review'}
                  </span>
                  {app.status !== 'completed' && (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="success"
                        onClick={() => {
                          setReviewApp(app);
                          setReviewStatus('approved');
                          setReviewComment('Verified eligibility and supporting documents.');
                        }}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setReviewApp(app);
                          setReviewStatus('under_review');
                          setReviewComment('');
                        }}
                      >
                        Review
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => {
                          setReviewApp(app);
                          setReviewStatus('rejected');
                          setReviewComment('');
                        }}
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'students' && (
        <div className="enterprise-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-5">Student</th>
                  <th className="py-3.5 px-4">Roll / Dept</th>
                  <th className="py-3.5 px-4">CGPA</th>
                  <th className="py-3.5 px-4">Applications</th>
                  <th className="py-3.5 px-4">Progress</th>
                  <th className="py-3.5 px-4">Pending Docs</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {students.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-5">
                      <p className="font-semibold text-navy-900">{s.fullName}</p>
                      <p className="text-xs text-slate-500">{s.email}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">
                      <span className="font-semibold">{s.studentProfile?.rollNumber}</span> · {s.department}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-navy-900">{s.studentProfile?.cgpa}</td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">
                      {s.applicationCount} total · {s.completedCount} completed
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2 min-w-[110px]">
                        <div className="h-1.5 flex-1 rounded-full bg-slate-200 overflow-hidden">
                          <div className="h-full bg-royal-600 rounded-full" style={{ width: `${s.latestProgressPct}%` }} />
                        </div>
                        <span className="text-xs font-semibold text-slate-600">{s.latestProgressPct}%</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`text-xs font-semibold ${s.pendingDocs > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                        {s.pendingDocs > 0 ? `${s.pendingDocs} pending` : 'All clear'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'verifications' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="enterprise-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-navy-900">Student Documents</h3>
            {docs.map((d) => (
              <div key={d.id} className="p-3.5 rounded-xl border border-slate-200 flex flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-navy-900 truncate">{d.fileName}</p>
                    <p className="text-[11px] text-slate-500">
                      {d.ownerName} · {d.docType.toUpperCase()} · {formatBytes(d.sizeBytes)}
                    </p>
                  </div>
                  <StatusPill status={d.verificationStatus} />
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    onClick={() => openDocumentDownload(d.id).catch((e) => showToast(e.message, 'error'))}
                    className="text-xs font-semibold text-royal-600 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    Open secure URL <ExternalLink className="w-3 h-3" />
                  </button>
                  <div className="flex gap-1.5">
                    <Button
                      size="sm"
                      variant="success"
                      onClick={() => setVerifyTarget({ kind: 'doc', id: d.id, label: d.fileName, status: 'verified' })}
                    >
                      Verify
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => setVerifyTarget({ kind: 'doc', id: d.id, label: d.fileName, status: 'rejected' })}
                    >
                      Reject
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="enterprise-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-navy-900">Completion Certificates</h3>
            {certs.length === 0 ? (
              <p className="text-xs text-slate-500">No completion certificates submitted yet.</p>
            ) : (
              certs.map((c) => (
                <div key={c.id} className="p-3.5 rounded-xl border border-slate-200 flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-navy-900">{c.studentName} — {c.issuerName}</p>
                      <p className="text-[11px] text-slate-500">
                        Serial: <span className="font-mono font-semibold">{c.certificateNumber}</span> · Grade: {c.grade || '—'}
                      </p>
                    </div>
                    <StatusPill status={c.status} />
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      onClick={() => openDocumentDownload(c.documentId).catch((e) => showToast(e.message, 'error'))}
                      className="text-xs font-semibold text-royal-600 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      Inspect file <ExternalLink className="w-3 h-3" />
                    </button>
                    {c.status !== 'verified' && (
                      <div className="flex gap-1.5">
                        <Button
                          size="sm"
                          variant="success"
                          onClick={() => setVerifyTarget({ kind: 'cert', id: c.id, label: c.certificateNumber, status: 'verified' })}
                        >
                          Verify &amp; Complete
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => setVerifyTarget({ kind: 'cert', id: c.id, label: c.certificateNumber, status: 'rejected' })}
                        >
                          Reject
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Application review modal */}
      <Modal
        open={Boolean(reviewApp)}
        onClose={() => setReviewApp(null)}
        title={`Review Application — ${reviewApp?.student?.fullName || ''}`}
        subtitle={reviewApp?.internship?.title}
      >
        <form onSubmit={handleReviewSubmit} className="space-y-4">
          <Field label="Decision Status">
            <select
              value={reviewStatus}
              onChange={(e) => setReviewStatus(e.target.value as typeof reviewStatus)}
              className={inputCls}
            >
              <option value="approved">Approved</option>
              <option value="under_review">Under Review</option>
              <option value="rejected">Rejected</option>
            </select>
          </Field>
          <Field label="Faculty Comment / Reason">
            <textarea
              required
              rows={4}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Share clear rationale or next steps for the student..."
              className={inputCls}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="outline" type="button" onClick={() => setReviewApp(null)}>Cancel</Button>
            <Button type="submit" loading={submitting}>Save Decision &amp; Notify Student</Button>
          </div>
        </form>
      </Modal>

      {/* Document / certificate verification modal */}
      <Modal
        open={Boolean(verifyTarget)}
        onClose={() => setVerifyTarget(null)}
        title={`${verifyTarget?.status === 'verified' ? 'Verify' : 'Reject'} ${verifyTarget?.kind === 'doc' ? 'Document' : 'Certificate'}`}
        subtitle={verifyTarget?.label}
      >
        <form onSubmit={handleVerifySubmit} className="space-y-4">
          <Field label="Verification Note">
            <textarea
              rows={3}
              value={verifyNote}
              onChange={(e) => setVerifyNote(e.target.value)}
              placeholder="Optional note stored in audit history and sent to student..."
              className={inputCls}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="outline" type="button" onClick={() => setVerifyTarget(null)}>Cancel</Button>
            <Button
              type="submit"
              variant={verifyTarget?.status === 'verified' ? 'success' : 'danger'}
              loading={submitting}
            >
              Confirm {verifyTarget?.status}
            </Button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
};
