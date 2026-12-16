import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Navbar } from '@/components/layout/Navbar';
import { COUNTRIES } from '@/lib/constants';
import { OUTCOME_LABEL, OUTCOME_VARIANT } from '@/lib/eligibility';
import type { RuleExplorerEntry } from '@/types';
import {
  Search,
  BookOpen,
  ExternalLink,
  Flag,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  X,
} from 'lucide-react';

interface ExplorerResponse {
  rules: RuleExplorerEntry[];
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
  categories: Array<{ id: string; name: string; slug: string }>;
}

const REPORT_REASONS = [
  { value: 'OUTDATED', label: 'Outdated rule' },
  { value: 'INCORRECT', label: 'Incorrect information' },
  { value: 'SOURCE_UNAVAILABLE', label: 'Source link unavailable' },
  { value: 'OTHER', label: 'Other' },
];

export default function RuleExplorer() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [searchDraft, setSearchDraft] = useState('');
  const [country, setCountry] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [offset, setOffset] = useState(0);
  const limit = 10;

  const [data, setData] = useState<ExplorerResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Report dialog state
  const [reportRule, setReportRule] = useState<RuleExplorerEntry | null>(null);
  const [reportReason, setReportReason] = useState('OUTDATED');
  const [reportDetails, setReportDetails] = useState('');
  const [reporting, setReporting] = useState(false);
  const [reportMessage, setReportMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const params = new URLSearchParams();
    params.set('limit', String(limit));
    params.set('offset', String(offset));
    if (query) params.set('q', query);
    if (country) params.set('jurisdiction', country);
    if (categoryId) params.set('categoryId', categoryId);

    api
      .get<ExplorerResponse>(`/rules/explorer?${params.toString()}`)
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Failed to load rules.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [query, country, categoryId, offset]);

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setOffset(0);
    setQuery(searchDraft);
  };

  const resetFilters = () => {
    setSearchDraft('');
    setQuery('');
    setCountry('');
    setCategoryId('');
    setOffset(0);
  };

  const openReport = (rule: RuleExplorerEntry) => {
    if (!user) {
      navigate('/login');
      return;
    }
    setReportRule(rule);
    setReportReason('OUTDATED');
    setReportDetails('');
    setReportMessage(null);
  };

  const submitReport = async () => {
    if (!reportRule) return;
    setReporting(true);
    try {
      await api.post(`/rules/${reportRule.id}/report`, {
        reason: reportReason,
        details: reportDetails || undefined,
      });
      setReportRule(null);
      setReportMessage('Thanks — your report was sent to the rule review queue.');
    } catch (err: any) {
      setReportMessage(err.message || 'Failed to submit report.');
    } finally {
      setReporting(false);
    }
  };

  const rules = data?.rules ?? [];

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-navy-900">
      <Navbar />
      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-navy-900 dark:text-white flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
            {t('page.rules')}
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            Browse the published rules behind eligibility verdicts, with sources and verification
            dates. If something looks outdated, flag it for review.
          </p>
        </div>

        {reportMessage && (
          <div className="mb-6 p-4 rounded-xl border border-emerald-200 bg-emerald-50 dark:border-emerald-900/30 dark:bg-emerald-900/20 text-emerald-800 dark:text-emerald-200 text-sm flex items-center justify-between">
            <span>{reportMessage}</span>
            <button onClick={() => setReportMessage(null)} aria-label="Dismiss">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Filters */}
        <Card className="mb-6">
          <CardContent className="p-5">
            <form onSubmit={submitSearch} className="flex flex-col lg:flex-row gap-3">
              <div className="flex-1 flex gap-2">
                <Input
                  placeholder="Search by rule ID, explanation, source..."
                  value={searchDraft}
                  onChange={(e) => setSearchDraft(e.target.value)}
                  aria-label="Search rules"
                />
                <Button type="submit" variant="navy">
                  <Search className="w-4 h-4" />
                </Button>
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <Select
                  value={country}
                  onChange={(e) => {
                    setCountry(e.target.value);
                    setOffset(0);
                  }}
                  aria-label="Country filter"
                  className="sm:w-48"
                >
                  <option value="">All countries</option>
                  {COUNTRIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
                <Select
                  value={categoryId}
                  onChange={(e) => {
                    setCategoryId(e.target.value);
                    setOffset(0);
                  }}
                  aria-label="Category filter"
                  className="sm:w-56"
                >
                  <option value="">All categories</option>
                  {(data?.categories ?? []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
                <Button type="button" variant="outline" onClick={resetFilters}>
                  Reset
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {error && (
          <div className="mb-6 p-4 rounded-xl border border-red-200 bg-red-50 dark:border-red-900/30 dark:bg-red-900/20 text-red-700 dark:text-red-300 text-sm">
            {error}
          </div>
        )}

        {/* Results */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="p-5">
                <div className="h-4 w-1/3 rounded skeleton mb-3" />
                <div className="h-3 w-2/3 rounded skeleton" />
              </Card>
            ))}
          </div>
        ) : rules.length === 0 ? (
          <Card className="p-10 text-center">
            <p className="text-sm text-navy-900 dark:text-white">No rules match your filters.</p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Try another country or category, or clear the search.
            </p>
          </Card>
        ) : (
          <div className="space-y-3">
            {rules.map((rule) => (
              <Card key={rule.id} className="p-5">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <span className="text-sm font-bold text-navy-900 dark:text-white">
                        {rule.ruleId}
                      </span>
                      <Badge variant={OUTCOME_VARIANT[rule.outcome] ?? 'insufficient'} className="text-[10px]">
                        {OUTCOME_LABEL[rule.outcome] ?? rule.outcome}
                      </Badge>
                      <Badge variant="outline" className="text-[10px]">
                        {rule.categoryName}
                      </Badge>
                      <Badge variant="outline" className="text-[10px]">
                        {rule.jurisdiction === '*' ? 'All countries' : rule.jurisdiction}
                      </Badge>
                      <Badge variant="outline" className="text-[10px]">
                        {rule.investorCategory === 'ANY' ? 'All investors' : rule.investorCategory}
                      </Badge>
                      <span className="text-[10px] text-gray-400">v{rule.version}</span>
                    </div>
                    <p className="text-sm text-gray-600 dark:text-gray-300">{rule.explanation}</p>
                    {rule.conditionsDetail && (
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                        <span className="font-medium">Conditions:</span> {rule.conditionsDetail}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-3 mt-3 text-[11px] text-gray-500 dark:text-gray-400">
                      {rule.sourceName && (
                        <span className="flex items-center gap-1">
                          <ShieldCheck className="w-3 h-3" /> {rule.sourceName}
                        </span>
                      )}
                      <span>
                        {rule.lastVerified
                          ? `Verified ${new Date(rule.lastVerified).toLocaleDateString()}`
                          : 'Not verified'}
                      </span>
                      {rule.status === 'PUBLISHED' ? (
                        <span className="text-emerald-600 dark:text-emerald-400">Published</span>
                      ) : (
                        <span>{rule.status}</span>
                      )}
                    </div>
                  </div>
                  <div className="flex md:flex-col gap-2 flex-shrink-0">
                    {rule.sourceUrl && (
                      <a
                        href={rule.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 hover:underline px-2 py-1"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> Source
                      </a>
                    )}
                    <button
                      onClick={() => openReport(rule)}
                      className="inline-flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400 hover:text-amber-600 dark:hover:text-amber-400 px-2 py-1 transition-colors"
                    >
                      <Flag className="w-3.5 h-3.5" /> Report outdated
                    </button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}

        {/* Pagination */}
        {data && data.total > limit && (
          <div className="flex items-center justify-between mt-6 text-sm text-gray-500 dark:text-gray-400">
            <span>
              Showing {data.offset + 1}–{Math.min(data.offset + limit, data.total)} of {data.total}
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={offset === 0}
                onClick={() => setOffset(Math.max(0, offset - limit))}
              >
                <ChevronLeft className="w-4 h-4 mr-1" /> Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={!data.hasMore}
                onClick={() => setOffset(offset + limit)}
              >
                Next <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Report dialog */}
      {reportRule && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-navy-800 border border-gray-200 dark:border-white/10 shadow-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-navy-900 dark:text-white">Report rule {reportRule.ruleId}</h2>
              <button onClick={() => setReportRule(null)} aria-label="Close">
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-sm font-medium text-navy-900 dark:text-white">Reason</label>
                <Select value={reportReason} onChange={(e) => setReportReason(e.target.value)}>
                  {REPORT_REASONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium text-navy-900 dark:text-white">
                  Details (optional)
                </label>
                <textarea
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  rows={3}
                  placeholder="What looks wrong or outdated?"
                  className="block w-full rounded-xl border border-gray-300 dark:border-white/20 bg-white dark:bg-navy-800 px-3 py-2.5 text-sm shadow-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-navy-900 dark:text-white dark:focus:ring-white"
                />
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Reports go to the admin review queue. We never change a rule without re-verifying
                its source.
              </p>
              <div className="flex justify-end gap-2 pt-1">
                <Button variant="outline" onClick={() => setReportRule(null)}>
                  Cancel
                </Button>
                <Button variant="emerald" onClick={submitReport} disabled={reporting}>
                  {reporting ? 'Submitting...' : 'Submit report'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
