import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Navbar } from '@/components/layout/Navbar';
import { COUNTRIES, RESIDENCY_STATUSES } from '@/lib/constants';
import { Users, Plus, Trash2, GitCompare, ShieldAlert } from 'lucide-react';

const RELATIONSHIPS = ['Spouse', 'Parent', 'Child', 'Sibling', 'Other'];

const EMPTY_FORM = {
  name: '',
  relationship: 'Spouse',
  countryOfResidence: 'United States',
  residencyStatus: 'NRI',
  dateOfBirth: '',
  notes: '',
};

export default function Family() {
  const { isAuthenticated } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [profiles, setProfiles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!isAuthenticated) { setLoading(false); return; }
    try {
      const res = await api.get<{ profiles: any[] }>('/family');
      setProfiles(res.profiles ?? []);
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Failed to load family profiles.');
    } finally { setLoading(false); }
  }, [isAuthenticated]);

  useEffect(() => { load(); }, [load]);

  const createProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/family', {
        ...form,
        dateOfBirth: form.dateOfBirth || undefined,
        notes: form.notes || undefined,
      });
      setForm({ ...EMPTY_FORM });
      await load();
    } catch (err: any) {
      setError(err.message || 'Failed to add family profile.');
    } finally { setSaving(false); }
  };

  const deleteProfile = async (id: string) => {
    try {
      await api.del(`/family/${id}`);
      setProfiles((prev) => prev.filter((p) => p.id !== id));
    } catch (err: any) {
      setError(err.message || 'Failed to delete profile.');
    }
  };

  const simulate = (p: any) => {
    const params = new URLSearchParams({
      label: p.name,
      country: p.countryOfResidence,
      residency: p.residencyStatus,
    });
    navigate(`/simulator?${params.toString()}`);
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-navy-900">
        <Navbar />
        <div className="container mx-auto px-4 py-20 text-center">
          <Card className="max-w-md mx-auto"><CardContent className="p-8">
            <Users className="w-10 h-10 text-emerald-600 mx-auto mb-4" />
            <h1 className="text-xl font-bold text-navy-900 dark:text-white mb-2">{t('page.family')}</h1>
            <p className="text-sm text-gray-500 mb-6">Sign in to keep eligibility profiles for your spouse, parents or children.</p>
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
            <Users className="w-6 h-6 text-emerald-600 dark:text-emerald-400" /> {t('page.family')}
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            Keep a separate eligibility profile for each family member, then jump straight into a side-by-side scenario comparison.
          </p>
        </div>

        {error && <div className="mb-6 p-4 rounded-xl border border-red-200 bg-red-50 dark:border-red-900/30 dark:bg-red-900/20 text-red-700 dark:text-red-300 text-sm">{error}</div>}

        <Card className="mb-8">
          <CardHeader className="p-5 pb-3"><CardTitle>Add a family member</CardTitle></CardHeader>
          <CardContent className="p-5 pt-0">
            <form onSubmit={createProfile} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-500 dark:text-gray-400">Name</label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Anita Sharma" required />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-500 dark:text-gray-400">Relationship</label>
                <Select value={form.relationship} onChange={(e) => setForm({ ...form, relationship: e.target.value })}>
                  {RELATIONSHIPS.map((r) => <option key={r} value={r}>{r}</option>)}
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-500 dark:text-gray-400">Country of residence</label>
                <Select value={form.countryOfResidence} onChange={(e) => setForm({ ...form, countryOfResidence: e.target.value })}>
                  {COUNTRIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-500 dark:text-gray-400">Residency status</label>
                <Select value={form.residencyStatus} onChange={(e) => setForm({ ...form, residencyStatus: e.target.value })}>
                  {RESIDENCY_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-500 dark:text-gray-400">Date of birth (optional)</label>
                <Input type="date" value={form.dateOfBirth} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-500 dark:text-gray-400">Notes (optional)</label>
                <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="e.g. OCI via spouse" />
              </div>
              <div><Button type="submit" variant="emerald" disabled={saving}><Plus className="w-4 h-4 mr-1" /> {saving ? 'Adding…' : 'Add profile'}</Button></div>
            </form>
          </CardContent>
        </Card>

        {loading ? (
          <p className="text-sm text-gray-500">Loading family profiles…</p>
        ) : profiles.length === 0 ? (
          <Card className="p-8 text-center text-sm text-gray-500 dark:text-gray-400">No family profiles yet.</Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {profiles.map((p) => (
              <Card key={p.id} className="p-5">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <h3 className="font-bold text-navy-900 dark:text-white">{p.name}</h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {p.relationship} · {p.countryOfResidence} · {p.residencyStatus}
                    </p>
                  </div>
                  <Badge variant="outline" className="text-[10px]">{p.residencyStatus}</Badge>
                </div>
                {p.dateOfBirth && <p className="text-xs text-gray-400 mb-1">Born {new Date(p.dateOfBirth).toLocaleDateString()}</p>}
                {p.notes && <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">{p.notes}</p>}
                <div className="flex items-center justify-between mt-3">
                  <Button variant="outline" size="sm" onClick={() => simulate(p)}>
                    <GitCompare className="w-3.5 h-3.5 mr-1" /> Compare in simulator
                  </Button>
                  <button onClick={() => deleteProfile(p.id)} className="text-gray-400 hover:text-red-500 transition-colors" aria-label={`Delete ${p.name}`}>
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </Card>
            ))}
          </div>
        )}

        <div className="mt-6 p-4 rounded-xl border border-blue-200 bg-blue-50 dark:border-blue-900/30 dark:bg-blue-900/10 text-xs text-blue-800 dark:text-blue-300 flex items-start gap-2">
          <ShieldAlert className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>Family profiles hold eligibility facts only (residence and status) — no credentials or documents. A member’s own investing still happens under their own account and KYC.</span>
        </div>
      </div>
    </div>
  );
}
