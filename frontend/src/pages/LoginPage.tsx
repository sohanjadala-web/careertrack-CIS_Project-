import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Copy, Eye, EyeOff, GraduationCap, Lock, Mail, ShieldCheck, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../lib/api';
import { BrandLogo, Button, Field, inputCls } from '../components/ui';
import type { UserRole } from '../types';

const ROLE_OPTIONS: { value: UserRole; label: string; icon: React.ReactNode }[] = [
  { value: 'student', label: 'Student', icon: <GraduationCap className="w-4 h-4" /> },
  { value: 'faculty', label: 'Faculty', icon: <Users className="w-4 h-4" /> },
  { value: 'admin', label: 'Admin', icon: <ShieldCheck className="w-4 h-4" /> },
];

interface DemoDirectory {
  enabled: boolean;
  password?: string;
  accounts: { role: UserRole; label: string; name: string; email: string }[];
}

export const LoginPage: React.FC = () => {
  const { login, systemStatus } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [role, setRole] = useState<UserRole>('student');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [demoDir, setDemoDir] = useState<DemoDirectory | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const authIsLive = systemStatus?.services.auth.configured ?? false;

  useEffect(() => {
    if (authIsLive) return;
    apiRequest<DemoDirectory>('/auth/demo-accounts', { auth: false })
      .then((res) => {
        if (res.enabled) setDemoDir(res);
      })
      .catch(() => {});
  }, [authIsLive]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.');
      return;
    }
    setLoading(true);
    try {
      const user = await login(email.trim(), password, role);
      showToast(`Welcome back, ${user.fullName}!`, 'success');
      navigate(
        user.role === 'admin' ? '/admin' : user.role === 'faculty' ? '/faculty' : '/student'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed. Please verify your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const copyPassword = async () => {
    if (!demoDir?.password) return;
    try {
      await navigator.clipboard.writeText(demoDir.password);
      showToast('Demo password copied to clipboard.', 'success');
    } catch {
      showToast('Could not copy automatically — select the password text manually.', 'info');
    }
  };

  return (
    <div
      className="min-h-screen relative flex flex-col justify-center items-center px-4 py-10 bg-cover bg-center bg-no-repeat overflow-hidden"
      style={{ backgroundImage: "url('/assets/signin-bg.jpg')" }}
    >
      {/* Subtle scrim for crisp readability while keeping the CAREER artwork clearly visible */}
      <div className="absolute inset-0 bg-gradient-to-br from-[#062d3d]/70 via-[#04364a]/45 to-[#091a30]/75 pointer-events-none" />

      <div className="relative z-10 w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <Link to="/" className="mb-4 drop-shadow-sm">
            <BrandLogo light />
          </Link>
          <h1 className="text-2xl font-display font-bold text-white drop-shadow-sm">
            Sign in to your portal
          </h1>
          <p className="text-sm text-sky-100/90 mt-1 drop-shadow-sm">
            Role-based access protected via {authIsLive ? 'Amazon Cognito' : 'signed JWT authentication (Local Demo)'}
          </p>
        </div>

        <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-white/60 shadow-2xl p-6 sm:p-7">
          {/* Role selector */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 mb-5">
            {ROLE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  setRole(opt.value);
                  setError('');
                }}
                className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  role === opt.value
                    ? 'bg-white text-navy-900 shadow-sm'
                    : 'text-slate-500 hover:text-navy-900'
                }`}
              >
                {opt.icon}
                {opt.label}
              </button>
            ))}
          </div>

          {error && (
            <div className="mb-4 flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Field label="University Email">
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@careertrack.edu"
                  className={`${inputCls} pl-10`}
                />
              </div>
            </Field>

            <Field label="Password">
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className={`${inputCls} pl-10 pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </Field>

            <div className="flex items-center justify-end">
              <Link to="/forgot-password" className="text-xs font-semibold text-royal-600 hover:underline">
                Forgot password?
              </Link>
            </div>

            <Button type="submit" size="lg" className="w-full" loading={loading}>
              Sign In as {role.charAt(0).toUpperCase() + role.slice(1)}
            </Button>
          </form>

          {!authIsLive && demoDir?.enabled && (
            <div className="mt-5 p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold text-navy-900">
                  Local Demo Accounts (dev only)
                </p>
                {demoDir.password && (
                  <button
                    type="button"
                    onClick={copyPassword}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-royal-600 hover:underline cursor-pointer"
                  >
                    <Copy className="w-3 h-3" /> Copy password
                  </button>
                )}
              </div>

              <div className="space-y-1.5">
                {demoDir.accounts.map((acc) => (
                  <button
                    key={acc.role}
                    type="button"
                    onClick={() => {
                      setRole(acc.role);
                      setEmail(acc.email);
                      setPassword(demoDir.password || '');
                      setError('');
                    }}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-slate-200 hover:border-royal-600 hover:bg-royal-50/40 text-left transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-navy-900">
                        {acc.label} <span className="font-normal text-slate-400">· {acc.name}</span>
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">{acc.email}</p>
                    </div>
                    <span className="text-[10px] font-semibold text-royal-600 shrink-0">
                      Fill login
                    </span>
                  </button>
                ))}
              </div>

              {demoDir.password && (
                <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white border border-dashed border-slate-300 text-[11px]">
                  <span className="text-slate-500">Password (all 3 roles):</span>
                  <code className="font-mono font-bold text-navy-900">{demoDir.password}</code>
                </div>
              )}

              <p className="text-[10px] text-slate-400">
                Served only when <code className="text-slate-500">NODE_ENV !== &apos;production&apos;</code> and Cognito is not configured.
              </p>
            </div>
          )}

          <p className="mt-5 text-center text-xs text-slate-500">
            New student?{' '}
            <Link to="/register" className="font-semibold text-royal-600 hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
