import React, { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  ClipboardCheck,
  Cloud,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';
import { BrandLogo, Modal } from '../ui';

interface NavItem {
  label: string;
  to: string;
  icon: React.ReactNode;
}

export const DashboardLayout: React.FC<{
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}> = ({ title, subtitle, actions, children }) => {
  const { user, logout, systemStatus } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [statusModalOpen, setStatusModalOpen] = useState(false);

  useEffect(() => {
    let active = true;
    apiRequest<{ unreadCount: number }>('/notifications')
      .then((res) => {
        if (active) setUnreadCount(res.unreadCount);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [title]);

  const role = user?.role || 'student';

  const navItems: NavItem[] =
    role === 'admin'
      ? [
          { label: 'Overview', to: '/admin', icon: <LayoutDashboard className="w-4 h-4" /> },
          { label: 'Opportunities', to: '/internships', icon: <Briefcase className="w-4 h-4" /> },
          { label: 'Applications', to: '/applications', icon: <ClipboardCheck className="w-4 h-4" /> },
          { label: 'Documents', to: '/documents', icon: <FileText className="w-4 h-4" /> },
          { label: 'Progress', to: '/progress', icon: <TrendingUp className="w-4 h-4" /> },
          { label: 'Analytics & Reports', to: '/reports', icon: <BarChart3 className="w-4 h-4" /> },
          { label: 'Notifications', to: '/notifications', icon: <Bell className="w-4 h-4" /> },
          { label: 'Profile & Settings', to: '/settings', icon: <Settings className="w-4 h-4" /> },
        ]
      : role === 'faculty'
        ? [
            { label: 'Coordinator Desk', to: '/faculty', icon: <LayoutDashboard className="w-4 h-4" /> },
            { label: 'Opportunities', to: '/internships', icon: <Briefcase className="w-4 h-4" /> },
            { label: 'Applications', to: '/applications', icon: <ClipboardCheck className="w-4 h-4" /> },
            { label: 'Documents & Certs', to: '/documents', icon: <FileText className="w-4 h-4" /> },
            { label: 'Progress Monitoring', to: '/progress', icon: <TrendingUp className="w-4 h-4" /> },
            { label: 'Reports & Analytics', to: '/reports', icon: <BarChart3 className="w-4 h-4" /> },
            { label: 'Notifications', to: '/notifications', icon: <Bell className="w-4 h-4" /> },
            { label: 'Profile & Settings', to: '/settings', icon: <Settings className="w-4 h-4" /> },
          ]
        : [
            { label: 'Dashboard', to: '/student', icon: <LayoutDashboard className="w-4 h-4" /> },
            { label: 'Internships', to: '/internships', icon: <Briefcase className="w-4 h-4" /> },
            { label: 'My Applications', to: '/applications', icon: <ClipboardCheck className="w-4 h-4" /> },
            { label: 'Documents & Certs', to: '/documents', icon: <FileText className="w-4 h-4" /> },
            { label: 'Progress Reports', to: '/progress', icon: <TrendingUp className="w-4 h-4" /> },
            { label: 'Notifications', to: '/notifications', icon: <Bell className="w-4 h-4" /> },
            { label: 'Profile & Settings', to: '/settings', icon: <Settings className="w-4 h-4" /> },
          ];

  const liveCount = systemStatus
    ? Object.values(systemStatus.services).filter((s) => s.configured).length
    : 0;
  const totalServices = systemStatus ? Object.keys(systemStatus.services).length : 6;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const roleBadge =
    role === 'admin'
      ? { label: 'Administrator', icon: <ShieldCheck className="w-3 h-3" />, cls: 'bg-navy-900 text-white' }
      : role === 'faculty'
        ? { label: 'Faculty Coordinator', icon: <Users className="w-3 h-3" />, cls: 'bg-indigo-50 text-indigo-700 border border-indigo-200' }
        : { label: 'Student', icon: <GraduationCap className="w-3 h-3" />, cls: 'bg-blue-50 text-royal-600 border border-blue-200' };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200/80">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-100">
        <Link to="/" onClick={() => setSidebarOpen(false)}>
          <BrandLogo compact />
        </Link>
        <button
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-4 py-3 border-b border-slate-100">
        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${roleBadge.cls}`}>
          {roleBadge.icon}
          {roleBadge.label}
        </span>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">
          Navigation
        </p>
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                isActive
                  ? 'bg-gradient-to-r from-navy-900 to-navy-800 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100/90 hover:text-navy-900'
              }`
            }
          >
            {item.icon}
            <span className="flex-1">{item.label}</span>
            {item.to === '/notifications' && unreadCount > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-royal-600 text-white">
                {unreadCount}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="p-3 border-t border-slate-100 space-y-2">
        <button
          onClick={() => setStatusModalOpen(true)}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left border border-slate-200 bg-slate-50/80 hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <Cloud className={`w-4 h-4 shrink-0 ${liveCount > 0 ? 'text-emerald-600' : 'text-amber-600'}`} />
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold text-slate-800 truncate">
              {liveCount > 0 ? `AWS: ${liveCount}/${totalServices} Live` : 'Local Demo Mode'}
            </div>
            <div className="text-[10px] text-slate-500 truncate">Inspect cloud status</div>
          </div>
        </button>

        <div className="flex items-center gap-2.5 px-2.5 py-2">
          <div className="w-9 h-9 rounded-full bg-navy-900 text-white text-xs font-bold flex items-center justify-center shrink-0">
            {user?.avatarInitials || 'CT'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-900 truncate">{user?.fullName}</p>
            <p className="text-[11px] text-slate-500 truncate">{user?.department}</p>
          </div>
          <button
            onClick={handleLogout}
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f7f9fc]">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile sidebar drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-navy-950/40" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-72 max-w-[85vw] h-full z-10">{sidebarContent}</aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 glass-nav px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold text-navy-900 truncate">{title}</h1>
              {subtitle && <p className="text-xs text-slate-500 truncate hidden sm:block">{subtitle}</p>}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {actions}
            <Link
              to="/notifications"
              className="relative p-2.5 rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-navy-900 hover:bg-slate-50 transition-colors"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-royal-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Link>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      <Modal
        open={statusModalOpen}
        onClose={() => setStatusModalOpen(false)}
        title="Cloud Infrastructure Status"
        subtitle="Real-time report from /api/system/status — unconfigured AWS services honestly run in Local Demo Mode."
        maxWidth="max-w-lg"
      >
        {systemStatus ? (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-600">
              <span>Environment: <strong className="text-navy-900">{systemStatus.environment}</strong></span>
              <span>AWS Region: <strong className="text-navy-900">{systemStatus.region}</strong></span>
            </div>
            {Object.entries(systemStatus.services).map(([key, svc]) => (
              <div
                key={key}
                className="flex items-start justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-white"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-3.5 h-3.5 text-slate-400" />
                    <span className="text-sm font-semibold text-navy-900">{svc.name}</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">{svc.detail}</p>
                </div>
                <span
                  className={`shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                    svc.configured
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border-amber-200'
                  }`}
                >
                  {svc.configured ? 'Live AWS' : 'Local Demo'}
                </span>
              </div>
            ))}
            <p className="text-[11px] text-slate-400 pt-2">
              To switch to live AWS services, supply credentials and endpoints in <code className="text-slate-600">backend/.env</code> as documented in <code className="text-slate-600">docs/AWS_DEPLOYMENT_GUIDE.md</code>.
            </p>
          </div>
        ) : (
          <p className="text-sm text-slate-500">Unable to reach backend status endpoint.</p>
        )}
      </Modal>
    </div>
  );
};
