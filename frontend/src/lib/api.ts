const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';
const TOKEN_KEY = 'careertrack_auth_token';

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const getStoredToken = () => localStorage.getItem(TOKEN_KEY);
export const setStoredToken = (token: string | null) => {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
};

export async function apiRequest<T = unknown>(
  path: string,
  options: RequestInit & { auth?: boolean } = {}
): Promise<T> {
  const { auth = true, headers, body, ...rest } = options;
  const reqHeaders: Record<string, string> = {
    ...(headers as Record<string, string>),
  };

  if (body && !(body instanceof FormData) && !(body instanceof Blob) && !reqHeaders['Content-Type']) {
    reqHeaders['Content-Type'] = 'application/json';
  }
  if (auth) {
    const token = getStoredToken();
    if (token) reqHeaders.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers: reqHeaders,
    body,
  });

  if (res.status === 204) return undefined as T;

  const contentType = res.headers.get('content-type') || '';
  if (!res.ok) {
    if (contentType.includes('application/json')) {
      const errData = (await res.json()) as {
        error?: { code?: string; message?: string; details?: unknown };
      };
      throw new ApiError(
        res.status,
        errData.error?.code || 'API_ERROR',
        errData.error?.message || `Request failed (${res.status})`,
        errData.error?.details
      );
    }
    throw new ApiError(res.status, 'HTTP_ERROR', `Request failed with status ${res.status}`);
  }

  if (contentType.includes('application/json')) {
    return (await res.json()) as T;
  }
  return (await res.text()) as unknown as T;
}

export async function uploadFileViaSignedUrl(params: {
  file: File;
  docType: 'resume' | 'noc' | 'transcript' | 'offer_letter' | 'progress_report' | 'certificate' | 'other';
  applicationId?: string | null;
}) {
  const init = await apiRequest<{
    document: { id: string; fileName: string; storageProvider: 's3' | 'local' };
    upload: { uploadUrl: string; method: string };
  }>('/documents/upload-url', {
    method: 'POST',
    body: JSON.stringify({
      docType: params.docType,
      fileName: params.file.name,
      mimeType: params.file.type || 'application/pdf',
      sizeBytes: params.file.size,
      applicationId: params.applicationId || null,
    }),
  });

  const putRes = await fetch(init.upload.uploadUrl, {
    method: init.upload.method || 'PUT',
    headers: { 'Content-Type': params.file.type || 'application/pdf' },
    body: params.file,
  });

  if (!putRes.ok) {
    throw new ApiError(putRes.status, 'UPLOAD_FAILED', 'Document upload failed. Please try again.');
  }
  return init.document;
}

export async function openDocumentDownload(docId: string) {
  const res = await apiRequest<{ downloadUrl: string; expiresIn: number }>(
    `/documents/${docId}/download-url`
  );
  window.open(res.downloadUrl, '_blank', 'noopener,noreferrer');
  return res;
}

export async function downloadCsvReport(type: 'applications' | 'students' | 'departments') {
  const token = getStoredToken();
  const res = await fetch(`${API_BASE}/reports/export?format=csv&type=${type}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new ApiError(res.status, 'EXPORT_FAILED', 'Could not export CSV report.');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `careertrack-${type}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
