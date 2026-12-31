import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, FileUp, ShieldCheck } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Button, Field, inputCls } from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { apiRequest, uploadFileViaSignedUrl } from '../../lib/api';
import { formatCurrency, formatDate } from '../../lib/format';
import type { Internship } from '../../types';

export const ApplicationFormPage: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [opp, setOpp] = useState<Internship | null>(null);
  const [coverLetter, setCoverLetter] = useState('');
  const [expectedStart, setExpectedStart] = useState(
    new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10)
  );
  const [portfolioLink, setPortfolioLink] = useState('');
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiRequest<Internship>(`/internships/${id}`)
      .then(setOpp)
      .catch((e) => setError(e instanceof Error ? e.message : 'Unable to load internship.'));
  }, [id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!opp) return;
    setError('');
    setSubmitting(true);
    try {
      let resumeDocId: string | null = null;
      if (resumeFile) {
        const uploaded = await uploadFileViaSignedUrl({ file: resumeFile, docType: 'resume' });
        resumeDocId = uploaded.id;
      }
      const created = await apiRequest<{ id: string }>('/applications', {
        method: 'POST',
        body: JSON.stringify({
          internshipId: opp.id,
          coverLetter: coverLetter.trim(),
          expectedStart: expectedStart || null,
          portfolioLink: portfolioLink.trim() || null,
          resumeDocId,
        }),
      });
      showToast('Application submitted! Faculty coordinator has been notified.', 'success');
      navigate(`/applications/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Application failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout
      title="Submit Internship Application"
      subtitle={opp ? `${opp.title} · ${opp.company?.name}` : 'Loading opportunity...'}
    >
      <div className="max-w-3xl space-y-5">
        <Link to={`/internships/${id}`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-navy-900">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to details
        </Link>

        {opp && (
          <div className="enterprise-card p-5 bg-gradient-to-r from-navy-900 to-navy-800 text-white border-navy-900 flex flex-wrap justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold">{opp.title}</h2>
              <p className="text-xs text-slate-300 mt-0.5">{opp.company?.name} · {opp.location} · {opp.durationLabel}</p>
            </div>
            <div className="text-right">
              <p className="text-sm font-bold text-emerald-300">{formatCurrency(opp.stipendMonthly)}</p>
              <p className="text-[11px] text-slate-300">Deadline: {formatDate(opp.deadline)}</p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="enterprise-card p-6 sm:p-7 space-y-5">
          {error && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <Field
            label="Statement of Purpose / Cover Note"
            hint="Briefly explain why you are a strong fit (minimum 20 characters)."
          >
            <textarea
              required
              minLength={20}
              rows={5}
              value={coverLetter}
              onChange={(e) => setCoverLetter(e.target.value)}
              placeholder="Highlight relevant coursework, AWS/cloud projects, and skills matching this role..."
              className={inputCls}
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Expected Start Date">
              <input
                type="date"
                value={expectedStart}
                onChange={(e) => setExpectedStart(e.target.value)}
                className={inputCls}
              />
            </Field>
            <Field label="Portfolio / GitHub URL (optional)">
              <input
                type="url"
                value={portfolioLink}
                onChange={(e) => setPortfolioLink(e.target.value)}
                placeholder="https://github.com/username"
                className={inputCls}
              />
            </Field>
          </div>

          <Field
            label="Resume Upload (PDF, DOC, or DOCX — max 10 MB)"
            hint="Uploaded via short-lived presigned URL to private storage."
          >
            <label className="flex flex-col items-center justify-center p-6 rounded-xl border-2 border-dashed border-slate-200 hover:border-royal-600/60 bg-slate-50/70 hover:bg-royal-50/30 transition-all cursor-pointer">
              <FileUp className="w-6 h-6 text-royal-600 mb-2" />
              <span className="text-sm font-semibold text-navy-900">
                {resumeFile ? resumeFile.name : 'Click to attach your resume'}
              </span>
              <span className="text-xs text-slate-400 mt-0.5">
                {resumeFile ? `${(resumeFile.size / 1024).toFixed(1)} KB` : 'PDF, DOC, DOCX supported'}
              </span>
              <input
                type="file"
                accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className="hidden"
                onChange={(e) => setResumeFile(e.target.files?.[0] || null)}
              />
            </label>
          </Field>

          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-blue-50/70 border border-blue-200/70 text-xs text-navy-900">
            <ShieldCheck className="w-4 h-4 text-royal-600 shrink-0 mt-0.5" />
            <span>
              Duplicate applications for the same opportunity are automatically prevented on the backend.
            </span>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Link to={`/internships/${id}`}><Button variant="outline" type="button">Cancel</Button></Link>
            <Button type="submit" variant="secondary" loading={submitting} disabled={!opp}>
              Submit Application
            </Button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
};
