import React, { useState } from 'react';
import { api } from '@/lib/api';
import { useLanguage } from '@/context/LanguageContext';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Navbar } from '@/components/layout/Navbar';
import { COUNTRIES } from '@/lib/constants';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import {
  Calculator,
  Plus,
  Trash2,
  Download,
  Landmark,
  ArrowUpRight,
  AlertTriangle,
  Info,
  FileText,
} from 'lucide-react';

const ASSET_TYPES = [
  { value: 'EQUITY_MF', label: 'Equity mutual fund' },
  { value: 'LISTED_EQUITY', label: 'Listed equity shares' },
  { value: 'DEBT_MF', label: 'Debt mutual fund' },
  { value: 'PROPERTY', label: 'Property' },
  { value: 'FIXED_DEPOSIT', label: 'Fixed deposit' },
  { value: 'OTHER', label: 'Other asset' },
];

interface LotRow {
  id: number;
  label: string;
  assetType: string;
  purchaseValue: string;
  saleValue: string;
  purchaseDate: string;
  saleDate: string;
  expenses: string;
  tdsPaid: string;
}

let nextLotId = 2;

function newLot(): LotRow {
  return {
    id: nextLotId++,
    label: '',
    assetType: 'EQUITY_MF',
    purchaseValue: '',
    saleValue: '',
    purchaseDate: '',
    saleDate: '',
    expenses: '',
    tdsPaid: '',
  };
}

function formatInr(v: number | undefined): string {
  if (v === undefined || v === null) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(v);
}

