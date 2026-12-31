import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, KeyRound } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { BrandLogo, Button, Field, inputCls } from '../components/ui';

export const ForgotPasswordPage: React.FC = () => {
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [info, setInfo] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ message: string; devResetCode?: string }>(
        '/auth/forgot-password',
        { method: 'POST', auth: false, body: JSON.stringify({ email }) }
      );
      setInfo(res.message);
      setDevCode(res.devResetCode || null);
      setStep('reset');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start password reset.');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await apiRequest('/auth/reset-password', {
        method: 'POST',
        auth: false,
        body: JSON.stringify({ email, code, newPassword }),
      });
      showToast('Password updated! Please sign in.', 'success');
      navigate('/login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen hero-grid-bg flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <Link to="/" className="mb-4"><BrandLogo /></Link>
          <h1 className="text-2xl font-display font-bold text-navy-900">
            {step === 'request' ? 'Reset your password' : 'Enter verification code'}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {step === 'request'
              ? 'We will generate a one-time code to recover your account.'
              : 'Set a strong new password for your CareerTrack account.'}
          </p>
        </div>

        <div className="enterprise-card p-6 sm:p-7 space-y-4">
          {error && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          {info && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p>{info}</p>
                {devCode && (
                  <p className="mt-1 font-mono font-bold">Local dev code: {devCode}</p>
                )}
              </div>
            </div>
          )}

          {step === 'request' ? (
            <form onSubmit={handleRequest} className="space-y-4">
              <Field label="Registered Email Address">
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@careertrack.edu"
                  className={inputCls}
                />
              </Field>
              <Button type="submit" size="lg" className="w-full" loading={loading}>
                <KeyRound className="w-4 h-4" /> Send Reset Code
              </Button>
            </form>
          ) : (
            <form onSubmit={handleReset} className="space-y-4">
              <Field label="Verification Code">
                <input
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="6-digit code"
                  className={inputCls}
                />
              </Field>
              <Field label="New Password" hint="Min 8 chars, include uppercase and number">
                <input
                  required
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className={inputCls}
                />
              </Field>
              <Button type="submit" size="lg" className="w-full" loading={loading}>
                Update Password
              </Button>
            </form>
          )}

          <p className="text-center text-xs text-slate-500">
            <Link to="/login" className="font-semibold text-royal-600 hover:underline">
              Back to Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
