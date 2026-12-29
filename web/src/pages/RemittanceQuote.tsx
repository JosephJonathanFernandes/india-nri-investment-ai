import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '@/lib/api';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Navbar } from '@/components/layout/Navbar';
import { ArrowRightLeft, ShieldCheck, ShieldAlert, Trophy } from 'lucide-react';

const inr = (n: number) => new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(n);

/**
 * Public Remittance Quote page.
 * Verifies a signed comparison snapshot token and renders it read-only.
 * Labels are server-stored English (snapshot is self-contained).
 */
export default function RemittanceQuote() {
  const { token } = useParams();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    if (!token) return;
    api
      .get<any>(`/remittance/snapshot/${token}`)
      .then((res) => setData(res))
      .catch(() => setInvalid(true))
      .finally(() => setLoading(false));
  }, [token]);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-navy-900">
      <Navbar />
      <div className="container mx-auto px-4 py-12 max-w-2xl">
        <div className="text-center mb-8">
          <ArrowRightLeft className="w-10 h-6 text-emerald-600 dark:text-emerald-400 mx-auto mb-3" />
          <h1 className="text-2xl font-bold text-navy-900 dark:text-white">Remittance Quote</h1>
        </div>

        {loading ? (
          <Card className="p-8 text-center text-sm text-gray-500">…</Card>
        ) : invalid || !data ? (
          <Card className="p-8 text-center">
            <ShieldAlert className="w-8 h-8 text-red-500 mx-auto mb-3" />
            <p className="text-sm text-red-600 dark:text-red-400">This remittance quote link is invalid or expired.</p>
            <Link to="/" className="text-sm text-emerald-600 dark:text-emerald-400 hover:underline mt-3 inline-block">
              NRI Investment Simplifier
            </Link>
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <div className="bg-navy-900 text-white p-6">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <p className="text-xs uppercase tracking-wider text-white/60">
                    {data.mode === 'receive' ? `Target ₹${inr(data.amount)}` : `${data.amount.toLocaleString()} ${data.fromCurrency}`}
                  </p>
                  <p className="font-bold mt-1">
                    {data.fromCurrency} → INR · mid-market ₹{data.midRate} · {data.version}
                  </p>
                </div>
                <Badge variant="eligible">
                  <ShieldCheck className="w-3 h-3 mr-1" /> Verified
                </Badge>
              </div>
            </div>
            <CardContent className="p-6 space-y-4">
              <div className="space-y-1.5">
                {(data.rows ?? []).map((r: any) => (
                  <div
                    key={r.channelId}
                    className="flex flex-wrap items-center justify-between gap-2 text-xs border border-gray-100 dark:border-white/10 rounded-lg px-3 py-2"
                  >
                    <span className="flex items-center gap-1.5 font-mono text-navy-900 dark:text-white">
                      {r.channelId === data.bestChannelId && <Trophy className="w-3.5 h-3.5 text-emerald-600" />}
                      {r.label}
                    </span>
                    <span className="text-gray-500 dark:text-gray-400">
                      {data.mode === 'receive' && r.sendAmount !== undefined
                        ? `${r.sendAmount.toLocaleString()} ${data.fromCurrency} → ₹${inr(r.receivedInr)}`
                        : `₹${inr(r.receivedInr)}`}
                      {' · '}cost ₹{inr(r.totalCostInr)} ({r.costPercent}%)
                    </span>
                  </div>
                ))}
              </div>

              <p className="text-[11px] text-gray-400 leading-relaxed">
                Signed illustrative snapshot issued by NRI Investment Simplifier. Confirm the live rate, total fees,
                delivery time, and FEMA documentation with the provider before sending — this is not a live quote.
              </p>
              {data.issuedAt && (
                <p className="text-[11px] text-gray-400">
                  Issued {new Date(data.issuedAt).toLocaleString()}
                </p>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
