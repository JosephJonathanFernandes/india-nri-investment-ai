import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Navbar } from '@/components/layout/Navbar';
import {
  PieChart,
  Plus,
  Trash2,
  Upload,
  Download,
  Save,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
} from 'lucide-react';

const ASSET_TYPES = [
  { value: 'EQUITY_MF', label: 'Equity mutual fund' },
  { value: 'LISTED_EQUITY', label: 'Listed equity' },
  { value: 'DEBT_MF', label: 'Debt mutual fund' },
  { value: 'PROPERTY', label: 'Property' },
  { value: 'FIXED_DEPOSIT', label: 'Fixed deposit' },
  { value: 'GOLD', label: 'Gold' },
  { value: 'OTHER', label: 'Other' },
];

const ACCOUNT_TYPES = ['NRE', 'NRO', 'DEMAT', 'OTHER'];

const ASSET_LABEL: Record<string, string> = Object.fromEntries(
  ASSET_TYPES.map((a) => [a.value, a.label])
);

function formatInr(v: number | undefined | null): string {
  if (v === undefined || v === null) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(v);
}

const EMPTY_FORM = {
  name: '',
  symbol: '',
  assetType: 'EQUITY_MF',
  units: '',
  avgCost: '',
  currentPrice: '',
  accountType: 'NRO',
  purchaseDate: '',
};

