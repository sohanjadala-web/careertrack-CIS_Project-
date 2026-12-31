import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { BrandLogo, Button, Field, inputCls } from '../components/ui';

const DEPARTMENTS = [
  'Computer Science',
  'Information Tech',
  'Data Science',
  'Electronics & Comm.',
  'Electrical Eng.',
  'Mechanical Eng.',
];

export const RegisterPage: React.FC = () => {
  const { register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
    department: 'Computer Science',
    rollNumber: '',
    yearOfStudy: '3',
    cgpa: '8.0',
    phone: '',
    skillsText: 'React, Python, SQL',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const update = (key: string, val: string) => setForm((p) => ({ ...p, [key]: val }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const skills = form.skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await register({
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        password: form.password,
        department: form.department,
        rollNumber: form.rollNumber.trim(),
        yearOfStudy: Number(form.yearOfStudy),
        cgpa: Number(form.cgpa),
        phone: form.phone.trim() || null,
        skills,
      });
      showToast('Account created! Welcome to CareerTrack.', 'success');
      navigate('/student');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen hero-grid-bg flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-xl space-y-6">
        <div className="flex flex-col items-center text-center">
          <Link to="/" className="mb-4">
            <BrandLogo />
          </Link>
          <h1 className="text-2xl font-display font-bold text-navy-900">Create student account</h1>
          <p className="text-sm text-slate-500 mt-1">
            Faculty and administrator accounts are provisioned by the Placement Office.
          </p>
        </div>

        <div className="enterprise-card p-6 sm:p-8">
          {error && (
            <div className="mb-4 flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Full Name">
              <input
                required
                value={form.fullName}
                onChange={(e) => update('fullName', e.target.value)}
                placeholder="e.g. Karthik Reddy"
                className={inputCls}
              />
            </Field>
            <Field label="University Email">
              <input
                required
                type="email"
                value={form.email}
                onChange={(e) => update('email', e.target.value)}
                placeholder="roll@student.careertrack.edu"
                className={inputCls}
              />
            </Field>
            <Field label="Roll Number">
              <input
                required
                value={form.rollNumber}
                onChange={(e) => update('rollNumber', e.target.value)}
                placeholder="e.g. 23CSE112"
                className={inputCls}
              />
            </Field>
            <Field label="Department">
              <select
                value={form.department}
                onChange={(e) => update('department', e.target.value)}
                className={inputCls}
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </Field>
            <Field label="Year of Study">
              <select
                value={form.yearOfStudy}
                onChange={(e) => update('yearOfStudy', e.target.value)}
                className={inputCls}
              >
                {[1, 2, 3, 4].map((y) => (
                  <option key={y} value={y}>Year {y}</option>
                ))}
              </select>
            </Field>
            <Field label="Current CGPA (out of 10)">
              <input
                required
                type="number"
                step="0.01"
                min="0"
                max="10"
                value={form.cgpa}
                onChange={(e) => update('cgpa', e.target.value)}
                className={inputCls}
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Skills" hint="Comma-separated (used to calculate internship match score)">
                <input
                  value={form.skillsText}
                  onChange={(e) => update('skillsText', e.target.value)}
                  placeholder="React, TypeScript, Node.js, AWS"
                  className={inputCls}
                />
              </Field>
            </div>
            <Field label="Password" hint="Min 8 chars, uppercase, lowercase & number">
              <input
                required
                type="password"
                value={form.password}
                onChange={(e) => update('password', e.target.value)}
                className={inputCls}
              />
            </Field>
            <Field label="Confirm Password">
              <input
                required
                type="password"
                value={form.confirmPassword}
                onChange={(e) => update('confirmPassword', e.target.value)}
                className={inputCls}
              />
            </Field>

            <div className="sm:col-span-2 pt-2">
              <Button type="submit" size="lg" className="w-full" loading={loading}>
                Create Student Account
              </Button>
            </div>
          </form>

          <p className="mt-5 text-center text-xs text-slate-500">
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-royal-600 hover:underline">
              Sign in here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
