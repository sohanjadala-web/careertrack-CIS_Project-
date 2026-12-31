import React, { useCallback, useEffect, useState } from 'react';
import { Award, ExternalLink, FileText, FileUp, Lock, Plus } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import {
  Button,
  EmptyState,
  Field,
  inputCls,
  Modal,
  StatusPill,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiRequest, openDocumentDownload, uploadFileViaSignedUrl } from '../../lib/api';
import { formatBytes, formatDate } from '../../lib/format';
import type { Application, Certificate, DocumentRecord } from '../../types';

export const DocumentsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [certs, setCerts] = useState<Certificate[]>([]);
  const [apps, setApps] = useState<Application[]>([]);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [docType, setDocType] = useState<DocumentRecord['docType']>('resume');
  const [applicationId, setApplicationId] = useState('');
  const [uploading, setUploading] = useState(false);

  const [certOpen, setCertOpen] = useState(false);
  const [certForm, setCertForm] = useState({
    applicationId: '',
    certificateNumber: '',
    issuerName: '',
    issueDate: new Date().toISOString().slice(0, 10),
    completionDate: new Date().toISOString().slice(0, 10),
    grade: 'A',
  });
  const [certFile, setCertFile] = useState<File | null>(null);

  const loadAll = useCallback(async () => {
    const [dRes, cRes, aRes] = await Promise.all([
      apiRequest<{ items: DocumentRecord[] }>('/documents'),
      apiRequest<{ items: Certificate[] }>('/certificates'),
      apiRequest<{ items: Application[] }>('/applications'),
    ]);
    setDocs(dRes.items);
    setCerts(cRes.items);
    setApps(aRes.items);
  }, []);

  useEffect(() => {
    loadAll().catch(() => showToast('Failed to load documents.', 'error'));
  }, [loadAll, showToast]);

  const approvedApps = apps.filter((a) => a.status === 'approved' || a.status === 'completed');

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    try {
      await uploadFileViaSignedUrl({
        file,
        docType,
        applicationId: applicationId || null,
      });
      showToast('Document uploaded securely via presigned URL.', 'success');
      setUploadOpen(false);
      setFile(null);
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleCertSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!certFile || !certForm.applicationId) return;
    setUploading(true);
    try {
      const uploaded = await uploadFileViaSignedUrl({
        file: certFile,
        docType: 'certificate',
        applicationId: certForm.applicationId,
      });
      await apiRequest('/certificates', {
        method: 'POST',
        body: JSON.stringify({
          ...certForm,
          documentId: uploaded.id,
        }),
      });
      showToast('Completion certificate submitted for faculty verification.', 'success');
      setCertOpen(false);
      setCertFile(null);
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Certificate submission failed.', 'error');
    } finally {
      setUploading(false);
    }
  };

  return (
    <DashboardLayout
      title="Documents & Certificates"
      subtitle="Private encrypted vault using time-limited presigned URLs (PDF, DOC, DOCX)."
      actions={
        user?.role === 'student' && (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setUploadOpen(true)}>
              <FileUp className="w-4 h-4" /> Upload Document
            </Button>
            {approvedApps.length > 0 && (
              <Button variant="secondary" size="sm" onClick={() => setCertOpen(true)}>
                <Plus className="w-4 h-4" /> Submit Certificate
              </Button>
            )}
          </div>
        )
      }
    >
      <div className="space-y-6">
        <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-blue-50/70 border border-blue-200/70 text-xs text-navy-900">
          <Lock className="w-4 h-4 text-royal-600 shrink-0" />
          <span>
            Private storage policy active: files are never publicly exposed. Every download generates a short-lived signed URL after backend RBAC verification.
          </span>
        </div>

        {/* Certificates section */}
        <div className="space-y-3">
          <h2 className="text-base font-bold text-navy-900 flex items-center gap-2">
            <Award className="w-4.5 h-4.5 text-emerald-600" /> Completion Certificates ({certs.length})
          </h2>
          {certs.length === 0 ? (
            <EmptyState
              icon={<Award className="w-6 h-6" />}
              title="No completion certificates yet"
              description="Once an internship is approved and finished, upload your completion certificate here for faculty verification."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {certs.map((c) => (
                <div key={c.id} className="enterprise-card p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-navy-900">{c.issuerName}</p>
                      <p className="text-xs text-slate-500">{c.internshipTitle}</p>
                    </div>
                    <StatusPill status={c.status} />
                  </div>
                  <div className="text-xs text-slate-600 space-y-1 bg-slate-50 p-3 rounded-xl border border-slate-200/70">
                    <p>Serial: <span className="font-mono font-semibold text-navy-900">{c.certificateNumber}</span></p>
                    <p>Student: <span className="font-medium">{c.studentName}</span></p>
                    <p>Completed: {formatDate(c.completionDate)} · Grade: <strong>{c.grade || '—'}</strong></p>
                  </div>
                  {c.verificationNote && (
                    <p className="text-xs text-slate-500 italic">Note: {c.verificationNote}</p>
                  )}
                  <button
                    onClick={() => openDocumentDownload(c.documentId).catch((e) => showToast(e.message, 'error'))}
                    className="text-xs font-semibold text-royal-600 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    Open Verified File <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Documents table */}
        <div className="space-y-3">
          <h2 className="text-base font-bold text-navy-900 flex items-center gap-2">
            <FileText className="w-4.5 h-4.5 text-royal-600" /> Uploaded Documents ({docs.length})
          </h2>
          <div className="enterprise-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3.5 px-5">File</th>
                    <th className="py-3.5 px-4">Type</th>
                    {user?.role !== 'student' && <th className="py-3.5 px-4">Owner</th>}
                    <th className="py-3.5 px-4">Storage</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Download</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {docs.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-5">
                        <p className="font-semibold text-navy-900 text-xs">{d.fileName}</p>
                        <p className="text-[11px] text-slate-400">{formatBytes(d.sizeBytes)} · {formatDate(d.uploadedAt)}</p>
                      </td>
                      <td className="py-3.5 px-4 text-xs uppercase font-semibold text-slate-600">
                        {d.docType.replace('_', ' ')}
                      </td>
                      {user?.role !== 'student' && (
                        <td className="py-3.5 px-4 text-xs text-slate-700">{d.ownerName}</td>
                      )}
                      <td className="py-3.5 px-4">
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                          {d.storageProvider === 's3' ? 'Amazon S3' : 'Local Signed'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4"><StatusPill status={d.verificationStatus} /></td>
                      <td className="py-3.5 px-4 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openDocumentDownload(d.id).catch((e) => showToast(e.message, 'error'))}
                        >
                          <ExternalLink className="w-3.5 h-3.5" /> Open
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Upload modal */}
      <Modal open={uploadOpen} onClose={() => setUploadOpen(false)} title="Upload Supporting Document">
        <form onSubmit={handleUpload} className="space-y-4">
          <Field label="Document Type">
            <select value={docType} onChange={(e) => setDocType(e.target.value as typeof docType)} className={inputCls}>
              <option value="resume">Resume / CV</option>
              <option value="noc">Department NOC</option>
              <option value="transcript">Academic Transcript</option>
              <option value="offer_letter">Offer Letter</option>
              <option value="progress_report">Progress Report</option>
              <option value="other">Other</option>
            </select>
          </Field>
          <Field label="Link to Application (optional)">
            <select value={applicationId} onChange={(e) => setApplicationId(e.target.value)} className={inputCls}>
              <option value="">Not linked</option>
              {apps.map((a) => (
                <option key={a.id} value={a.id}>{a.internship?.title} ({a.internship?.company?.name})</option>
              ))}
            </select>
          </Field>
          <Field label="Select File (PDF, DOC, DOCX — max 10 MB)">
            <input
              required
              type="file"
              accept=".pdf,.doc,.docx"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-royal-50 file:text-royal-600 hover:file:bg-blue-100 cursor-pointer"
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" type="button" onClick={() => setUploadOpen(false)}>Cancel</Button>
            <Button type="submit" variant="secondary" loading={uploading}>Upload Securely</Button>
          </div>
        </form>
      </Modal>

      {/* Certificate modal */}
      <Modal open={certOpen} onClose={() => setCertOpen(false)} title="Submit Completion Certificate">
        <form onSubmit={handleCertSubmit} className="space-y-3.5">
          <Field label="Approved Internship">
            <select
              required
              value={certForm.applicationId}
              onChange={(e) => {
                const app = approvedApps.find((a) => a.id === e.target.value);
                setCertForm({
                  ...certForm,
                  applicationId: e.target.value,
                  issuerName: app?.internship?.company?.name || certForm.issuerName,
                });
              }}
              className={inputCls}
            >
              <option value="">Select internship...</option>
              {approvedApps.map((a) => (
                <option key={a.id} value={a.id}>{a.internship?.title} ({a.internship?.company?.name})</option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Certificate Number">
              <input required value={certForm.certificateNumber} onChange={(e) => setCertForm({ ...certForm, certificateNumber: e.target.value })} placeholder="CS-2026-0912" className={inputCls} />
            </Field>
            <Field label="Grade / Rating">
              <input value={certForm.grade} onChange={(e) => setCertForm({ ...certForm, grade: e.target.value })} className={inputCls} />
            </Field>
          </div>
          <Field label="Issuing Organization">
            <input required value={certForm.issuerName} onChange={(e) => setCertForm({ ...certForm, issuerName: e.target.value })} className={inputCls} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Issue Date">
              <input type="date" required value={certForm.issueDate} onChange={(e) => setCertForm({ ...certForm, issueDate: e.target.value })} className={inputCls} />
            </Field>
            <Field label="Completion Date">
              <input type="date" required value={certForm.completionDate} onChange={(e) => setCertForm({ ...certForm, completionDate: e.target.value })} className={inputCls} />
            </Field>
          </div>
          <Field label="Certificate File (PDF/DOC/DOCX)">
            <input
              required
              type="file"
              accept=".pdf,.doc,.docx"
              onChange={(e) => setCertFile(e.target.files?.[0] || null)}
              className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-emerald-50 file:text-emerald-700 cursor-pointer"
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" type="button" onClick={() => setCertOpen(false)}>Cancel</Button>
            <Button type="submit" variant="success" loading={uploading}>Submit for Verification</Button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
};
