import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, Mail, Radio } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Button, EmptyState } from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { apiRequest } from '../../lib/api';
import { formatDateTime } from '../../lib/format';
import type { NotificationItem, NotificationPreferences } from '../../types';

export const NotificationsPage: React.FC = () => {
  const { showToast } = useToast();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [prefs, setPrefs] = useState<NotificationPreferences | null>(null);
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    const res = await apiRequest<{
      items: NotificationItem[];
      preferences: NotificationPreferences;
    }>('/notifications');
    setItems(res.items);
    setPrefs(res.preferences);
  }, []);

  useEffect(() => {
    loadAll().catch(() => showToast('Failed to load notifications.', 'error'));
  }, [loadAll, showToast]);

  const markRead = async (id: string) => {
    await apiRequest(`/notifications/${id}/read`, { method: 'PATCH' });
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
  };

  const markAllRead = async () => {
    await apiRequest('/notifications/read-all', { method: 'POST' });
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    showToast('All notifications marked read.', 'success');
  };

  const savePrefs = async () => {
    if (!prefs) return;
    setSaving(true);
    try {
      await apiRequest('/notifications/preferences', {
        method: 'PUT',
        body: JSON.stringify({
          emailEnabled: prefs.emailEnabled,
          snsAlertsEnabled: prefs.snsAlertsEnabled,
          applicationAlerts: prefs.applicationAlerts,
          deadlineReminders: prefs.deadlineReminders,
          feedbackAlerts: prefs.feedbackAlerts,
        }),
      });
      showToast('Notification preferences saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout
      title="Notifications & Preferences"
      subtitle="In-app history paired with optional Amazon SES email and SNS topic alerts."
      actions={
        items.some((n) => !n.isRead) && (
          <Button variant="outline" size="sm" onClick={markAllRead}>
            <CheckCheck className="w-4 h-4" /> Mark all read
          </Button>
        )
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-3">
          {items.length === 0 ? (
            <EmptyState
              icon={<Bell className="w-6 h-6" />}
              title="You're all caught up"
              description="Updates about applications, document verifications, and certificates will appear here."
            />
          ) : (
            items.map((n) => (
              <div
                key={n.id}
                className={`enterprise-card p-4 flex items-start justify-between gap-4 ${
                  !n.isRead ? 'border-l-4 border-l-royal-600 bg-royal-50/20' : ''
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-navy-900">{n.title}</h3>
                    <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                      {n.deliveryStatus.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{n.message}</p>
                  <p className="text-[11px] text-slate-400">{formatDateTime(n.createdAt)}</p>
                </div>
                <div className="flex flex-col items-end gap-2 shrink-0">
                  {!n.isRead && (
                    <button
                      onClick={() => markRead(n.id)}
                      className="text-[11px] font-semibold text-royal-600 hover:underline cursor-pointer"
                    >
                      Mark read
                    </button>
                  )}
                  {n.linkPath && (
                    <Link to={n.linkPath} className="text-[11px] font-semibold text-slate-600 hover:text-navy-900">
                      Open →
                    </Link>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-4">
          {prefs && (
            <div className="enterprise-card p-5 space-y-4">
              <h3 className="text-sm font-bold text-navy-900">Delivery Preferences</h3>
              <div className="space-y-3 text-xs text-slate-700">
                {[
                  { key: 'emailEnabled', label: 'Email alerts (Amazon SES)', icon: <Mail className="w-3.5 h-3.5 text-royal-600" /> },
                  { key: 'snsAlertsEnabled', label: 'Broadcast alerts (Amazon SNS)', icon: <Radio className="w-3.5 h-3.5 text-indigo-600" /> },
                  { key: 'applicationAlerts', label: 'Application status updates' },
                  { key: 'deadlineReminders', label: 'Deadline reminders' },
                  { key: 'feedbackAlerts', label: 'Faculty feedback alerts' },
                ].map((opt) => (
                  <label key={opt.key} className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50">
                    <span className="flex items-center gap-2 font-medium">
                      {opt.icon}
                      {opt.label}
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean(prefs[opt.key as keyof NotificationPreferences])}
                      onChange={(e) => setPrefs({ ...prefs, [opt.key]: e.target.checked })}
                      className="w-4 h-4 accent-royal-600"
                    />
                  </label>
                ))}
              </div>
              <Button onClick={savePrefs} loading={saving} className="w-full">Save Preferences</Button>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};
