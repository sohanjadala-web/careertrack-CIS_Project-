import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AnalyticsSummary } from '../../types';

const STATUS_COLORS: Record<string, string> = {
  pending: '#f59e0b',
  under_review: '#1d5fe8',
  approved: '#10b981',
  rejected: '#f43f5e',
  completed: '#4f46e5',
};

const PALETTE = ['#0f294a', '#1d5fe8', '#10b981', '#f59e0b', '#6366f1', '#0ea5e9'];

export const MonthlyTrendsChart: React.FC<{ data: AnalyticsSummary['monthlyTrends'] }> = ({
  data,
}) => (
  <div className="h-64 w-full">
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
        <defs>
          <linearGradient id="ctBlue" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#1d5fe8" stopOpacity={0.22} />
            <stop offset="95%" stopColor="#1d5fe8" stopOpacity={0.01} />
          </linearGradient>
          <linearGradient id="ctNavy" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#0f294a" stopOpacity={0.18} />
            <stop offset="95%" stopColor="#0f294a" stopOpacity={0.01} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#e5ecf4" vertical={false} />
        <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} allowDecimals={false} />
        <Tooltip
          contentStyle={{
            borderRadius: 12,
            border: '1px solid #e5ecf4',
            boxShadow: '0 8px 24px -10px rgba(15,41,74,0.18)',
            fontSize: 12,
          }}
        />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Area
          type="monotone"
          dataKey="applications"
          name="Applications"
          stroke="#1d5fe8"
          strokeWidth={2.5}
          fill="url(#ctBlue)"
        />
        <Area
          type="monotone"
          dataKey="approved"
          name="Approved"
          stroke="#0f294a"
          strokeWidth={2.5}
          fill="url(#ctNavy)"
        />
      </AreaChart>
    </ResponsiveContainer>
  </div>
);

export const StatusDonutChart: React.FC<{ data: AnalyticsSummary['applicationsByStatus'] }> = ({
  data,
}) => {
  const nonZero = data.filter((d) => d.count > 0);
  const displayData = nonZero.length ? nonZero : [{ status: 'pending', label: 'No data', count: 1 }];
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={displayData}
            dataKey="count"
            nameKey="label"
            cx="50%"
            cy="50%"
            innerRadius={56}
            outerRadius={86}
            paddingAngle={3}
          >
            {displayData.map((entry, idx) => (
              <Cell key={entry.status} fill={nonZero.length ? STATUS_COLORS[entry.status] || PALETTE[idx % PALETTE.length] : '#e2e8f0'} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              borderRadius: 12,
              border: '1px solid #e5ecf4',
              fontSize: 12,
            }}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
};

export const DepartmentBarChart: React.FC<{ data: AnalyticsSummary['departmentParticipation'] }> = ({
  data,
}) => (
  <div className="h-64 w-full">
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e5ecf4" vertical={false} />
        <XAxis
          dataKey="department"
          tick={{ fontSize: 11, fill: '#64748b' }}
          axisLine={false}
          tickLine={false}
          tickFormatter={(v: string) => (v.length > 12 ? `${v.slice(0, 11)}…` : v)}
        />
        <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} allowDecimals={false} />
        <Tooltip
          contentStyle={{ borderRadius: 12, border: '1px solid #e5ecf4', fontSize: 12 }}
        />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="applications" name="Applications" fill="#1d5fe8" radius={[6, 6, 0, 0]} maxBarSize={36} />
        <Bar dataKey="completed" name="Completed" fill="#0f294a" radius={[6, 6, 0, 0]} maxBarSize={36} />
      </BarChart>
    </ResponsiveContainer>
  </div>
);

export const CompanyApplicationsChart: React.FC<{ data: AnalyticsSummary['companyApplications'] }> = ({
  data,
}) => (
  <div className="h-64 w-full">
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} layout="vertical" margin={{ top: 6, right: 18, left: 24, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e5ecf4" horizontal={false} />
        <XAxis type="number" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} allowDecimals={false} />
        <YAxis
          type="category"
          dataKey="company"
          width={110}
          tick={{ fontSize: 11, fill: '#334155' }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e5ecf4', fontSize: 12 }} />
        <Bar dataKey="applications" name="Applications" radius={[0, 6, 6, 0]} maxBarSize={26}>
          {data.map((_, idx) => (
            <Cell key={idx} fill={PALETTE[idx % PALETTE.length]} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  </div>
);
