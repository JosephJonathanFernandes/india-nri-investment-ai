import React, { useEffect, useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Navbar } from '@/components/layout/Navbar';
import { ArrowRightLeft, Trophy, Share2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

const inr = (n: number) =>
  new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(n);

export default function Remittance() {
  const { t } = useLanguage();
  const { isAuthenticated } = useAuth();
  const [currencies, setCurrencies] = useState<string[]>(['USD', 'EUR', 'GBP', 'AED']);
  const [mode, setMode] = useState<'send' | 'receive'>('send');
  const [amount, setAmount] = useState('5000');
  const [fromCurrency, setFromCurrency] = useState('USD');
  const [comparison, setComparison] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [quoteLink, setQuoteLink] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    api.get<{ currencies: string[] }>('/remittance/currencies')
      .then((r) => r.currencies && setCurrencies(r.currencies))
      .catch(() => {});
  }, []);

  const compare = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await api.post<any>('/remittance/compare', {
        amount: Number(amount),
        fromCurrency,
        mode,
      });
      setComparison(res.comparison);
    } catch (err: any) {
      setError(err.message || 'Comparison failed.');
    } finally { setLoading(false); }
  };

  useEffect(() => { compare(); /* initial comparison */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const shareQuote = async () => {
    setSharing(true);
    setError(null);
    try {
      const res = await api.post<any>('/remittance/snapshot', {
        amount: Number(amount),
        fromCurrency,
        mode,
      });
      const link = `${window.location.origin}${res.path}`;
      setQuoteLink(link);
      try { await navigator.clipboard.writeText(link); } catch { /* clipboard may be unavailable */ }
    } catch (err: any) {
      setError(err.message || 'Could not create shareable quote link.');
    } finally { setSharing(false); }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-navy-900">
      <Navbar />
      <div className="container mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold text-navy-900 dark:text-white flex items-center gap-2 mb-2">
          <ArrowRightLeft className="w-6 h-6 text-emerald-600 dark:text-emerald-400" /> {t('page.remittance')}
        </h1>
        <p className="text-gray-600 dark:text-gray-400 mb-8">{t('rem.subtitle')}</p>

        {error && <div className="mb-6 p-4 rounded-xl border border-red-200 bg-red-50 dark:border-red-900/30 dark:bg-red-900/20 text-red-700 dark:text-red-300 text-sm">{error}</div>}

        <Card className="mb-8">
          <CardContent className="p-5">
            <form onSubmit={compare} className="flex flex-wrap items-end gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-500 dark:text-gray-400">{t('rem.modeSend')} / {t('rem.modeReceive')}</label>
                <Select value={mode} onChange={(e) => setMode(e.target.value as 'send' | 'receive')} className="w-44">
                  <option value="send">{t('rem.modeSend')}</option>
                  <option value="receive">{t('rem.modeReceive')}</option>
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-500 dark:text-gray-400">
                  {mode === 'receive' ? t('rem.targetTarget') : t('rem.amount')}
                </label>
                <Input type="number" min="1" step="any" value={amount} onChange={(e) => setAmount(e.target.value)} required className="w-40" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-500 dark:text-gray-400">{t('rem.fromCurrency')}</label>
                <Select value={fromCurrency} onChange={(e) => setFromCurrency(e.target.value)} className="w-32">
                  {currencies.map((c) => <option key={c} value={c}>{c}</option>)}
                </Select>
              </div>
              <Button type="submit" variant="emerald" disabled={loading}>{loading ? '…' : t('rem.compare')}</Button>
              {isAuthenticated && comparison && (
                <Button type="button" variant="outline" onClick={shareQuote} disabled={sharing}>
                  <Share2 className="w-4 h-4 mr-1" /> {sharing ? '…' : t('rem.share')}
                </Button>
              )}
            </form>
            {quoteLink && (
              <p className="mt-3 text-xs text-emerald-700 dark:text-emerald-300 break-all">
                {t('rem.shareCopied')}: <a href={quoteLink} className="underline" target="_blank" rel="noopener noreferrer">{quoteLink}</a>
              </p>
            )}
          </CardContent>
        </Card>

        {comparison && (
          <>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
              {comparison.mode === 'receive'
                ? `${t('rem.targetTarget')}: ₹${comparison.amount.toLocaleString()} · ${t('rem.fromCurrency')} ${comparison.fromCurrency}`
                : `${comparison.amount.toLocaleString()} ${comparison.fromCurrency}`}
              {' · '}mid-market 1 {comparison.fromCurrency} = ₹{comparison.midRate} · {comparison.version}
            </p>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
              {comparison.rows.map((row: any) => (
                <Card key={row.channelId} className={`p-5 ${row.channelId === comparison.bestChannelId ? 'border-emerald-300 dark:border-emerald-700' : ''}`}>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <h3 className="font-bold text-navy-900 dark:text-white">{row.label}</h3>
                    {row.channelId === comparison.bestChannelId && (
                      <Badge variant="eligible" className="text-[10px]"><Trophy className="w-3 h-3 mr-1" />{t('rem.best')}</Badge>
                    )}
                  </div>
                  {comparison.mode === 'receive' ? (
                    <>
                      <p className="text-2xl font-bold text-navy-900 dark:text-white mb-1">
                        {row.sendAmount.toLocaleString()} {comparison.fromCurrency}{' '}
                        <span className="text-sm font-normal text-gray-500">{t('rem.youSend')} → ₹{inr(row.receivedInr)}</span>
                      </p>
                      <dl className="space-y-1 mb-3 text-xs">
                        <div className="flex justify-between"><dt className="text-gray-400">{t('rem.savingsVsWorst')}</dt><dd className="font-mono text-emerald-600 dark:text-emerald-400">₹{inr(row.savingsVsWorstInr ?? 0)}</dd></div>
                        <div className="flex justify-between"><dt className="text-gray-400">{t('rem.totalCost')}</dt><dd className="font-mono">₹{inr(row.totalCostInr)} ({row.costPercent}%)</dd></div>
                        <div className="flex justify-between"><dt className="text-gray-400">{t('rem.fee')}</dt><dd className="font-mono">₹{inr(row.feeInr)}</dd></div>
                        <div className="flex justify-between"><dt className="text-gray-400">{t('rem.fxCost')}</dt><dd className="font-mono">₹{inr(row.fxMarkupCostInr)}</dd></div>
                        <div className="flex justify-between"><dt className="text-gray-400">{t('rem.effectiveRate')}</dt><dd className="font-mono">₹{row.effectiveRate}</dd></div>
                      </dl>
                    </>
                  ) : (
                    <>
                      <p className="text-2xl font-bold text-navy-900 dark:text-white mb-1">
                        ₹{inr(row.receivedInr)} <span className="text-sm font-normal text-gray-500">{t('rem.received')}</span>
                      </p>
                      <dl className="space-y-1 mb-3 text-xs">
                        <div className="flex justify-between"><dt className="text-gray-400">{t('rem.totalCost')}</dt><dd className="font-mono">₹{inr(row.totalCostInr)} ({row.costPercent}%)</dd></div>
                        <div className="flex justify-between"><dt className="text-gray-400">{t('rem.fee')}</dt><dd className="font-mono">₹{inr(row.feeInr)}</dd></div>
                        <div className="flex justify-between"><dt className="text-gray-400">{t('rem.fxCost')}</dt><dd className="font-mono">₹{inr(row.fxMarkupCostInr)}</dd></div>
                        <div className="flex justify-between"><dt className="text-gray-400">{t('rem.effectiveRate')}</dt><dd className="font-mono">₹{row.effectiveRate}</dd></div>
                      </dl>
                    </>
                  )}
                  <p className="text-xs text-gray-500 dark:text-gray-400">{row.note}</p>
                </Card>
              ))}
            </div>
            <div className="p-4 rounded-xl border border-blue-200 bg-blue-50 dark:border-blue-900/30 dark:bg-blue-900/10 text-xs text-blue-800 dark:text-blue-300 space-y-1">
              <ul className="list-disc pl-4">
                {comparison.assumptions.map((a: string) => <li key={a}>{a}</li>)}
              </ul>
              <p>{comparison.disclaimer}</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
