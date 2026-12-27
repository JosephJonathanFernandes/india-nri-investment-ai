import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Navbar } from '@/components/layout/Navbar';
import {
  FolderLock,
  Upload,
  ScanText,
  Trash2,
  Download,
  AlertTriangle,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';

const DOCUMENT_TYPES = [
  { value: 'PAN_CARD', label: 'PAN card', checklist: 'PAN card copy' },
  { value: 'PASSPORT', label: 'Passport', checklist: 'Passport bio page' },
  { value: 'VISA', label: 'Visa / residence permit', checklist: 'Visa / residence proof' },
  { value: 'OCI_CARD', label: 'OCI card', checklist: 'OCI card copy' },
  { value: 'BANK_STATEMENT', label: 'Bank statement', checklist: 'Bank statement' },
  { value: 'TAX_RETURN', label: 'Tax return / Form 16A', checklist: 'Tax documents' },
  { value: 'ADDRESS_PROOF', label: 'Address proof', checklist: 'Address proof' },
  { value: 'OTHER', label: 'Other document', checklist: 'Supporting document' },
];

const TYPE_LABEL: Record<string, string> = Object.fromEntries(
  DOCUMENT_TYPES.map((t) => [t.value, t.label])
);
const TYPE_CHECKLIST: Record<string, string> = Object.fromEntries(
  DOCUMENT_TYPES.map((t) => [t.value, t.checklist])
);

const FIELD_LABELS: Record<string, string> = {
  panNumber: 'PAN number',
  passportNumber: 'Passport number',
  documentNumber: 'Document number',
  fullName: 'Full name',
  dateOfBirth: 'Date of birth',
  expiryDate: 'Expiry date',
  email: 'Email',
  phone: 'Phone',
  accountNumberMasked: 'Account',
};

const EMPTY_FORM = { name: '', documentType: 'PAN_CARD' };

export default function DocumentVault() {
  const { isAuthenticated } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [documents, setDocuments] = useState<any[]>([]);
  const [readiness, setReadiness] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [file, setFile] = useState<File | null>(null);
  const [ocrText, setOcrText] = useState('');
  const [ocrRunning, setOcrRunning] = useState(false);
  const [ocrProgress, setOcrProgress] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!isAuthenticated) { setLoading(false); return; }
    try {
      const res = await api.get<{ documents: any[] }>('/documents');
      setDocuments(res.documents ?? []);
      try {
        const rd = await api.get<any>('/documents/readiness');
        setReadiness(rd);
      } catch { /* readiness is best-effort */ }
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Failed to load documents.');
    } finally { setLoading(false); }
  }, [isAuthenticated]);

  useEffect(() => { load(); }, [load]);

  const onFile = async (f: File | null) => {
    setFile(f);
    setOcrText('');
    if (!f) return;
    if (!form.name) setForm((prev) => ({ ...prev, name: f.name.replace(/\.[^.]+$/, '') }));
    if (f.type.startsWith('text/')) {
      try { setOcrText(await f.text()); } catch { /* ignore */ }
    }
  };

  const runOcr = async () => {
    if (!file) return;
    setOcrRunning(true);
    setOcrProgress(0);
    try {
      const { default: Tesseract } = await import('tesseract.js');
      const result = await Tesseract.recognize(file, 'eng', {
        logger: (m: any) => {
          if (m.status === 'recognizing text' && typeof m.progress === 'number') {
            setOcrProgress(Math.round(m.progress * 100));
          }
        },
      });
      setOcrText(result.data.text ?? '');
    } catch (err: any) {
      setError(err?.message || 'OCR failed in this browser. You can paste text instead.');
    } finally {
      setOcrRunning(false);
      setOcrProgress(null);
    }
  };

  const fileToBase64 = (f: File) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result ?? '');
        resolve(result.includes(',') ? result.split(',')[1] : result);
      };
      reader.onerror = () => reject(new Error('Could not read file'));
      reader.readAsDataURL(f);
    });

  const upload = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = {
        name: form.name,
        documentType: form.documentType,
        extractedText: ocrText.trim() || undefined,
      };
      if (file) {
        payload.fileName = file.name;
        payload.mimeType = file.type || undefined;
        payload.contentBase64 = await fileToBase64(file);
      }
      await api.post('/documents', payload);
      setForm({ ...EMPTY_FORM });
      setFile(null);
      setOcrText('');
      await load();
    } catch (err: any) {
      setError(err.message || 'Upload failed.');
    } finally { setSaving(false); }
  };

  const deleteDocument = async (id: string) => {
    try {
      await api.del(`/documents/${id}`);
      setDocuments((prev) => prev.filter((d) => d.id !== id));
      await load();
    } catch (err: any) {
      setError(err.message || 'Failed to delete document.');
    }
  };

  const download = async (doc: any) => {
    const token = localStorage.getItem('access_token');
    const res = await fetch(`/api/documents/${doc.id}/download`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      setError('Download failed — no file content stored for this document.');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = doc.fileName || doc.name;
    a.click();
    URL.revokeObjectURL(url);
  };

  const expiringCount = documents.filter((d) => d.expiry?.label === 'EXPIRING_SOON' || d.expiry?.label === 'EXPIRED').length;

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-navy-900">
        <Navbar />
        <div className="container mx-auto px-4 py-20 text-center">
          <Card className="max-w-md mx-auto"><CardContent className="p-8">
            <FolderLock className="w-10 h-10 text-emerald-600 mx-auto mb-4" />
            <h1 className="text-xl font-bold text-navy-900 dark:text-white mb-2">{t('page.vault')}</h1>
            <p className="text-sm text-gray-500 mb-6">Sign in to store KYC documents and auto-extract PAN, passport and expiry details.</p>
            <Button variant="emerald" className="w-full" onClick={() => navigate('/login')}>Sign in</Button>
          </CardContent></Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-navy-900">
      <Navbar />
      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-navy-900 dark:text-white flex items-center gap-2">
            <FolderLock className="w-6 h-6 text-emerald-600 dark:text-emerald-400" /> {t('page.vault')}
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            {t('vault.subtitle')}
          </p>
        </div>

        {error && <div className="mb-6 p-4 rounded-xl border border-red-200 bg-red-50 dark:border-red-900/30 dark:bg-red-900/20 text-red-700 dark:text-red-300 text-sm">{error}</div>}

        {expiringCount > 0 && (
          <div className="mb-6 p-4 rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-900/30 dark:bg-amber-900/10 text-amber-800 dark:text-amber-200 text-sm flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <span>{t('vault.expiredBanner').replace('{count}', String(expiringCount))}</span>
          </div>
        )}

        {readiness && (
          <Card className="mb-8">
            <CardHeader className="p-5 pb-3">
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" /> {t('rd.title')}
              </CardTitle>
              <CardDescription>{t('rd.score')}: {readiness.scorePercent}%</CardDescription>
            </CardHeader>
            <CardContent className="p-5 pt-0">
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                {t('rd.combined')}: {readiness.combinedScorePercent ?? readiness.scorePercent}%
              </p>
              <div className="w-full h-2 rounded-full bg-gray-100 dark:bg-white/10 mb-2">
                <div className="h-2 rounded-full bg-emerald-600" style={{ width: `${readiness.combinedScorePercent ?? readiness.scorePercent}%` }} />
              </div>
              {readiness.checklist && readiness.checklist.itemsTotal > 0 ? (
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
                  {t('rd.documents')} {readiness.scorePercent}% · {t('rd.checklist')}{' '}
                  {t('rd.checklistMeta')
                    .replace('{done}', String(readiness.checklist.itemsDone))
                    .replace('{total}', String(readiness.checklist.itemsTotal))
                    .replace('{reqDone}', String(readiness.checklist.requiredDone))
                    .replace('{reqTotal}', String(readiness.checklist.requiredTotal))}
                </p>
              ) : (
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
                  {t('rd.noChecklist')}{' '}
                  <button className="text-emerald-600 dark:text-emerald-400 hover:underline" onClick={() => navigate('/checklist')}>
                    {t('nav.checklist')}
                  </button>
                </p>
              )}
              {(readiness.checklist?.incompleteRequired ?? []).length > 0 && (
                <div className="mb-4">
                  <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2">{t('rd.stillMissing')}</p>
                  <ul className="space-y-1.5">
                    {(readiness.checklist.incompleteRequired as any[]).map((it: any) => (
                      <li key={it.itemId} className="flex items-center justify-between rounded-xl border border-gray-100 dark:border-white/10 px-3 py-2">
                        <span className="text-xs text-navy-900 dark:text-white">
                          {it.title}
                          {it.checklistTitle ? <span className="text-gray-400"> · {it.checklistTitle}</span> : null}
                        </span>
                        <button
                          className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline"
                          onClick={() => navigate('/checklist')}
                        >
                          {t('rd.openChecklist')}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {(readiness.items ?? []).map((item: any) => (
                  <div key={item.documentType} className="flex items-center justify-between rounded-xl border border-gray-100 dark:border-white/10 p-3">
                    <span className="text-xs font-medium text-navy-900 dark:text-white">
                      {TYPE_LABEL[item.documentType] ?? item.documentType}
                    </span>
                    <Badge variant={item.status === 'PRESENT' ? 'eligible' : item.status === 'EXPIRING_SOON' ? 'verification' : 'restriction'} className="text-[10px]">
                      {item.status.replace('_', ' ')}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        <Card className="mb-8">
          <CardHeader className="p-5 pb-3">
            <CardTitle>{t('vault.addTitle')}</CardTitle>
            <CardDescription>Images run through in-browser OCR; PDFs and text files can use their text layer or pasted OCR text.</CardDescription>
          </CardHeader>
          <CardContent className="p-5 pt-0">
            <form onSubmit={upload} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-gray-500 dark:text-gray-400">{t('vault.nameLabel')}</label>
                  <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. PAN card" required />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-gray-500 dark:text-gray-400">{t('vault.typeLabel')}</label>
                  <Select value={form.documentType} onChange={(e) => setForm({ ...form, documentType: e.target.value })}>
                    {DOCUMENT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </Select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-500 dark:text-gray-400">{t('vault.fileLabel')}</label>
                <Input type="file" accept="image/*,.pdf,.txt" onChange={(e) => onFile(e.target.files?.[0] ?? null)} aria-label="Document file" />
                {file && (
                  <p className="text-xs text-gray-500">{file.name} · {(file.size / 1024).toFixed(1)} KB</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button type="button" variant="outline" onClick={runOcr} disabled={!file || ocrRunning || !file.type.startsWith('image/')}>
                  <ScanText className="w-4 h-4 mr-1" />
                  {ocrRunning ? `${t('vault.scanning')} ${ocrProgress ?? 0}%` : t('vault.runOcr')}
                </Button>
                {file && !file.type.startsWith('image/') && (
                  <span className="text-xs text-gray-400">PDFs: paste OCR text below, or upload a photo/scan for OCR.</span>
                )}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-500 dark:text-gray-400">{t('vault.ocrLabel')}</label>
                <textarea
                  value={ocrText}
                  onChange={(e) => setOcrText(e.target.value)}
                  rows={5}
                  placeholder="OCR text appears here — review it before saving. Fields are extracted from this text on the server."
                  className="block w-full rounded-xl border border-gray-300 dark:border-white/20 bg-white dark:bg-navy-800 px-3 py-2.5 text-xs font-mono shadow-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-navy-900 dark:text-white dark:focus:ring-white"
                />
              </div>

              <Button type="submit" variant="emerald" disabled={saving}>
                <Upload className="w-4 h-4 mr-1" /> {saving ? 'Saving…' : t('vault.upload')}
              </Button>
            </form>
          </CardContent>
        </Card>

        {loading ? (
          <p className="text-sm text-gray-500">Loading documents…</p>
        ) : documents.length === 0 ? (
          <Card className="p-8 text-center text-sm text-gray-500 dark:text-gray-400">{t('vault.empty')}</Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {documents.map((doc) => {
              const fields = doc.extractedFields ?? {};
              const entries = Object.entries(fields).filter(([k, v]) => v && k !== 'confidence' && k !== 'matchedPatterns');
              return (
                <Card key={doc.id} className="p-5">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <h3 className="font-bold text-navy-900 dark:text-white">{doc.name}</h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {TYPE_LABEL[doc.documentType] ?? doc.documentType}
                        {doc.fileName ? ` · ${doc.fileName}` : ''}
                      </p>
                    </div>
                    <div className="flex gap-1">
                      <Badge variant={doc.status === 'EXTRACTED' || doc.status === 'VERIFIED' ? 'eligible' : doc.status === 'NEEDS_REVIEW' ? 'restriction' : 'insufficient'} className="text-[10px]">
                        {doc.status}
                      </Badge>
                      {doc.expiry?.label === 'EXPIRED' && <Badge variant="restriction" className="text-[10px]">Expired</Badge>}
                      {doc.expiry?.label === 'EXPIRING_SOON' && <Badge variant="verification" className="text-[10px]">Expires in {doc.expiry.daysRemaining}d</Badge>}
                    </div>
                  </div>

                  <p className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1 mb-3">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    {t('vault.countsToward')} {TYPE_CHECKLIST[doc.documentType] ?? 'Supporting document'}
                    {fields.confidence && typeof fields.confidence === 'string' && (
                      <span className="text-gray-400">· OCR confidence {fields.confidence}</span>
                    )}
                  </p>

                  {entries.length > 0 ? (
                    <dl className="space-y-1 mb-3">
                      {entries.map(([key, value]) => (
                        <div key={key} className="flex justify-between text-xs">
                          <dt className="text-gray-400">{FIELD_LABELS[key] ?? key}</dt>
                          <dd className="font-mono text-navy-900 dark:text-white">{String(value)}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <p className="text-xs text-gray-400 mb-3">No fields extracted yet — add OCR text from the upload form to autofill.</p>
                  )}

                  <div className="flex items-center justify-between">
                    <div className="flex gap-2">
                      {doc.hasContent && (
                        <Button variant="outline" size="sm" onClick={() => download(doc)}>
                          <Download className="w-3.5 h-3.5 mr-1" /> {t('vault.download')}
                        </Button>
                      )}
                      <Button variant="outline" size="sm" onClick={() => navigate('/checklist')}>
                        <ShieldCheck className="w-3.5 h-3.5 mr-1" /> Open checklist
                      </Button>
                    </div>
                    <button onClick={() => deleteDocument(doc.id)} className="text-gray-400 hover:text-red-500 transition-colors" aria-label={`Delete ${doc.name}`}>
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}

        <div className="mt-6 p-4 rounded-xl border border-blue-200 bg-blue-50 dark:border-blue-900/30 dark:bg-blue-900/10 text-xs text-blue-800 dark:text-blue-300 flex items-start gap-2">
          <ShieldCheck className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>OCR runs locally in your browser; extracted document numbers are masked or shown only to you. Confirm every suggested field before relying on it — OCR can misread characters.</span>
        </div>
      </div>
    </div>
  );
}
