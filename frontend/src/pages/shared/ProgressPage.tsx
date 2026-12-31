import React, { useCallback, useEffect, useState } from 'react';
import { Clock, MessageSquare, Plus, TrendingUp } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import {
  Button,
  EmptyState,
  Field,
  inputCls,
  Modal,
  StatusPill,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiRequest } from '../../lib/api';
import { formatDate } from '../../lib/format';
import type { Application, ProgressReport } from '../../types';

export const ProgressPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [reports, setReports] = useState<ProgressReport[]>([]);
  const [apps, setApps] = useState<Application[]>([]);
  const [newOpen, setNewOpen] = useState(false);
  const [reviewTarget, setReviewTarget] = useState<ProgressReport | null>(null);
  const [feedbackText, setFeedbackText] = useState('');
  const [reviewStatus, setReviewStatus] = useState<'reviewed' | 'needs_revision'>('reviewed');
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    applicationId: '',
    weekNumber: '1',
    title: '',
    summary: '',
    tasksCompleted: '',
    challenges: '',
    completionPct: '50',
    hoursLogged: '40',
  });

  const loadAll = useCallback(async () => {
    const [prRes, appRes] = await Promise.all([
      apiRequest<{ items: ProgressReport[] }>('/progress-reports'),
      apiRequest<{ items: Application[] }>('/applications'),
    ]);
    setReports(prRes.items);
    setApps(appRes.items);
  }, []);

  useEffect(() => {
    loadAll().catch(() => showToast('Failed to load progress reports.', 'error'));
  }, [loadAll, showToast]);

  const approvedApps = apps.filter((a) => a.status === 'approved' || a.status === 'completed');

  const submitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/progress-reports', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          weekNumber: Number(form.weekNumber),
          completionPct: Number(form.completionPct),
          hoursLogged: Number(form.hoursLogged),
        }),
      });
      showToast('Progress report submitted!', 'success');
      setNewOpen(false);
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Submission failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;
    setSaving(true);
    try {
      await apiRequest(`/progress-reports/${reviewTarget.id}/review`, {
        method: 'PATCH',
        body: JSON.stringify({ status: reviewStatus, facultyFeedback: feedbackText }),
      });
      showToast('Feedback saved and student notified.', 'success');
      setReviewTarget(null);
      setFeedbackText('');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Review failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout
      title="Progress Monitoring"
      subtitle="Weekly industrial training logs, completion percentages, and coordinator feedback."
      actions={
        user?.role === 'student' && approvedApps.length > 0 && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setForm((p) => ({
                ...p,
                applicationId: approvedApps[0].id,
                weekNumber: String(reports.length + 1),
              }));
              setNewOpen(true);
            }}
          >
            <Plus className="w-4 h-4" /> Submit Weekly Report
          </Button>
        )
      }
    >
      {reports.length === 0 ? (
        <EmptyState
          icon={<TrendingUp className="w-6 h-6" />}
          title="No progress reports yet"
          description={
            user?.role === 'student'
              ? 'Once your internship application is approved by faculty, log your weekly milestones here.'
              : 'Submitted weekly logs from your assigned students will appear here.'
          }
        />
      ) : (
        <div className="space-y-4">
          {reports.map((r) => (
            <div key={r.id} className="enterprise-card p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-navy-900 text-white">
                      Week {r.weekNumber}
                    </span>
                    <StatusPill status={r.status} />
                  </div>
                  <h3 className="text-base font-bold text-navy-900">{r.title}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {user?.role !== 'student' && <strong className="text-slate-700">{r.studentName} · </strong>}
                    {r.internshipTitle} ({r.companyName}) · Submitted {formatDate(r.submittedAt)}
                  </p>
                </div>

                <div className="flex items-center gap-4 text-xs">
                  <div className="flex items-center gap-1.5 text-slate-600 font-semibold">
                    <Clock className="w-4 h-4 text-royal-600" /> {r.hoursLogged} hrs
                  </div>
                  <div className="w-28">
                    <div className="flex justify-between text-[11px] font-bold mb-1">
                      <span className="text-slate-500">Progress</span>
                      <span className="text-navy-900">{r.completionPct}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full rounded-full bg-royal-600" style={{ width: `${r.completionPct}%` }} />
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
                  <p className="font-bold uppercase tracking-wider text-slate-400 text-[10px] mb-1">Summary</p>
                  <p className="text-slate-700 leading-relaxed">{r.summary}</p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
                  <p className="font-bold uppercase tracking-wider text-slate-400 text-[10px] mb-1">Tasks Completed</p>
                  <p className="text-slate-700 leading-relaxed">{r.tasksCompleted}</p>
                </div>
              </div>

              {r.facultyFeedback && (
                <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200/80 flex items-start gap-2.5 text-xs">
                  <MessageSquare className="w-4 h-4 text-royal-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-royal-600">{r.reviewedByName || 'Faculty'} Feedback</p>
                    <p className="text-navy-900 mt-0.5">{r.facultyFeedback}</p>
                  </div>
                </div>
              )}

              {(user?.role === 'faculty' || user?.role === 'admin') && (
                <div className="flex justify-end pt-2 border-t border-slate-100">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setReviewTarget(r);
                      setFeedbackText(r.facultyFeedback || '');
                      setReviewStatus('reviewed');
                    }}
                  >
                    <MessageSquare className="w-3.5 h-3.5" /> {r.facultyFeedback ? 'Update Feedback' : 'Review & Give Feedback'}
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal open={newOpen} onClose={() => setNewOpen(false)} title="Submit Weekly Progress Report">
        <form onSubmit={submitReport} className="space-y-3.5">
          <Field label="Approved Internship">
            <select required value={form.applicationId} onChange={(e) => setForm({ ...form, applicationId: e.target.value })} className={inputCls}>
              {approvedApps.map((a) => (
                <option key={a.id} value={a.id}>{a.internship?.title} ({a.internship?.company?.name})</option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Week #"><input type="number" min="1" required value={form.weekNumber} onChange={(e) => setForm({ ...form, weekNumber: e.target.value })} className={inputCls} /></Field>
            <Field label="Completion %"><input type="number" min="0" max="100" required value={form.completionPct} onChange={(e) => setForm({ ...form, completionPct: e.target.value })} className={inputCls} /></Field>
            <Field label="Hours Logged"><input type="number" min="1" max="120" required value={form.hoursLogged} onChange={(e) => setForm({ ...form, hoursLogged: e.target.value })} className={inputCls} /></Field>
          </div>
          <Field label="Report Title"><input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Lambda API & RDS Integration" className={inputCls} /></Field>
          <Field label="Summary"><textarea required rows={3} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} className={inputCls} /></Field>
          <Field label="Key Tasks Completed"><textarea required rows={2} value={form.tasksCompleted} onChange={(e) => setForm({ ...form, tasksCompleted: e.target.value })} className={inputCls} /></Field>
          <Field label="Challenges / Blockers (optional)"><textarea rows={2} value={form.challenges} onChange={(e) => setForm({ ...form, challenges: e.target.value })} className={inputCls} /></Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" type="button" onClick={() => setNewOpen(false)}>Cancel</Button>
            <Button type="submit" variant="secondary" loading={saving}>Submit Report</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(reviewTarget)} onClose={() => setReviewTarget(null)} title={`Review Week ${reviewTarget?.weekNumber} Report`}>
        <form onSubmit={submitReview} className="space-y-4">
          <Field label="Status">
            <select value={reviewStatus} onChange={(e) => setReviewStatus(e.target.value as typeof reviewStatus)} className={inputCls}>
              <option value="reviewed">Reviewed &amp; Satisfactory</option>
              <option value="needs_revision">Needs Revision</option>
            </select>
          </Field>
          <Field label="Faculty Feedback">
            <textarea required rows={4} value={feedbackText} onChange={(e) => setFeedbackText(e.target.value)} className={inputCls} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="outline" type="button" onClick={() => setReviewTarget(null)}>Cancel</Button>
            <Button type="submit" loading={saving}>Save Feedback</Button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
};
