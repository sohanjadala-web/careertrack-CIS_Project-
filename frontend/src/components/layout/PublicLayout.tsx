import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { BrandLogo, Button } from '../ui';

export const PublicLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const location = useLocation();
  const dashboardPath = user
    ? user.role === 'admin'
      ? '/admin'
      : user.role === 'faculty'
        ? '/faculty'
        : '/student'
    : '/login';

  return (
    <div className="min-h-screen flex flex-col bg-[#fbfcfe]">
      <header className="sticky top-0 z-40 glass-nav">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/">
            <BrandLogo />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="/#features" className="hover:text-navy-900 transition-colors">
              Features
            </a>
            <a href="/#workflow" className="hover:text-navy-900 transition-colors">
              Workflow
            </a>
            <a href="/#architecture" className="hover:text-navy-900 transition-colors">
              AWS Architecture
            </a>
            <Link
              to="/internships"
              className={`hover:text-navy-900 transition-colors ${
                location.pathname.startsWith('/internships') ? 'text-royal-600 font-semibold' : ''
              }`}
            >
              Opportunities
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            {user ? (
              <Link to={dashboardPath}>
                <Button size="sm" variant="secondary">
                  Open Dashboard <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button size="sm" variant="ghost">
                    Sign In
                  </Button>
                </Link>
                <Link to="/register">
                  <Button size="sm" variant="primary">
                    Get Started
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-navy-950 text-slate-300 border-t border-navy-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2 space-y-3">
            <BrandLogo light />
            <p className="text-sm text-slate-400 max-w-md leading-relaxed">
              Enterprise university platform digitizing industrial training and internship workflows
              — from opportunity publishing to verified completion records.
            </p>
            <div className="inline-flex items-center gap-2 text-xs text-sky-300 bg-white/5 border border-white/10 rounded-full px-3 py-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              Three-Tier AWS Cloud Reference Architecture
            </div>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white mb-3">
              Platform
            </h4>
            <ul className="space-y-2 text-sm text-slate-400">
              <li><Link to="/internships" className="hover:text-white transition-colors">Internship Directory</Link></li>
              <li><Link to="/login" className="hover:text-white transition-colors">Student Portal</Link></li>
              <li><Link to="/login" className="hover:text-white transition-colors">Faculty Coordinator Portal</Link></li>
              <li><Link to="/login" className="hover:text-white transition-colors">Placement Admin Console</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white mb-3">
              Cloud Infrastructure
            </h4>
            <ul className="space-y-2 text-sm text-slate-400">
              <li>API Gateway + AWS Lambda</li>
              <li>Amazon RDS (MySQL 8.0)</li>
              <li>Amazon S3 Presigned Vault</li>
              <li>Cognito · SES · SNS · CloudWatch</li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <span>© {new Date().getFullYear()} CareerTrack · University Internship &amp; Industrial Training Management System</span>
            <span>Cloud Infrastructure Services Project</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
