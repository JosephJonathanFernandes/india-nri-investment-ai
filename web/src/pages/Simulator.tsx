import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Navbar } from '@/components/layout/Navbar';
import { COUNTRIES, RESIDENCY_STATUSES, REPATRIATION_OPTIONS } from '@/lib/constants';
import { OUTCOME_LABEL, OUTCOME_VARIANT, MISSING_INPUT_INFO } from '@/lib/eligibility';
import { Plus, Trash2, Play, GitCompare, AlertTriangle, HelpCircle } from 'lucide-react';

interface Scenario {
  id: number;
  label: string;
  country: string;
  residency: string;
  repatriation: string;
}

let nextScenarioId = 3;

export default function Simulator() {
  const { profile, user } = useAuth();
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const prefill = {
    label: searchParams.get('label') || '',
    country: searchParams.get('country') || '',
    residency: searchParams.get('residency') || '',
  };
  const hasPrefill = !!(prefill.country || prefill.residency);
  const [categories, setCategories] = useState<string[]>([]);
  const [category, setCategory] = useState(searchParams.get('category') || 'Indian Mutual Funds');
  const [asOf, setAsOf] = useState('');
  const [scenarios, setScenarios] = useState<Scenario[]>([
    {
      id: 1,
      label: prefill.label || 'Current profile',
      country: prefill.country || profile?.countryOfResidence || 'United States',
      residency: prefill.residency || profile?.residencyStatus || 'NRI',
      repatriation: '',
    },
    { id: 2, label: 'Alternative', country: 'United Arab Emirates', residency: 'NRI', repatriation: '' },
  ]);
  const [results, setResults] = useState<any[] | null>(null);
  const [evaluatedAt, setEvaluatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<{ categories: Array<{ name: string }> }>('/investments/categories')
      .then((res) => setCategories((res.categories ?? []).map((c) => c.name)))
      .catch(() => {});
  }, []);

  // Once the profile loads, reflect it in the first scenario if untouched
  // (and no family-profile deep link prefilled it).
  useEffect(() => {
    if (!profile?.countryOfResidence || hasPrefill) return;
    setScenarios((prev) =>
      prev.map((s) =>
        s.id === 1 && s.country === 'United States' && s.residency === 'NRI'
          ? { ...s, country: profile.countryOfResidence, residency: profile.residencyStatus }
          : s
      )
    );
  }, [profile?.countryOfResidence, profile?.residencyStatus]);

  const updateScenario = (id: number, patch: Partial<Scenario>) => {
    setScenarios((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const addScenario = () => {
    if (scenarios.length >= 4) return;
    setScenarios((prev) => [
      ...prev,
      { id: nextScenarioId++, label: `Scenario ${prev.length + 1}`, country: 'United Kingdom', residency: 'OCI', repatriation: '' },
    ]);
  };

  const removeScenario = (id: number) => {
    if (scenarios.length <= 1) return;
    setScenarios((prev) => prev.filter((s) => s.id !== id));
  };

  const run = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await api.post<{ scenarios: any[]; evaluatedAt: string }>(
        '/eligibility/simulate',
        {
          category,
          lang: language,
          asOf: asOf || undefined,
          scenarios: scenarios.map((s) => ({
            label: s.label,
            countryOfResidence: s.country,
            residencyStatus: s.residency,
            repatriationPreference: s.repatriation || undefined,
          })),
        }
      );
      setResults(res.scenarios ?? []);
      setEvaluatedAt(res.evaluatedAt ?? null);
    } catch (err: any) {
      setError(err.message || 'Simulation failed.');
    } finally {
      setLoading(false);
    }
  };

  const distinctOutcomes = results ? [...new Set(results.map((r) => r.overallOutcome))] : [];

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-navy-900">
      <Navbar />
      <div className="container mx-auto px-4 py-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
          <div>
            <h1 className="text-2xl font-bold text-navy-900 dark:text-white flex items-center gap-2">
              <GitCompare className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
              {t('page.simulator')}
            </h1>
            <p className="text-gray-600 dark:text-gray-400">
              {t('sim.subtitle')}
            </p>
          </div>
        </div>

        {!user && (
          <Card className="border-amber-200 bg-amber-50 dark:border-amber-900/20 dark:bg-amber-900/10 mb-6">
            <CardContent className="p-5 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <h3 className="font-semibold text-amber-900 dark:text-amber-100">
                  You can simulate without an account
                </h3>
                <p className="text-sm text-amber-800 dark:text-amber-200 mt-1">
                  Sign in to personalize scenarios with your saved profile.
                </p>
              </div>
              <Button variant="emerald" size="sm" onClick={() => navigate('/login')}>
                Sign in
              </Button>
            </CardContent>
          </Card>
        )}

        <Card className="mb-8">
          <CardHeader className="p-5 pb-3">
            <CardTitle>{t('sim.configure')}</CardTitle>
            <CardDescription>
              Pick one investment category and up to four profiles to compare.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-5 pt-0 space-y-5">
            <div className="max-w-md space-y-2">
              <label className="text-sm font-medium text-navy-900 dark:text-white">
                {t('eligibility.category')}
              </label>
              <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                {(categories.length > 0
                  ? categories
                  : ['Indian Mutual Funds', 'Listed Indian Equities', 'Fixed Deposits', 'Real Estate']
                ).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </div>
            <div className="max-w-md space-y-2">
              <label className="text-sm font-medium text-navy-900 dark:text-white">
                {t('tm.evaluateAsOf')}
              </label>
              <Input type="date" value={asOf} onChange={(e) => setAsOf(e.target.value)} aria-label={t('tm.evaluateAsOf')} />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {scenarios.map((s) => (
                <div
                  key={s.id}
                  className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-navy-800 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <Input
                      value={s.label}
                      onChange={(e) => updateScenario(s.id, { label: e.target.value })}
                      className="h-8 text-sm font-semibold max-w-[60%]"
                      aria-label="Scenario label"
                    />
                    {scenarios.length > 1 && (
                      <button
                        onClick={() => removeScenario(s.id)}
                        className="text-gray-400 hover:text-red-500 transition-colors"
                        aria-label="Remove scenario"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-gray-500 dark:text-gray-400">
                      {t('sim.countryLabel')}
                    </label>
                    <Select
                      value={s.country}
                      onChange={(e) => updateScenario(s.id, { country: e.target.value })}
                    >
                      {COUNTRIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-gray-500 dark:text-gray-400">
                      {t('sim.residencyLabel')}
                    </label>
                    <Select
                      value={s.residency}
                      onChange={(e) => updateScenario(s.id, { residency: e.target.value })}
                    >
                      {RESIDENCY_STATUSES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-gray-500 dark:text-gray-400">
                      {t('sim.repatriationLabel')}
                    </label>
                    <Select
                      value={s.repatriation}
                      onChange={(e) => updateScenario(s.id, { repatriation: e.target.value })}
                    >
                      <option value="">Not specified</option>
                      {REPATRIATION_OPTIONS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-3">
              <Button
                variant="outline"
                onClick={addScenario}
                disabled={scenarios.length >= 4}
                type="button"
              >
                <Plus className="w-4 h-4 mr-1" /> {t('sim.addScenario')}
              </Button>
              <Button variant="emerald" onClick={run} disabled={loading}>
                <Play className="w-4 h-4 mr-1" /> {loading ? t('sim.running') : t('sim.run')}
              </Button>
            </div>

            {error && (
              <div className="p-3 rounded-xl border border-red-200 bg-red-50 dark:border-red-900/30 dark:bg-red-900/20 text-red-700 dark:text-red-300 text-sm">
                {error}
              </div>
            )}
          </CardContent>
        </Card>

        {results && (
          <div className="space-y-4">
            {distinctOutcomes.length > 1 ? (
              <div className="p-4 rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-900/30 dark:bg-amber-900/10 text-amber-800 dark:text-amber-200 text-sm flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span>
                  <strong>{t('sim.diverge')}</strong> these scenarios produce different overall
                  outcomes ({distinctOutcomes.map((o) => OUTCOME_LABEL[o] ?? o).join(' vs ')}).
                  Review each column before deciding.
                </span>
              </div>
            ) : (
              <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50 dark:border-emerald-900/30 dark:bg-emerald-900/10 text-emerald-800 dark:text-emerald-200 text-sm">
                {t('sim.sameOutcome')}{' '}
                <strong>{OUTCOME_LABEL[distinctOutcomes[0]] ?? distinctOutcomes[0]}</strong>.
              </div>
            )}

            <div
              className={`grid grid-cols-1 md:grid-cols-2 gap-4 ${
                results.length >= 4
                  ? 'xl:grid-cols-4'
                  : results.length === 3
                    ? 'xl:grid-cols-3'
                    : ''
              }`}
            >
              {results.map((r, i) => (
                <Card key={i} className="p-5 flex flex-col">
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div>
                      <h3 className="font-semibold text-navy-900 dark:text-white">{r.label}</h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                        {r.input.countryOfResidence} · {r.input.residencyStatus}
                        {r.input.repatriationPreference ? ' · repatriation stated' : ''}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <Badge variant={OUTCOME_VARIANT[r.overallOutcome] ?? 'insufficient'}>
                        {r.overallLabel ?? OUTCOME_LABEL[r.overallOutcome] ?? r.overallOutcome}
                      </Badge>
                      {r.mode && r.mode !== 'current' && (
                        <Badge variant="illustrative" className="text-[10px]">
                          {r.mode === 'historical' ? t('tm.historical') : t('tm.projected')}
                          {r.asOf ? ` · ${new Date(r.asOf).toLocaleDateString()}` : ''}
                        </Badge>
                      )}
                    </div>
                  </div>

                  <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">{r.summary}</p>

                  <div className="flex flex-wrap gap-2 text-[11px] text-gray-500 dark:text-gray-400 mb-3">
                    <span>{r.rulesConsidered} rules considered</span>
                    <span>·</span>
                    <span>{r.results.length} matched</span>
                    {r.conflicts?.length > 0 && (
                      <>
                        <span>·</span>
                        <span className="text-amber-600 dark:text-amber-400">
                          {r.conflicts.length} conflicting
                        </span>
                      </>
                    )}
                  </div>

                  {r.conflicts?.length > 0 && (
                    <div className="mb-3 rounded-lg border border-amber-200 dark:border-amber-900/30 bg-amber-50 dark:bg-amber-900/10 p-2.5">
                      <p className="text-[10px] uppercase tracking-wider text-amber-700 dark:text-amber-400 mb-1 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" /> Conflicting rules
                      </p>
                      {r.conflicts.map((c: any) => (
                        <p key={c.outcome} className="text-xs text-amber-800 dark:text-amber-200">
                          {OUTCOME_LABEL[c.outcome] ?? c.outcome}: {c.ruleIds.join(', ')}
                        </p>
                      ))}
                    </div>
                  )}

                  {r.missingInputs?.length > 0 && (
                    <div className="mb-3 rounded-lg border border-blue-200 dark:border-blue-900/30 bg-blue-50 dark:bg-blue-900/10 p-2.5">
                      <p className="text-[10px] uppercase tracking-wider text-blue-700 dark:text-blue-400 mb-1 flex items-center gap-1">
                        <HelpCircle className="w-3 h-3" /> Missing inputs
                      </p>
                      {r.missingInputs.map((m: string) => (
                        <p key={m} className="text-xs text-blue-800 dark:text-blue-300">
                          {MISSING_INPUT_INFO[m]?.label ?? m}
                        </p>
                      ))}
                    </div>
                  )}

                  <div className="space-y-2 mt-auto">
                    {r.results.map((rule: any, j: number) => (
                      <div
                        key={`${rule.ruleId}-${j}`}
                        className="rounded-lg border border-gray-100 dark:border-white/10 bg-gray-50 dark:bg-white/5 p-2.5"
                      >
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[11px] font-semibold text-navy-900 dark:text-white">
                            {rule.ruleId}
                          </span>
                          <Badge
                            variant={OUTCOME_VARIANT[rule.outcome] ?? 'insufficient'}
                            className="text-[10px]"
                          >
                            {OUTCOME_LABEL[rule.outcome] ?? rule.outcome}
                          </Badge>
                        </div>
                        <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1 line-clamp-2">
                          {rule.explanation}
                        </p>
                      </div>
                    ))}
                  </div>
                </Card>
              ))}
            </div>

            {evaluatedAt && (
              <p className="text-xs text-gray-400 text-center">
                Simulated {new Date(evaluatedAt).toLocaleString()} · deterministic rules engine,
                no AI guesswork.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