export default function CapitalGains() {
  const { t } = useLanguage();
  const [lots, setLots] = useState<LotRow[]>([newLot()]);
  const [country, setCountry] = useState('');
  const [financialYear, setFinancialYear] = useState('');
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateLot = (id: number, patch: Partial<LotRow>) => {
    setLots((prev) => prev.map((lot) => (lot.id === id ? { ...lot, ...patch } : lot)));
  };

  const removeLot = (id: number) => {
    if (lots.length <= 1) return;
    setLots((prev) => prev.filter((lot) => lot.id !== id));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.post<{ report: any }>('/capital-gains/report', {
        lots: lots.map((lot) => ({
          label: lot.label || undefined,
          assetType: lot.assetType,
          purchaseValue: Number(lot.purchaseValue || 0),
          saleValue: Number(lot.saleValue || 0),
          purchaseDate: lot.purchaseDate,
          saleDate: lot.saleDate,
          expenses: lot.expenses ? Number(lot.expenses) : undefined,
          tdsPaid: lot.tdsPaid ? Number(lot.tdsPaid) : undefined,
        })),
        countryOfTaxResidence: country || undefined,
        financialYear: financialYear || undefined,
      });
      setReport(res.report);
    } catch (err: any) {
      setError(err.message || 'Could not build the report.');
      if (err.issues?.length) {
        setError(`${err.message}: ${err.issues.map((i: any) => i.message).join('; ')}`);
      }
    } finally {
      setLoading(false);
    }
  };

  const exportPDF = () => {
    if (!report) return;
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.setTextColor(15, 23, 42);
    doc.text('NRI Investment Simplifier — Capital Gains & Repatriation Report', 14, 20);
    doc.setFontSize(10);
    doc.setTextColor(71, 85, 105);
    doc.text(`Version: ${report.version} | Generated: ${new Date().toLocaleString()}`, 14, 30);
    doc.text(
      'Illustrative educational estimate only. Not a tax computation, return, or advice.',
      14,
      37
    );

    const totals = report.totals;
    (doc as any).autoTable({
      startY: 45,
      head: [['Metric', 'Amount (INR)']],
      body: [
        ['Proceeds', String(totals.proceeds)],
        ['Cost (incl. expenses)', String(totals.cost)],
        ['Net gains', String(totals.netGains)],
        ['Short-term equity gains', String(totals.shortTermEquityGains)],
        ['Long-term equity gains', String(totals.longTermEquityGains)],
        ['Long-term property gains', String(totals.longTermPropertyGains)],
        ['Slab-taxed gains (not computed)', String(totals.slabTaxedGains)],
        ['Estimated tax (incl. cess)', String(totals.estimatedTax)],
        ['TDS paid', String(totals.tdsPaid)],
        ['Net tax payable', String(totals.netTaxPayable)],
      ],
      styles: { fontSize: 8 },
      headStyles: { fillColor: [15, 23, 42] },
    });

    (doc as any).autoTable({
      startY: (doc as any).lastAutoTable.finalY + 10,
      head: [['Lot', 'Class', 'Holding (months)', 'Gain (INR)', 'Treatment']],
      body: report.lots.map((lot: any) => [
        lot.label,
        lot.classification,
        String(lot.holdingMonths),
        String(lot.gain),
        lot.rateLabel,
      ]),
      styles: { fontSize: 8 },
      headStyles: { fillColor: [5, 150, 105] },
    });

    (doc as any).autoTable({
      startY: (doc as any).lastAutoTable.finalY + 10,
      head: [['Repatriation documents', '']],
      body: report.repatriation.documents.map((d: string) => [d, '']),
      styles: { fontSize: 8 },
      headStyles: { fillColor: [30, 41, 59] },
    });

    doc.setFontSize(8);
    doc.setTextColor(120, 120, 120);
    doc.text(
      'Rates are versioned illustrative references. Verify with the Income Tax Department of India and a qualified professional.',
      14,
      (doc as any).lastAutoTable.finalY + 10
    );

    doc.save(`nri-capital-gains-${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-navy-900">
      <Navbar />
      <div className="container mx-auto px-4 py-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
          <div>
            <h1 className="text-2xl font-bold text-navy-900 dark:text-white flex items-center gap-2">
              <Calculator className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
              {t('page.capitalGains')}
            </h1>
            <p className="text-gray-600 dark:text-gray-400">
              Work out illustrative Indian capital-gains tax across lots, then review the
              documents needed to repatriate the proceeds. Not a tax computation.
            </p>
          </div>
          {report && (
            <Button variant="emerald" onClick={exportPDF}>
              <Download className="w-4 h-4 mr-1" /> Export PDF
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <Card className="lg:col-span-2">
            <CardHeader className="p-5 pb-3">
              <CardTitle>Lots to report</CardTitle>
              <CardDescription>
                Add each purchase/sale pair. Amounts in INR; dates drive the holding-period
                classification.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-5 pt-0">
              <form onSubmit={submit} className="space-y-4">
                {lots.map((lot, index) => (
                  <div
                    key={lot.id}
                    className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-navy-800 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                        Lot {index + 1}
                      </span>
                      {lots.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeLot(lot.id)}
                          className="text-gray-400 hover:text-red-500 transition-colors"
                          aria-label={`Remove lot ${index + 1}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-gray-500 dark:text-gray-400">
                          Label (optional)
                        </label>
                        <Input
                          value={lot.label}
                          onChange={(e) => updateLot(lot.id, { label: e.target.value })}
                          placeholder="e.g. HDFC Equity Fund"
                          aria-label={`Lot ${index + 1} label`}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-gray-500 dark:text-gray-400">
                          Asset type
                        </label>
                        <Select
                          value={lot.assetType}
                          onChange={(e) => updateLot(lot.id, { assetType: e.target.value })}
                          aria-label={`Lot ${index + 1} asset type`}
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
                          Purchase value (INR)
                        </label>
                        <Input
                          type="number"
                          min="0"
                          value={lot.purchaseValue}
                          onChange={(e) => updateLot(lot.id, { purchaseValue: e.target.value })}
                          aria-label={`Lot ${index + 1} purchase value`}
                          required
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-gray-500 dark:text-gray-400">
                          Sale value (INR)
                        </label>
                        <Input
                          type="number"
                          min="0"
                          value={lot.saleValue}
                          onChange={(e) => updateLot(lot.id, { saleValue: e.target.value })}
                          aria-label={`Lot ${index + 1} sale value`}
                          required
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-gray-500 dark:text-gray-400">
                          Purchase date
                        </label>
                        <Input
                          type="date"
                          value={lot.purchaseDate}
                          onChange={(e) => updateLot(lot.id, { purchaseDate: e.target.value })}
                          aria-label={`Lot ${index + 1} purchase date`}
                          required
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-gray-500 dark:text-gray-400">
                          Sale date
                        </label>
                        <Input
                          type="date"
                          value={lot.saleDate}
                          onChange={(e) => updateLot(lot.id, { saleDate: e.target.value })}
                          aria-label={`Lot ${index + 1} sale date`}
                          required
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-gray-500 dark:text-gray-400">
                          Expenses (optional)
                        </label>
                        <Input
                          type="number"
                          min="0"
                          value={lot.expenses}
                          onChange={(e) => updateLot(lot.id, { expenses: e.target.value })}
                          aria-label={`Lot ${index + 1} expenses`}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-gray-500 dark:text-gray-400">
                          TDS paid (optional)
                        </label>
                        <Input
                          type="number"
                          min="0"
                          value={lot.tdsPaid}
                          onChange={(e) => updateLot(lot.id, { tdsPaid: e.target.value })}
                          aria-label={`Lot ${index + 1} TDS paid`}
                        />
                      </div>
                    </div>
                  </div>
                ))}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-gray-500 dark:text-gray-400">
                      Country of tax residence (for DTAA notes)
                    </label>
                    <Select value={country} onChange={(e) => setCountry(e.target.value)}>
                      <option value="">Not specified</option>
                      {COUNTRIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-gray-500 dark:text-gray-400">
                      Financial year label (optional)
                    </label>
                    <Input
                      value={financialYear}
                      onChange={(e) => setFinancialYear(e.target.value)}
                      placeholder="e.g. FY 2025-26"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setLots((prev) => [...prev, newLot()])}
                  >
                    <Plus className="w-4 h-4 mr-1" /> Add lot
                  </Button>
                  <Button type="submit" variant="emerald" disabled={loading}>
                    <Calculator className="w-4 h-4 mr-1" />
                    {loading ? 'Estimating...' : 'Estimate tax & repatriation'}
                  </Button>
                </div>

                {error && (
                  <div className="p-3 rounded-xl border border-red-200 bg-red-50 dark:border-red-900/30 dark:bg-red-900/20 text-red-700 dark:text-red-300 text-sm">
                    {error}
                  </div>
                )}
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="p-5 pb-3">
              <CardTitle className="text-base">How this works</CardTitle>
            </CardHeader>
            <CardContent className="p-5 pt-0 space-y-3 text-sm text-gray-600 dark:text-gray-300">
              <p>
                Each lot is classified short-term or long-term from its holding period and asset
                type, using a versioned illustrative rates table.
              </p>
              <p>
                Equity long-term gains get the exemption applied once across all lots. Slab-rate
                assets (debt, deposits) are shown but not taxed numerically.
              </p>
              <Separator />
              <p className="text-xs text-gray-500 dark:text-gray-400">
                <strong>Not a tax computation.</strong> Surcharge, indexation, loss set-off, treaty
                relief, and tax in your country of residence are not modeled. Verify with a
                professional.
              </p>
            </CardContent>
          </Card>
        </div>

        {report && (
          <div className="mt-8 space-y-6">
            {/* Totals */}
            <Card>
              <CardHeader className="p-5 pb-3">
                <CardTitle>Illustrative summary</CardTitle>
                <CardDescription>
                  Version {report.version}
                  {report.financialYear ? ` · ${report.financialYear}` : ''} · not a tax
                  computation
                </CardDescription>
              </CardHeader>
              <CardContent className="p-5 pt-0">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                  {[
                    { label: 'Net gains', value: report.totals.netGains },
                    { label: 'Estimated tax (incl. cess)', value: report.totals.estimatedTax },
                    { label: 'TDS paid', value: report.totals.tdsPaid },
                    { label: 'Net tax payable', value: report.totals.netTaxPayable },
                  ].map((metric) => (
                    <div
                      key={metric.label}
                      className="rounded-xl border border-gray-100 dark:border-white/10 bg-gray-50 dark:bg-white/5 p-3"
                    >
                      <p className="text-[10px] uppercase tracking-wider text-gray-500 dark:text-gray-400">
                        {metric.label}
                      </p>
                      <p className="text-lg font-bold text-navy-900 dark:text-white mt-1">
                        {formatInr(metric.value)}
                      </p>
                    </div>
                  ))}
                </div>

                {report.totals.slabTaxedGains !== 0 && (
                  <div className="p-3 rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-900/30 dark:bg-amber-900/10 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2 mb-4">
                    <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                    <span>
                      {formatInr(report.totals.slabTaxedGains)} of gains fall in slab-rate buckets
                      (debt/deposits/short-term property) and are <strong>not</strong> included in
                      the estimated tax above.
                    </span>
                  </div>
                )}

                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-[11px] uppercase tracking-wider text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-white/10">
                        <th className="py-2 pr-3">Lot</th>
                        <th className="py-2 pr-3">Class</th>
                        <th className="py-2 pr-3">Held</th>
                        <th className="py-2 pr-3 text-right">Gain</th>
                        <th className="py-2">Treatment</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.lots.map((lot: any, i: number) => (
                        <tr
                          key={i}
                          className="border-b border-gray-100 dark:border-white/5 align-top"
                        >
                          <td className="py-2.5 pr-3 font-medium text-navy-900 dark:text-white">
                            {lot.label}
                          </td>
                          <td className="py-2.5 pr-3">
                            <Badge
                              variant={
                                lot.classification === 'LONG_TERM'
                                  ? 'eligible'
                                  : lot.classification === 'SHORT_TERM'
                                    ? 'restriction'
                                    : 'insufficient'
                              }
                              className="text-[10px]"
                            >
                              {lot.classification.replace('_', '-')}
                            </Badge>
                          </td>
                          <td className="py-2.5 pr-3 text-gray-500 dark:text-gray-400">
                            {lot.holdingMonths} mo
                          </td>
                          <td
                            className={`py-2.5 pr-3 text-right font-mono ${
                              lot.gain < 0 ? 'text-red-500' : 'text-navy-900 dark:text-white'
                            }`}
                          >
                            {formatInr(lot.gain)}
                          </td>
                          <td className="py-2.5 text-xs text-gray-500 dark:text-gray-400">
                            {lot.rateLabel}
                            {lot.notes?.length > 0 && (
                              <ul className="mt-1 space-y-0.5">
                                {lot.notes.map((n: string, j: number) => (
                                  <li key={j} className="text-[10px] text-amber-600 dark:text-amber-400">
                                    {n}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>

            {/* DTAA + repatriation */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader className="p-5 pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Landmark className="w-4 h-4" /> DTAA / foreign tax credit
                  </CardTitle>
                  <CardDescription>
                    {report.dtaa.country
                      ? `Country of tax residence: ${report.dtaa.country}`
                      : 'No country of tax residence specified'}
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-5 pt-0 space-y-3">
                  <p className="text-sm text-gray-600 dark:text-gray-300">{report.dtaa.note}</p>
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
                      Documents
                    </p>
                    <ul className="space-y-1">
                      {report.dtaa.documents.map((d: string) => (
                        <li
                          key={d}
                          className="text-xs text-gray-600 dark:text-gray-300 flex items-start gap-1.5"
                        >
                          <FileText className="w-3.5 h-3.5 mt-0.5 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                          {d}
                        </li>
                      ))}
                    </ul>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="p-5 pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <ArrowUpRight className="w-4 h-4" /> Repatriation checklist
                  </CardTitle>
                  <CardDescription>{report.repatriation.accountRoute}</CardDescription>
                </CardHeader>
                <CardContent className="p-5 pt-0 space-y-3">
                  <ol className="space-y-1.5 list-decimal list-inside">
                    {report.repatriation.steps.map((s: string, i: number) => (
                      <li key={i} className="text-xs text-gray-600 dark:text-gray-300">
                        {s}
                      </li>
                    ))}
                  </ol>
                  <Separator />
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
                      Documents
                    </p>
                    <ul className="space-y-1">
                      {report.repatriation.documents.map((d: string) => (
                        <li
                          key={d}
                          className="text-xs text-gray-600 dark:text-gray-300 flex items-start gap-1.5"
                        >
                          <FileText className="w-3.5 h-3.5 mt-0.5 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                          {d}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="p-3 rounded-xl border border-blue-200 bg-blue-50 dark:border-blue-900/30 dark:bg-blue-900/10 text-xs text-blue-800 dark:text-blue-300 flex items-start gap-2">
                    <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
                    <span>{report.repatriation.limits}</span>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Assumptions & limitations */}
            <Card>
              <CardHeader className="p-5 pb-3">
                <CardTitle className="text-base">Assumptions & limitations</CardTitle>
              </CardHeader>
              <CardContent className="p-5 pt-0 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
                    Assumptions
                  </p>
                  <ul className="space-y-1">
                    {report.assumptions.map((a: string, i: number) => (
                      <li key={i} className="text-xs text-gray-600 dark:text-gray-300">
                        • {a}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
                    Limitations
                  </p>
                  <ul className="space-y-1">
                    {report.limitations.map((l: string, i: number) => (
                      <li key={i} className="text-xs text-gray-600 dark:text-gray-300">
                        • {l}
                      </li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
