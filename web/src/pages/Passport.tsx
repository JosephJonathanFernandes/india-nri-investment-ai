import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '@/lib/api';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Navbar } from '@/components/layout/Navbar';
import { useLanguage } from '@/context/LanguageContext';
import { OUTCOME_VARIANT } from '@/lib/eligibility';
import { CreditCard, ShieldCheck, ShieldAlert } from 'lucide-react';

/**
 * Public Eligibility Passport page.
 * Verifies a signed snapshot token server-side and renders it read-only.
 */
export default function Passport() {
  const { token } = useParams();
  const { t, language } = useLanguage();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    if (!token) return;
    api
      .get<any>(`/eligibility/passport/${token}?lang=${language}`)
      .then((res) => setData(res))
      .catch(() => setInvalid(true))
      .finally(() => setLoading(false));
  }, [token, language]);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-navy-900">
      <Navbar />
      <div className="container mx-auto px-4 py-12 max-w-2xl">
        <div className="text-center mb-8">
          <CreditCard className="w-10 h-6 text-emerald-600 dark:text-emerald-400 mx-auto mb-3" />
          <h1 className="text-2xl font-bold text-navy-900 dark:text-white">{t('pp.title')}</h1>
        </div>

        {loading ? (
          <Card className="p-8 text-center text-sm text-gray-500">…</Card>
        ) : invalid || !data ? (
          <Card className="p-8 text-center">
            <ShieldAlert className="w-8 h-8 text-red-500 mx-auto mb-3" />
            <p className="text-sm text-red-600 dark:text-red-400">{t('pp.invalid')}</p>
            <Link to="/" className="text-sm text-emerald-600 dark:text-emerald-400 hover:underline mt-3 inline-block">
              NRI Investment Simplifier
            </Link>
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <div className="bg-navy-900 text-white p-6">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <p className="text-xs uppercase tracking-wider text-white/60">{data.category || '—'}</p>
                  <p className="font-bold mt-1">
                    {data.countryOfResidence} · {data.residencyStatus}
                  </p>
                </div>
                <Badge variant={OUTCOME_VARIANT[data.outcome] ?? 'insufficient'}>
                  {data.outcomeLabel}
                </Badge>
              </div>
            </div>
            <CardContent className="p-6 space-y-4">
              <p className="text-sm text-gray-700 dark:text-gray-300">{data.summary}</p>

              <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                  <ShieldCheck className="w-4 h-4" /> {t('pp.verified')}
                </span>
                {data.issuedAt && (
                  <span>
                    {t('pp.issued')} {new Date(data.issuedAt).toLocaleString()}
                  </span>
                )}
              </div>

              <div>
                <h2 className="text-sm font-bold text-navy-900 dark:text-white mb-2">{t('pp.rules')}</h2>
                <div className="space-y-1.5">
                  {(data.rules ?? []).map((r: any, i: number) => (
                    <div
                      key={`${r.ruleId}-${i}`}
                      className="flex flex-wrap items-center justify-between gap-2 text-xs border border-gray-100 dark:border-white/10 rounded-lg px-3 py-2"
                    >
                      <span className="font-mono text-navy-900 dark:text-white">{r.ruleId || '—'}</span>
                      <span className="text-gray-500 dark:text-gray-400">
                        {r.outcome} · v{r.version}
                        {r.sourceName ? ` · ${r.sourceName}` : ''}
                        {r.lastVerified ? ` · verified ${new Date(r.lastVerified).toLocaleDateString()}` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <p className="text-[11px] text-gray-400 leading-relaxed">{t('pp.note')}</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
