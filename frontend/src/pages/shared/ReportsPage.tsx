import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, ClipboardCheck, Download, FileWarning } from 'lucide-react';
import {
  CompanyApplicationsChart,
  DepartmentBarChart,
  MonthlyTrendsChart,
  StatusDonutChart,
} from '../../components/charts/AnalyticsCharts';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Button, Skeleton, StatCard } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiRequest, downloadCsvReport } from '../../lib/api';
import { exportSummaryPdf } from '../../lib/export';
import type { AnalyticsSummary, Application } from '../../types';

export const ReportsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiRequest<AnalyticsSummary>('/analytics/summary'),
      apiRequest<{ items: Application[] }>('/applications'),
    ])
      .then(([an, appRes]) => {
        setAnalytics(an);
        setApplications(appRes.items);
      })
      .catch(() => showToast('Unable to load analytics.', 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  const canExport = user?.role === 'faculty' || user?.role === 'admin';

  return (
    <DashboardLayout
      title="Reports & Analytics"
      subtitle="Interactive internship participation, company demand, trends, and exportable reports."
      actions={
        canExport && (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => downloadCsvReport('applications').catch(() => showToast('Export failed.', 'error'))}
            >
              <Download className="w-3.5 h-3.5" /> Apps CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => downloadCsvReport('departments').catch(() => showToast('Export failed.', 'error'))}
            >
              <Download className="w-3.5 h-3.5" /> Dept CSV
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                if (analytics) {
                  exportSummaryPdf({
                    title: 'Internship & Industrial Training Analytics Report',
                    generatedBy: user?.fullName || 'CareerTrack User',
                    analytics,
                    applications,
                  });
                }
              }}
            >
              <Download className="w-3.5 h-3.5" /> Export PDF
            </Button>
          </div>
        )
      }
    >
      {loading || !analytics ? (
        <div className="space-y-4">
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard label="Total Applications" value={analytics.totals.applications} icon={<ClipboardCheck className="w-5 h-5" />} accent="blue" />
            <StatCard label="Approval Rate" value={`${analytics.totals.approvalRate}%`} icon={<CheckCircle2 className="w-5 h-5" />} accent="emerald" />
            <StatCard label="Completion Rate" value={`${analytics.totals.completionRate}%`} subtext={`${analytics.totals.verifiedCertificates} verified cert(s)`} icon={<Award className="w-5 h-5" />} accent="indigo" />
            <StatCard label="Pending Verifications" value={analytics.totals.pendingDocuments + analytics.totals.pendingCertificates} icon={<FileWarning className="w-5 h-5" />} accent="amber" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 enterprise-card p-6">
              <h3 className="text-sm font-bold text-navy-900 mb-1">Monthly Application Trends</h3>
              <p className="text-xs text-slate-500 mb-4">Submission velocity vs approved placements</p>
              <MonthlyTrendsChart data={analytics.monthlyTrends} />
            </div>
            <div className="lg:col-span-4 enterprise-card p-6">
              <h3 className="text-sm font-bold text-navy-900 mb-1">Applications by Status</h3>
              <p className="text-xs text-slate-500 mb-4">Live pipeline breakdown</p>
              <StatusDonutChart data={analytics.applicationsByStatus} />
            </div>
            <div className="lg:col-span-6 enterprise-card p-6">
              <h3 className="text-sm font-bold text-navy-900 mb-1">Department Participation</h3>
              <p className="text-xs text-slate-500 mb-4">Applications vs completed industrial trainings</p>
              <DepartmentBarChart data={analytics.departmentParticipation} />
            </div>
            <div className="lg:col-span-6 enterprise-card p-6">
              <h3 className="text-sm font-bold text-navy-900 mb-1">Company-wise Applications</h3>
              <p className="text-xs text-slate-500 mb-4">Top partner demand across open roles</p>
              <CompanyApplicationsChart data={analytics.companyApplications} />
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};
