import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Navbar } from '@/components/layout/Navbar';
import { Target, Plus, Trash2, TrendingUp, CalendarClock, AlertTriangle, CheckCircle2 } from 'lucide-react';

function formatInr(v: number | undefined | null): string {
  if (v === undefined || v === null) return '—';
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(v);
}

const EMPTY_FORM = {
  name: '',
  targetAmount: '',
  currentAmount: '',
  monthlyContribution: '',
  expectedReturnPct: '12',
  targetDate: '',
};

export default function Goals() {
  const { isAuthenticated } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [goals, setGoals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!isAuthenticated) { setLoading(false); return; }
    try {
      const res = await api.get<{ goals: any[] }>('/goals');
      setGoals(res.goals ?? []);
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Failed to load goals.');
    } finally { setLoading(false); }
  }, [isAuthenticated]);

  useEffect(() => { load(); }, [load]);

  const createGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/goals', {
        name: form.name,
        targetAmount: Number(form.targetAmount || 0),
        currentAmount: Number(form.currentAmount || 0),
        monthlyContribution: Number(form.monthlyContribution || 0),
        expectedReturnPct: Number(form.expectedReturnPct || 12),
        targetDate: form.targetDate,
      });
      setForm({ ...EMPTY_FORM });
      await load();
    } catch (err: any) {
      setError(err.message || 'Failed to create goal.');
    } finally { setSaving(false); }
  };

  const deleteGoal = async (id: string) => {
    try {
      await api.del(`/goals/${id}`);
      setGoals((prev) => prev.filter((g) => g.id !== id));
    } catch (err: any) {
      setError(err.message || 'Failed to delete goal.');
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-navy-900">
        <Navbar />
        <div className="container mx-auto px-4 py-20 text-center">
          <Card className="max-w-md mx-auto"><CardContent className="p-8">
            <Target className="w-10 h-10 text-emerald-600 mx-auto mb-4" />
            <h1 className="text-xl font-bold text-navy-900 dark:text-white mb-2">{t('page.goals')}</h1>
            <p className="text-sm text-gray-500 mb-6">Sign in to set a target and see the monthly saving it takes to get there.</p>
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
            <Target className="w-6 h-6 text-emerald-600 dark:text-emerald-400" /> {t('page.goals')}
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            Set a target corpus and date; we work out the monthly contribution it needs at your assumed return, and preview eligibility for fitting categories.
          </p>
        </div>

        {error && <div className="mb-6 p-4 rounded-xl border border-red-200 bg-red-50 dark:border-red-900/30 dark:bg-red-900/20 text-red-700 dark:text-red-300 text-sm">{error}</div>}

        <Card className="mb-8">
          <CardHeader className="p-5 pb-3"><CardTitle>New goal</CardTitle></CardHeader>
          <CardContent className="p-5 pt-0">
            <form onSubmit={createGoal} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-500 dark:text-gray-400">Goal name</label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Retirement corpus" required />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-500 dark:text-gray-400">Target amount (INR)</label>
                <Input type="number" min="1" step="any" value={form.targetAmount} onChange={(e) => setForm({ ...form, targetAmount: e.target.value })} required />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-500 dark:text-gray-400">Target date</label>
                <Input type="date" value={form.targetDate} onChange={(e) => setForm({ ...form, targetDate: e.target.value })} required />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-500 dark:text-gray-400">Already saved (INR)</label>
                <Input type="number" min="0" step="any" value={form.currentAmount} onChange={(e) => setForm({ ...form, currentAmount: e.target.value })} />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-500 dark:text-gray-400">Monthly contribution (INR)</label>
                <Input type="number" min="0" step="any" value={form.monthlyContribution} onChange={(e) => setForm({ ...form, monthlyContribution: e.target.value })} placeholder="Leave 0 to see the required amount" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-500 dark:text-gray-400">Assumed return (% p.a.)</label>
                <Input type="number" min="0" max="40" step="any" value={form.expectedReturnPct} onChange={(e) => setForm({ ...form, expectedReturnPct: e.target.value })} />
              </div>
              <div><Button type="submit" variant="emerald" disabled={saving}><Plus className="w-4 h-4 mr-1" /> {saving ? 'Creating…' : 'Create goal'}</Button></div>
            </form>
          </CardContent>
        </Card>

        {loading ? (
          <p className="text-sm text-gray-500">Loading goals…</p>
        ) : goals.length === 0 ? (
          <Card className="p-8 text-center text-sm text-gray-500 dark:text-gray-400">No goals yet. Create your first one above.</Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {goals.map((goal) => {
              const p = goal.projection ?? {};
              return (
                <Card key={goal.id} className="p-5">
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div>
                      <h3 className="font-bold text-navy-900 dark:text-white">{goal.name}</h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1 mt-0.5">
                        <CalendarClock className="w-3.5 h-3.5" />
                        {goal.targetDate ? new Date(goal.targetDate).toLocaleDateString() : '—'}
                        {p.yearsRemaining !== undefined && ` · ${p.yearsRemaining} year(s) to go`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={p.onTrack ? 'eligible' : 'restriction'}>
                        {p.onTrack ? 'On track' : 'Needs more'}
                      </Badge>
                      <button onClick={() => deleteGoal(goal.id)} className="text-gray-400 hover:text-red-500 transition-colors" aria-label={`Delete ${goal.name}`}>
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mb-3">
                    <div className="flex justify-between text-[11px] text-gray-500 dark:text-gray-400 mb-1">
                      <span>Progress {p.progressPercent ?? 0}%</span>
                      <span>{formatInr(goal.currentAmount)} of {formatInr(goal.targetAmount)}</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-gray-100 dark:bg-white/10 overflow-hidden">
                      <div className="h-full rounded-full bg-emerald-600" style={{ width: `${Math.min(100, p.progressPercent ?? 0)}%` }} />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs mb-3">
                    <div className="rounded-lg bg-gray-50 dark:bg-white/5 p-2.5">
                      <p className="text-gray-400">Projected corpus</p>
                      <p className="font-bold text-navy-900 dark:text-white">{formatInr(p.projectedCorpus)}</p>
                    </div>
                    <div className="rounded-lg bg-gray-50 dark:bg-white/5 p-2.5">
                      <p className="text-gray-400">Required / month</p>
                      <p className="font-bold text-navy-900 dark:text-white">{formatInr(p.requiredMonthlyContribution)}</p>
                    </div>
                    <div className="rounded-lg bg-gray-50 dark:bg-white/5 p-2.5">
                      <p className="text-gray-400">You contribute</p>
                      <p className="font-bold text-navy-900 dark:text-white">{formatInr(goal.monthlyContribution)}</p>
                    </div>
                    <div className="rounded-lg bg-gray-50 dark:bg-white/5 p-2.5">
                      <p className="text-gray-400">Shortfall</p>
                      <p className="font-bold text-navy-900 dark:text-white">{formatInr(p.shortfall)}</p>
                    </div>
                  </div>

                  {p.suggestion && <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">{p.suggestion}</p>}

                  {goal.eligibilityPreview?.length > 0 && (
                    <div className="border-t border-gray-100 dark:border-white/10 pt-3">
                      <p className="text-[11px] uppercase tracking-wider text-gray-400 mb-1.5 flex items-center gap-1">
                        <TrendingUp className="w-3.5 h-3.5" /> Eligibility preview ({goal.suggestedCategories?.join(', ')})
                      </p>
                      <div className="space-y-1">
                        {goal.eligibilityPreview.map((e: any) => (
                          <div key={e.category} className="flex items-center justify-between text-xs">
                            <span className="text-gray-600 dark:text-gray-300">{e.category}</span>
                            <Badge variant={e.outcome === 'POTENTIALLY_ELIGIBLE' ? 'eligible' : e.outcome === 'POTENTIAL_RESTRICTION' ? 'restriction' : 'verification'} className="text-[10px]">{e.label}</Badge>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}

        <div className="mt-6 p-4 rounded-xl border border-blue-200 bg-blue-50 dark:border-blue-900/30 dark:bg-blue-900/10 text-xs text-blue-800 dark:text-blue-300 flex items-start gap-2">
          {goals.some((g) => g.projection?.onTrack) ? <CheckCircle2 className="w-4 h-4 flex-shrink-0" /> : <AlertTriangle className="w-4 h-4 flex-shrink-0" />}
          <span>Projections assume a steady return and end-of-month contributions. They are planning aids, not forecasts or advice.</span>
        </div>
      </div>
    </div>
  );
}