export default function Portfolio() {
  const { isAuthenticated } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [holdings, setHoldings] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);

  const [csv, setCsv] = useState('');
  const [importing, setImporting] = useState(false);
  const [importErrors, setImportErrors] = useState<Array<{ row: number; message: string }>>([]);
  const [importMessage, setImportMessage] = useState<string | null>(null);

  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.get<{ holdings: any[]; summary: any }>('/portfolio');
      setHoldings(res.holdings ?? []);
      setSummary(res.summary ?? null);
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Failed to load portfolio.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    load();
  }, [load]);

  const addHolding = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/portfolio/holdings', {
        name: form.name,
        symbol: form.symbol || undefined,
        assetType: form.assetType,
        units: Number(form.units || 0),
        avgCost: Number(form.avgCost || 0),
        currentPrice: form.currentPrice ? Number(form.currentPrice) : undefined,
        accountType: form.accountType,
        purchaseDate: form.purchaseDate || undefined,
      });
      setForm({ ...EMPTY_FORM });
      await load();
    } catch (err: any) {
      setError(err.message || 'Failed to add holding.');
    } finally {
      setSaving(false);
    }
  };

  const deleteHolding = async (id: string) => {
    try {
      await api.del(`/portfolio/holdings/${id}`);
      setHoldings((prev) => prev.filter((h) => h.id !== id));
      await load();
    } catch (err: any) {
      setError(err.message || 'Failed to delete holding.');
    }
  };

  const savePrice = async (id: string) => {
    const draft = priceDrafts[id];
    if (draft === undefined || draft === '') return;
    try {
      await api.put(`/portfolio/holdings/${id}`, { currentPrice: Number(draft) });
      setPriceDrafts((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      await load();
    } catch (err: any) {
      setError(err.message || 'Failed to update price.');
    }
  };

  const importCsv = async () => {
    setImporting(true);
    setImportErrors([]);
    setImportMessage(null);
    try {
      const res = await api.post<{ imported: number; errors: any[] }>('/portfolio/import', {
        csv,
      });
      setImportErrors(res.errors ?? []);
      setImportMessage(
        `Imported ${res.imported} holding${res.imported === 1 ? '' : 's'}${
          res.errors?.length ? ` with ${res.errors.length} row error(s).` : '.'
        }`
      );
      setCsv('');
      await load();
    } catch (err: any) {
      setError(err.message || 'Import failed.');
    } finally {
      setImporting(false);
    }
  };

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setCsv(String(reader.result ?? ''));
    reader.readAsText(file);
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-navy-900">
        <Navbar />
        <div className="container mx-auto px-4 py-20 text-center">
          <Card className="max-w-md mx-auto">
            <CardContent className="p-8">
              <PieChart className="w-10 h-10 text-emerald-600 dark:text-emerald-400 mx-auto mb-4" />
              <h1 className="text-xl font-bold text-navy-900 dark:text-white mb-2">
                {t('page.portfolio')}
              </h1>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                Sign in to import your holdings, track allocation and see a money-weighted return.
              </p>
              <Button variant="emerald" className="w-full" onClick={() => navigate('/login')}>
                Sign in
              </Button>
            </CardContent>
          </Card>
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
            <PieChart className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
            {t('page.portfolio')}
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            Import holdings from a broker CSV, track allocation across asset and account types, and
            estimate a money-weighted return (XIRR). Prices are yours to supply.
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-xl border border-red-200 bg-red-50 dark:border-red-900/30 dark:bg-red-900/20 text-red-700 dark:text-red-300 text-sm">
            {error}
          </div>
        )}

        {/* Summary */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {[
            { label: 'Portfolio value', value: formatInr(summary?.totalValue) },
            { label: 'Invested', value: formatInr(summary?.totalInvested) },
            {
              label: 'Unrealized gain',
              value: `${formatInr(summary?.unrealizedGain)}${
                summary?.unrealizedGainPercent !== null && summary?.unrealizedGainPercent !== undefined
                  ? ` (${summary.unrealizedGainPercent}%)`
                  : ''
              }`,
              highlight: (summary?.unrealizedGain ?? 0) >= 0,
            },
            {
              label: 'XIRR',
              value:
                summary?.xirrPercent !== null && summary?.xirrPercent !== undefined
                  ? `${summary.xirrPercent}%`
                  : '—',
            },
          ].map((metric) => (
            <Card key={metric.label} className="p-4">
              <p className="text-[10px] uppercase tracking-wider text-gray-500 dark:text-gray-400">
                {metric.label}
              </p>
              <p
                className={`text-lg font-bold mt-1 ${
                  metric.highlight === undefined
                    ? 'text-navy-900 dark:text-white'
                    : metric.highlight
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-red-500'
                }`}
              >
                {metric.value}
              </p>
            </Card>
          ))}
        </div>

        {summary?.xirrNote && (
          <p className="text-xs text-gray-500 dark:text-gray-400 -mt-6 mb-6">{summary.xirrNote}</p>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-8">
            {/* Holdings */}
            <Card>
              <CardHeader className="p-5 pb-3">
                <CardTitle>Holdings ({holdings.length})</CardTitle>
                <CardDescription>
                  Update a market price inline and save; totals recompute automatically.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-5 pt-0">
                {loading ? (
                  <p className="text-sm text-gray-500 dark:text-gray-400">Loading...</p>
                ) : holdings.length === 0 ? (
                  <p className="text-sm text-gray-500 dark:text-gray-400 py-4">
                    No holdings yet. Add one below or import a CSV.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-[11px] uppercase tracking-wider text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-white/10">
                          <th className="py-2 pr-3">Holding</th>
                          <th className="py-2 pr-3">Type</th>
                          <th className="py-2 pr-3">Account</th>
                          <th className="py-2 pr-3 text-right">Units</th>
                          <th className="py-2 pr-3 text-right">Avg cost</th>
                          <th className="py-2 pr-3 text-right">Price</th>
                          <th className="py-2 pr-3 text-right">Value</th>
                          <th className="py-2" />
                        </tr>
                      </thead>
                      <tbody>
                        {holdings.map((h) => {
                          const price = h.currentPrice ?? h.avgCost;
                          const value = h.units * price;
                          return (
                            <tr key={h.id} className="border-b border-gray-100 dark:border-white/5">
                              <td className="py-2.5 pr-3 font-medium text-navy-900 dark:text-white">
                                {h.name}
                                {h.symbol && (
                                  <span className="text-[10px] text-gray-400 ml-1">{h.symbol}</span>
                                )}
                              </td>
                              <td className="py-2.5 pr-3">
                                <Badge variant="outline" className="text-[10px]">
                                  {ASSET_LABEL[h.assetType] ?? h.assetType}
                                </Badge>
                              </td>
                              <td className="py-2.5 pr-3 text-xs text-gray-500 dark:text-gray-400">
                                {h.accountType}
                              </td>
                              <td className="py-2.5 pr-3 text-right font-mono text-xs">{h.units}</td>
                              <td className="py-2.5 pr-3 text-right font-mono text-xs">
                                {h.avgCost}
                              </td>
                              <td className="py-2.5 pr-3">
                                <div className="flex items-center justify-end gap-1">
                                  <Input
                                    className="h-7 w-20 text-right text-xs"
                                    placeholder={String(h.currentPrice ?? '')}
                                    value={priceDrafts[h.id] ?? ''}
                                    onChange={(e) =>
                                      setPriceDrafts((prev) => ({
                                        ...prev,
                                        [h.id]: e.target.value,
                                      }))
                                    }
                                    aria-label={`Price for ${h.name}`}
                                  />
                                  <button
                                    onClick={() => savePrice(h.id)}
                                    className="text-gray-400 hover:text-emerald-600 transition-colors"
                                    aria-label={`Save price for ${h.name}`}
                                    title="Save price"
                                  >
                                    <Save className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                              <td className="py-2.5 pr-3 text-right font-mono text-xs text-navy-900 dark:text-white">
                                {formatInr(value)}
                              </td>
                              <td className="py-2.5 text-right">
                                <button
                                  onClick={() => deleteHolding(h.id)}
                                  className="text-gray-400 hover:text-red-500 transition-colors"
                                  aria-label={`Delete ${h.name}`}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Add holding */}
            <Card>
              <CardHeader className="p-5 pb-3">
                <CardTitle>Add a holding</CardTitle>
              </CardHeader>
              <CardContent className="p-5 pt-0">
                <form onSubmit={addHolding} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-gray-500 dark:text-gray-400">
                        Name
                      </label>
                      <Input
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        placeholder="e.g. HDFC Equity Fund"
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-gray-500 dark:text-gray-400">
                        Symbol (optional)
                      </label>
                      <Input
                        value={form.symbol}
                        onChange={(e) => setForm({ ...form, symbol: e.target.value })}
                        placeholder="e.g. HDFCEQ"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-gray-500 dark:text-gray-400">
                        Asset type
                      </label>
                      <Select
                        value={form.assetType}
                        onChange={(e) => setForm({ ...form, assetType: e.target.value })}
                      >
                        {ASSET_TYPES.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-gray-500 dark:text-gray-400">
                        Account type
                      </label>
                      <Select
                        value={form.accountType}
                        onChange={(e) => setForm({ ...form, accountType: e.target.value })}
                      >
                        {ACCOUNT_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-gray-500 dark:text-gray-400">
                        Units
                      </label>
                      <Input
                        type="number"
                        min="0"
                        step="any"
                        value={form.units}
                        onChange={(e) => setForm({ ...form, units: e.target.value })}
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-gray-500 dark:text-gray-400">
                        Average cost per unit (INR)
                      </label>
                      <Input
                        type="number"
                        min="0"
                        step="any"
                        value={form.avgCost}
                        onChange={(e) => setForm({ ...form, avgCost: e.target.value })}
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-gray-500 dark:text-gray-400">
                        Current price per unit (optional)
                      </label>
                      <Input
                        type="number"
                        min="0"
                        step="any"
                        value={form.currentPrice}
                        onChange={(e) => setForm({ ...form, currentPrice: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-gray-500 dark:text-gray-400">
                        Purchase date (optional)
                      </label>
                      <Input
                        type="date"
                        value={form.purchaseDate}
                        onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })}
                      />
                    </div>
                  </div>
                  <Button type="submit" variant="emerald" disabled={saving}>
                    <Plus className="w-4 h-4 mr-1" /> {saving ? 'Adding...' : 'Add holding'}
                  </Button>
                </form>
              </CardContent>
            </Card>

            {/* CSV import */}
            <Card>
              <CardHeader className="p-5 pb-3">
                <CardTitle>Import from CSV</CardTitle>
                <CardDescription>
                  Columns: name, assetType, units, avgCost (optional: symbol, currentPrice,
                  accountType, purchaseDate, notes).{' '}
                  <a
                    href="/api/portfolio/template"
                    className="text-emerald-600 dark:text-emerald-400 hover:underline inline-flex items-center gap-1"
                  >
                    <Download className="w-3 h-3" /> Template
                  </a>
                </CardDescription>
              </CardHeader>
              <CardContent className="p-5 pt-0 space-y-3">
                <Input type="file" accept=".csv,text/csv" onChange={onFile} aria-label="CSV file" />
                <textarea
                  value={csv}
                  onChange={(e) => setCsv(e.target.value)}
                  rows={5}
                  placeholder="Or paste CSV content here..."
                  className="block w-full rounded-xl border border-gray-300 dark:border-white/20 bg-white dark:bg-navy-800 px-3 py-2.5 text-xs font-mono shadow-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-navy-900 dark:text-white dark:focus:ring-white"
                />
                <Button onClick={importCsv} variant="emerald" disabled={importing || !csv.trim()}>
                  <Upload className="w-4 h-4 mr-1" /> {importing ? 'Importing...' : 'Import holdings'}
                </Button>

                {importMessage && (
                  <p className="text-sm text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" /> {importMessage}
                  </p>
                )}
                {importErrors.length > 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-900/30 dark:bg-amber-900/10 p-3">
                    <p className="text-xs font-semibold text-amber-800 dark:text-amber-200 flex items-center gap-1 mb-1">
                      <AlertTriangle className="w-3.5 h-3.5" /> Row errors
                    </p>
                    <ul className="space-y-0.5">
                      {importErrors.map((e, i) => (
                        <li key={i} className="text-xs text-amber-700 dark:text-amber-300">
                          Row {e.row}: {e.message}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Allocation */}
          <div className="space-y-8">
            <Card>
              <CardHeader className="p-5 pb-3">
                <CardTitle className="text-base">Allocation by asset type</CardTitle>
              </CardHeader>
              <CardContent className="p-5 pt-0 space-y-3">
                {(summary?.allocationByAssetType ?? []).length === 0 && (
                  <p className="text-sm text-gray-500 dark:text-gray-400">No holdings yet.</p>
                )}
                {(summary?.allocationByAssetType ?? []).map((slice: any) => (
                  <div key={slice.key}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-navy-900 dark:text-white font-medium">
                        {slice.label}
                      </span>
                      <span className="text-gray-500 dark:text-gray-400">
                        {formatInr(slice.value)} · {slice.percent}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-gray-100 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-600"
                        style={{ width: `${Math.min(100, slice.percent)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="p-5 pb-3">
                <CardTitle className="text-base">Allocation by account</CardTitle>
              </CardHeader>
              <CardContent className="p-5 pt-0 space-y-3">
                {(summary?.allocationByAccount ?? []).length === 0 && (
                  <p className="text-sm text-gray-500 dark:text-gray-400">No holdings yet.</p>
                )}
                {(summary?.allocationByAccount ?? []).map((slice: any) => (
                  <div key={slice.key}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-navy-900 dark:text-white font-medium">
                        {slice.key}
                      </span>
                      <span className="text-gray-500 dark:text-gray-400">
                        {formatInr(slice.value)} · {slice.percent}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-gray-100 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-navy-900 dark:bg-emerald-400"
                        style={{ width: `${Math.min(100, slice.percent)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <div className="p-4 rounded-xl border border-blue-200 bg-blue-50 dark:border-blue-900/30 dark:bg-blue-900/10 text-xs text-blue-800 dark:text-blue-300">
              <p className="flex items-start gap-2">
                <TrendingUp className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>
                  XIRR is a money-weighted return derived from your purchase dates and current
                  value. It is not a guarantee or a benchmark comparison. Prices are user-supplied.
                </span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
