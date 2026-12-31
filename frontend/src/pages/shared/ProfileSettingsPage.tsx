import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Button, Field, inputCls } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiRequest } from '../../lib/api';

export const ProfileSettingsPage: React.FC = () => {
  const { user, refreshUser, systemStatus } = useAuth();
  const { showToast } = useToast();
  const sp = user?.studentProfile;
  const fp = user?.facultyProfile;

  const [form, setForm] = useState({
    fullName: user?.fullName || '',
    phone: user?.phone || '',
    bio: sp?.bio || '',
    skillsText: (sp?.skills || []).join(', '),
    cgpa: sp ? String(sp.cgpa) : '',
    linkedinUrl: sp?.linkedinUrl || '',
    githubUrl: sp?.githubUrl || '',
    portfolioUrl: sp?.portfolioUrl || '',
    designation: fp?.designation || '',
    specialization: fp?.specialization || '',
    officeRoom: fp?.officeRoom || '',
  });
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        fullName: form.fullName.trim(),
        phone: form.phone.trim() || null,
      };
      if (user?.role === 'student') {
        payload.bio = form.bio.trim() || null;
        payload.skills = form.skillsText.split(',').map((s) => s.trim()).filter(Boolean);
        payload.cgpa = Number(form.cgpa);
        payload.linkedinUrl = form.linkedinUrl.trim() || '';
        payload.githubUrl = form.githubUrl.trim() || '';
        payload.portfolioUrl = form.portfolioUrl.trim() || '';
      } else if (user?.role === 'faculty') {
        payload.designation = form.designation.trim();
        payload.specialization = form.specialization.trim() || null;
        payload.officeRoom = form.officeRoom.trim() || null;
      }
      await apiRequest('/auth/profile', { method: 'PUT', body: JSON.stringify(payload) });
      await refreshUser();
      showToast('Profile updated successfully.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout
      title="Profile & Settings"
      subtitle="Manage your academic profile, skills, and inspect active AWS integration modes."
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleSave} className="lg:col-span-8 enterprise-card p-6 space-y-4">
          <div className="flex items-center gap-4 pb-4 border-b border-slate-100">
            <div className="w-14 h-14 rounded-2xl bg-navy-900 text-white font-bold text-lg flex items-center justify-center">
              {user?.avatarInitials}
            </div>
            <div>
              <h2 className="text-lg font-bold text-navy-900">{user?.fullName}</h2>
              <p className="text-xs text-slate-500">{user?.email} · {user?.department} · <span className="uppercase font-semibold">{user?.role}</span></p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Full Name"><input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className={inputCls} /></Field>
            <Field label="Phone Number"><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputCls} /></Field>
          </div>

          {user?.role === 'student' && (
            <>
              <Field label="Bio / Summary"><textarea rows={3} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} className={inputCls} /></Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="CGPA (out of 10)"><input type="number" step="0.01" min="0" max="10" value={form.cgpa} onChange={(e) => setForm({ ...form, cgpa: e.target.value })} className={inputCls} /></Field>
                <Field label="Skills (comma-separated)"><input value={form.skillsText} onChange={(e) => setForm({ ...form, skillsText: e.target.value })} className={inputCls} /></Field>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Field label="LinkedIn URL"><input value={form.linkedinUrl} onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })} className={inputCls} placeholder="https://linkedin.com/in/..." /></Field>
                <Field label="GitHub URL"><input value={form.githubUrl} onChange={(e) => setForm({ ...form, githubUrl: e.target.value })} className={inputCls} placeholder="https://github.com/..." /></Field>
                <Field label="Portfolio URL"><input value={form.portfolioUrl} onChange={(e) => setForm({ ...form, portfolioUrl: e.target.value })} className={inputCls} placeholder="https://..." /></Field>
              </div>
            </>
          )}

          {user?.role === 'faculty' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Field label="Designation"><input value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} className={inputCls} /></Field>
              <Field label="Specialization"><input value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} className={inputCls} /></Field>
              <Field label="Office Room"><input value={form.officeRoom} onChange={(e) => setForm({ ...form, officeRoom: e.target.value })} className={inputCls} /></Field>
            </div>
          )}

          <div className="flex justify-end pt-2">
            <Button type="submit" variant="secondary" loading={saving}>Save Changes</Button>
          </div>
        </form>

        <div className="lg:col-span-4 enterprise-card p-5 space-y-3 h-fit">
          <h3 className="text-sm font-bold text-navy-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-royal-600" /> Connected Cloud Services
          </h3>
          {systemStatus &&
            Object.entries(systemStatus.services).map(([k, s]) => (
              <div key={k} className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-navy-900">{s.name}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                    s.configured
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border-amber-200'
                  }`}
                >
                  {s.configured ? 'Live' : 'Local Demo'}
                </span>
              </div>
            ))}
        </div>
      </div>
    </DashboardLayout>
  );
};
