import React, { useCallback, useEffect, useState } from 'react';
import {
  Briefcase,
  Building2,
  ClipboardCheck,
  Download,
  Edit3,
  Plus,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import {
  DepartmentBarChart,
  MonthlyTrendsChart,
  StatusDonutChart,
} from '../../components/charts/AnalyticsCharts';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import {
  Button,
  ConfirmDialog,
  Field,
  inputCls,
  Modal,
  StatCard,
  StatusPill,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiRequest, downloadCsvReport } from '../../lib/api';
import { exportSummaryPdf } from '../../lib/export';
import { formatCurrency, formatDate, formatDateTime } from '../../lib/format';
import type {
  AnalyticsSummary,
  Application,
  AuditLog,
  Company,
  Internship,
  InternshipPolicy,
  User,
} from '../../types';

type AdminTab = 'overview' | 'opportunities' | 'companies' | 'users' | 'policies' | 'audit';

export const AdminDashboard: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [internships, setInternships] = useState<Internship[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [policy, setPolicy] = useState<InternshipPolicy | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  // Modals
  const [oppModalOpen, setOppModalOpen] = useState(false);
  const [editingOpp, setEditingOpp] = useState<Internship | null>(null);
  const [oppForm, setOppForm] = useState({
    companyId: '',
    title: '',
    category: 'Cloud & DevOps',
    description: '',
    requiredSkills: 'AWS Lambda, TypeScript, MySQL',
    eligibilityText: 'Min CGPA 7.0, CSE/IT/Data Science, Year 3 or 4.',
    minCgpa: '7.0',
    allowedDepts: 'Computer Science, Information Tech, Data Science',
    minYear: '3',
    maxBacklogs: '0',
    location: 'Hyderabad, IN',
    workMode: 'hybrid',
    durationWeeks: '16',
    durationLabel: '4 Months',
    stipendMonthly: '30000',
    positions: '5',
    deadline: new Date(Date.now() + 45 * 86400000).toISOString().slice(0, 10),
    contactEmail: 'campus@partner.example.com',
    status: 'published',
  });

  const [compModalOpen, setCompModalOpen] = useState(false);
  const [compForm, setCompForm] = useState({
    name: '',
    industry: 'Software Engineering',
    website: 'https://example.com',
    hqLocation: 'Hyderabad, IN',
    contactName: '',
    contactEmail: '',
    tier: 'tier-1',
    description: '',
  });

  const [assignForm, setAssignForm] = useState({ facultyId: '', studentId: '' });
  const [deleteTarget, setDeleteTarget] = useState<{ kind: 'opp' | 'comp'; id: string; title: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    const [an, ints, comps, usrs, apps, pol, aud] = await Promise.all([
      apiRequest<AnalyticsSummary>('/analytics/summary'),
      apiRequest<{ items: Internship[] }>('/internships?limit=50'),
      apiRequest<{ items: Company[] }>('/companies'),
      apiRequest<{ items: User[] }>('/admin/users'),
      apiRequest<{ items: Application[] }>('/applications'),
      apiRequest<InternshipPolicy>('/admin/policies'),
      apiRequest<{ items: AuditLog[] }>('/admin/audit-logs?limit=40'),
    ]);
    setAnalytics(an);
    setInternships(ints.items);
    setCompanies(comps.items);
    setUsers(usrs.items);
    setApplications(apps.items);
    setPolicy(pol);
    setAuditLogs(aud.items);
    if (!oppForm.companyId && comps.items[0]) {
      setOppForm((p) => ({ ...p, companyId: comps.items[0].id }));
    }
  }, [oppForm.companyId]);

  useEffect(() => {
    loadAll().catch(() => showToast('Failed to load admin console.', 'error'));
  }, [loadAll, showToast]);

  const openNewOpp = () => {
    setEditingOpp(null);
    setOppForm((p) => ({
      ...p,
      companyId: companies[0]?.id || '',
      title: '',
      description: '',
      status: 'draft',
    }));
    setOppModalOpen(true);
  };

  const openEditOpp = (opp: Internship) => {
    setEditingOpp(opp);
    setOppForm({
      companyId: opp.companyId,
      title: opp.title,
      category: opp.category,
      description: opp.description,
      requiredSkills: opp.requiredSkills.join(', '),
      eligibilityText: opp.eligibilityText,
      minCgpa: String(opp.minCgpa),
      allowedDepts: opp.allowedDepts.join(', '),
      minYear: String(opp.minYear),
      maxBacklogs: String(opp.maxBacklogs),
      location: opp.location,
      workMode: opp.workMode,
      durationWeeks: String(opp.durationWeeks),
      durationLabel: opp.durationLabel,
      stipendMonthly: String(opp.stipendMonthly),
      positions: String(opp.positions),
      deadline: opp.deadline,
      contactEmail: opp.contactEmail,
      status: opp.status,
    });
    setOppModalOpen(true);
  };

  const saveOpportunity = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...oppForm,
        requiredSkills: oppForm.requiredSkills.split(',').map((s) => s.trim()).filter(Boolean),
        allowedDepts: oppForm.allowedDepts.split(',').map((s) => s.trim()).filter(Boolean),
        minCgpa: Number(oppForm.minCgpa),
        minYear: Number(oppForm.minYear),
        maxBacklogs: Number(oppForm.maxBacklogs),
        durationWeeks: Number(oppForm.durationWeeks),
        stipendMonthly: Number(oppForm.stipendMonthly),
        positions: Number(oppForm.positions),
      };
      if (editingOpp) {
        await apiRequest(`/internships/${editingOpp.id}`, { method: 'PUT', body: JSON.stringify(payload) });
        showToast('Opportunity updated.', 'success');
      } else {
        await apiRequest('/internships', { method: 'POST', body: JSON.stringify(payload) });
        showToast('Opportunity created.', 'success');
      }
      setOppModalOpen(false);
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const changeOppStatus = async (id: string, status: 'draft' | 'published' | 'closed') => {
    try {
      await apiRequest(`/internships/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
      showToast(`Opportunity marked ${status}.`, 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Status update failed.', 'error');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const path = deleteTarget.kind === 'opp' ? `/internships/${deleteTarget.id}` : `/companies/${deleteTarget.id}`;
      await apiRequest(path, { method: 'DELETE' });
      showToast('Deleted successfully.', 'success');
      setDeleteTarget(null);
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const saveCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/companies', { method: 'POST', body: JSON.stringify(compForm) });
      showToast('Partner company added.', 'success');
      setCompModalOpen(false);
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not add company.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAssignFaculty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignForm.facultyId || !assignForm.studentId) return;
    try {
      await apiRequest('/admin/assignments', { method: 'POST', body: JSON.stringify(assignForm) });
      showToast('Faculty coordinator assigned.', 'success');
      setAssignForm({ facultyId: '', studentId: '' });
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Assignment failed.', 'error');
    }
  };

  const savePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!policy) return;
    setSaving(true);
    try {
      await apiRequest('/admin/policies', { method: 'PUT', body: JSON.stringify(policy) });
      showToast('Internship policy updated.', 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Policy update failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleUserActive = async (target: User) => {
    try {
      await apiRequest(`/admin/users/${target.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !target.isActive }),
      });
      showToast(`${target.fullName} ${target.isActive ? 'deactivated' : 'activated'}.`, 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  const facultyList = users.filter((u) => u.role === 'faculty');
  const studentList = users.filter((u) => u.role === 'student');

  return (
    <DashboardLayout
      title="Administration Console"
      subtitle="System-wide opportunity publishing, coordinator mapping, policies, and audit trails."
      actions={
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => downloadCsvReport('applications').catch(() => showToast('Export failed.', 'error'))}
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (analytics) {
                exportSummaryPdf({
                  title: 'University Internship Executive Report',
                  generatedBy: user?.fullName || 'Administrator',
                  analytics,
                  applications,
                });
              }
            }}
          >
            <Download className="w-3.5 h-3.5" /> PDF
          </Button>
          <Button variant="secondary" size="sm" onClick={openNewOpp}>
            <Plus className="w-4 h-4" /> New Opportunity
          </Button>
        </div>
      }
    >
      {/* KPI row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4 mb-6">
        <StatCard label="Students" value={analytics?.totals.students ?? '—'} icon={<Users className="w-5 h-5" />} accent="navy" />
        <StatCard label="Faculty" value={analytics?.totals.faculty ?? '—'} icon={<ShieldCheck className="w-5 h-5" />} accent="indigo" />
        <StatCard label="Companies" value={analytics?.totals.companies ?? '—'} icon={<Building2 className="w-5 h-5" />} accent="blue" />
        <StatCard label="Opportunities" value={analytics?.totals.allOpportunities ?? '—'} subtext={`${analytics?.totals.opportunities ?? 0} published`} icon={<Briefcase className="w-5 h-5" />} accent="emerald" />
        <StatCard label="Applications" value={analytics?.totals.applications ?? '—'} subtext={`${analytics?.totals.pendingReviews ?? 0} pending`} icon={<ClipboardCheck className="w-5 h-5" />} accent="amber" />
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-slate-200/70 w-fit mb-6">
        {(
          [
            ['overview', 'Analytics'],
            ['opportunities', 'Opportunities'],
            ['companies', 'Companies'],
            ['users', 'Users & Assignments'],
            ['policies', 'Policies'],
            ['audit', 'Audit Logs'],
          ] as [AdminTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              tab === id ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-600 hover:text-navy-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'overview' && analytics && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 enterprise-card p-6">
            <h3 className="text-sm font-bold text-navy-900 mb-1">Monthly Application Trends</h3>
            <p className="text-xs text-slate-500 mb-4">Applications submitted vs approved across the cycle</p>
            <MonthlyTrendsChart data={analytics.monthlyTrends} />
          </div>
          <div className="lg:col-span-4 enterprise-card p-6">
            <h3 className="text-sm font-bold text-navy-900 mb-1">Status Distribution</h3>
            <p className="text-xs text-slate-500 mb-4">Current breakdown of all applications</p>
            <StatusDonutChart data={analytics.applicationsByStatus} />
          </div>
          <div className="lg:col-span-12 enterprise-card p-6">
            <h3 className="text-sm font-bold text-navy-900 mb-1">Department-wise Participation</h3>
            <p className="text-xs text-slate-500 mb-4">Applications submitted vs completed internships per department</p>
            <DepartmentBarChart data={analytics.departmentParticipation} />
          </div>
        </div>
      )}

      {tab === 'opportunities' && (
        <div className="enterprise-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-5">Opportunity</th>
                  <th className="py-3.5 px-4">Company</th>
                  <th className="py-3.5 px-4">Stipend</th>
                  <th className="py-3.5 px-4">Deadline</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {internships.map((opp) => (
                  <tr key={opp.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-5">
                      <p className="font-semibold text-navy-900">{opp.title}</p>
                      <p className="text-xs text-slate-500">{opp.category} · {opp.workMode} · {opp.applicationCount || 0} apps</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-700">{opp.company?.name}</td>
                    <td className="py-3.5 px-4 text-xs font-semibold text-emerald-700">{formatCurrency(opp.stipendMonthly)}</td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">{formatDate(opp.deadline)}</td>
                    <td className="py-3.5 px-4"><StatusPill status={opp.status} /></td>
                    <td className="py-3.5 px-4">
                      <div className="flex justify-end items-center gap-1.5">
                        {opp.status !== 'published' && (
                          <Button size="sm" variant="success" onClick={() => changeOppStatus(opp.id, 'published')}>
                            Publish
                          </Button>
                        )}
                        {opp.status === 'published' && (
                          <Button size="sm" variant="outline" onClick={() => changeOppStatus(opp.id, 'closed')}>
                            Close
                          </Button>
                        )}
                        <button onClick={() => openEditOpp(opp)} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-navy-900 cursor-pointer" title="Edit">
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget({ kind: 'opp', id: opp.id, title: opp.title })}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'companies' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button size="sm" variant="secondary" onClick={() => setCompModalOpen(true)}>
              <Plus className="w-4 h-4" /> Add Partner Company
            </Button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {companies.map((c) => (
              <div key={c.id} className="enterprise-card p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-navy-900">{c.name}</h3>
                    <p className="text-xs text-slate-500">{c.industry} · {c.hqLocation}</p>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-royal-50 text-royal-600 border border-blue-200">
                    {c.tier}
                  </span>
                </div>
                <p className="text-xs text-slate-600 line-clamp-2">{c.description}</p>
                <div className="text-xs text-slate-500 border-t border-slate-100 pt-2.5 flex items-center justify-between">
                  <span>{c.opportunityCount || 0} roles · {c.applicationCount || 0} apps</span>
                  <button
                    onClick={() => setDeleteTarget({ kind: 'comp', id: c.id, title: c.name })}
                    className="text-rose-600 hover:underline font-semibold cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 enterprise-card p-5 h-fit">
            <h3 className="text-sm font-bold text-navy-900 mb-1">Assign Faculty Coordinator</h3>
            <p className="text-xs text-slate-500 mb-4">Maps a student directly to a faculty verifier for RBAC isolation.</p>
            <form onSubmit={handleAssignFaculty} className="space-y-3">
              <Field label="Student">
                <select
                  required
                  value={assignForm.studentId}
                  onChange={(e) => setAssignForm((p) => ({ ...p, studentId: e.target.value }))}
                  className={inputCls}
                >
                  <option value="">Select student...</option>
                  {studentList.map((s) => (
                    <option key={s.id} value={s.id}>{s.fullName} ({s.department})</option>
                  ))}
                </select>
              </Field>
              <Field label="Faculty Coordinator">
                <select
                  required
                  value={assignForm.facultyId}
                  onChange={(e) => setAssignForm((p) => ({ ...p, facultyId: e.target.value }))}
                  className={inputCls}
                >
                  <option value="">Select coordinator...</option>
                  {facultyList.map((f) => (
                    <option key={f.id} value={f.id}>{f.fullName} ({f.department})</option>
                  ))}
                </select>
              </Field>
              <Button type="submit" className="w-full">Save Assignment</Button>
            </form>
          </div>

          <div className="lg:col-span-8 enterprise-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-5">User</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-5">
                        <p className="font-semibold text-navy-900">{u.fullName}</p>
                        <p className="text-xs text-slate-500">{u.email}</p>
                      </td>
                      <td className="py-3 px-4 text-xs uppercase font-bold text-slate-600">{u.role}</td>
                      <td className="py-3 px-4 text-xs text-slate-600">{u.department}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${u.isActive ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-rose-50 text-rose-700 border-rose-200'}`}>
                          {u.isActive ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {u.id !== user?.id && (
                          <Button size="sm" variant="outline" onClick={() => toggleUserActive(u)}>
                            {u.isActive ? 'Deactivate' : 'Activate'}
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'policies' && policy && (
        <form onSubmit={savePolicy} className="enterprise-card p-6 max-w-2xl space-y-5">
          <div>
            <h3 className="text-base font-bold text-navy-900">University Internship Policy</h3>
            <p className="text-xs text-slate-500">Defaults enforced during application validation.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Academic Year">
              <input value={policy.academicYear} onChange={(e) => setPolicy({ ...policy, academicYear: e.target.value })} className={inputCls} />
            </Field>
            <Field label="Default Min CGPA">
              <input type="number" step="0.1" value={policy.minCgpaDefault} onChange={(e) => setPolicy({ ...policy, minCgpaDefault: Number(e.target.value) })} className={inputCls} />
            </Field>
            <Field label="Max Active Backlogs">
              <input type="number" value={policy.maxActiveBacklogs} onChange={(e) => setPolicy({ ...policy, maxActiveBacklogs: Number(e.target.value) })} className={inputCls} />
            </Field>
            <Field label="Min Duration (Weeks)">
              <input type="number" value={policy.minDurationWeeks} onChange={(e) => setPolicy({ ...policy, minDurationWeeks: Number(e.target.value) })} className={inputCls} />
            </Field>
            <Field label="Max Active Applications per Student">
              <input type="number" value={policy.maxApplications} onChange={(e) => setPolicy({ ...policy, maxApplications: Number(e.target.value) })} className={inputCls} />
            </Field>
            <Field label="Mandatory Progress Reports">
              <input type="number" value={policy.mandatoryReports} onChange={(e) => setPolicy({ ...policy, mandatoryReports: Number(e.target.value) })} className={inputCls} />
            </Field>
          </div>
          <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={policy.requireNoc}
              onChange={(e) => setPolicy({ ...policy, requireNoc: e.target.checked })}
              className="w-4 h-4 rounded accent-royal-600"
            />
            Require Department NOC upload for approved internships
          </label>
          <Button type="submit" loading={saving}>Save Policy Changes</Button>
        </form>
      )}

      {tab === 'audit' && (
        <div className="enterprise-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-5">Timestamp</th>
                  <th className="py-3 px-4">Actor</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-5 text-slate-500 whitespace-nowrap">{formatDateTime(log.createdAt)}</td>
                    <td className="py-3 px-4">
                      <span className="font-semibold text-navy-900">{log.actorName}</span>{' '}
                      <span className="text-slate-400">({log.actorRole})</span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600">{log.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Opportunity Modal */}
      <Modal
        open={oppModalOpen}
        onClose={() => setOppModalOpen(false)}
        title={editingOpp ? 'Edit Internship Opportunity' : 'Create Internship Opportunity'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={saveOpportunity} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <Field label="Company">
            <select required value={oppForm.companyId} onChange={(e) => setOppForm({ ...oppForm, companyId: e.target.value })} className={inputCls}>
              {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Internship Title">
            <input required value={oppForm.title} onChange={(e) => setOppForm({ ...oppForm, title: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Category">
            <input required value={oppForm.category} onChange={(e) => setOppForm({ ...oppForm, category: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Work Mode">
            <select value={oppForm.workMode} onChange={(e) => setOppForm({ ...oppForm, workMode: e.target.value })} className={inputCls}>
              <option value="hybrid">Hybrid</option>
              <option value="remote">Remote</option>
              <option value="onsite">Onsite</option>
            </select>
          </Field>
          <Field label="Location">
            <input required value={oppForm.location} onChange={(e) => setOppForm({ ...oppForm, location: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Duration Label">
            <input required value={oppForm.durationLabel} onChange={(e) => setOppForm({ ...oppForm, durationLabel: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Monthly Stipend (INR)">
            <input type="number" value={oppForm.stipendMonthly} onChange={(e) => setOppForm({ ...oppForm, stipendMonthly: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Positions">
            <input type="number" min="1" value={oppForm.positions} onChange={(e) => setOppForm({ ...oppForm, positions: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Min CGPA">
            <input type="number" step="0.1" value={oppForm.minCgpa} onChange={(e) => setOppForm({ ...oppForm, minCgpa: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Deadline">
            <input type="date" required value={oppForm.deadline} onChange={(e) => setOppForm({ ...oppForm, deadline: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Contact Email">
            <input type="email" required value={oppForm.contactEmail} onChange={(e) => setOppForm({ ...oppForm, contactEmail: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Status">
            <select value={oppForm.status} onChange={(e) => setOppForm({ ...oppForm, status: e.target.value })} className={inputCls}>
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="closed">Closed</option>
            </select>
          </Field>
          <div className="sm:col-span-2">
            <Field label="Required Skills (comma-separated)">
              <input required value={oppForm.requiredSkills} onChange={(e) => setOppForm({ ...oppForm, requiredSkills: e.target.value })} className={inputCls} />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label="Allowed Departments (comma-separated)">
              <input required value={oppForm.allowedDepts} onChange={(e) => setOppForm({ ...oppForm, allowedDepts: e.target.value })} className={inputCls} />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label="Eligibility Summary">
              <input required value={oppForm.eligibilityText} onChange={(e) => setOppForm({ ...oppForm, eligibilityText: e.target.value })} className={inputCls} />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label="Description">
              <textarea required rows={3} value={oppForm.description} onChange={(e) => setOppForm({ ...oppForm, description: e.target.value })} className={inputCls} />
            </Field>
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <Button variant="outline" type="button" onClick={() => setOppModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>{editingOpp ? 'Update' : 'Create'} Opportunity</Button>
          </div>
        </form>
      </Modal>

      {/* Company Modal */}
      <Modal open={compModalOpen} onClose={() => setCompModalOpen(false)} title="Add Industry Partner">
        <form onSubmit={saveCompany} className="space-y-3">
          <Field label="Company Name"><input required value={compForm.name} onChange={(e) => setCompForm({ ...compForm, name: e.target.value })} className={inputCls} /></Field>
          <Field label="Industry"><input required value={compForm.industry} onChange={(e) => setCompForm({ ...compForm, industry: e.target.value })} className={inputCls} /></Field>
          <Field label="HQ Location"><input required value={compForm.hqLocation} onChange={(e) => setCompForm({ ...compForm, hqLocation: e.target.value })} className={inputCls} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Contact Name"><input required value={compForm.contactName} onChange={(e) => setCompForm({ ...compForm, contactName: e.target.value })} className={inputCls} /></Field>
            <Field label="Contact Email"><input required type="email" value={compForm.contactEmail} onChange={(e) => setCompForm({ ...compForm, contactEmail: e.target.value })} className={inputCls} /></Field>
          </div>
          <Field label="Tier">
            <select value={compForm.tier} onChange={(e) => setCompForm({ ...compForm, tier: e.target.value })} className={inputCls}>
              <option value="tier-1">Tier 1</option>
              <option value="tier-2">Tier 2</option>
              <option value="startup">Startup</option>
              <option value="research">Research</option>
            </select>
          </Field>
          <Field label="Description"><textarea rows={2} value={compForm.description} onChange={(e) => setCompForm({ ...compForm, description: e.target.value })} className={inputCls} /></Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" type="button" onClick={() => setCompModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Save Company</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Confirm Deletion"
        description={`Are you sure you want to delete "${deleteTarget?.title}"? Records linked to active applications cannot be deleted.`}
        confirmLabel="Delete"
        loading={saving}
      />
    </DashboardLayout>
  );
};
