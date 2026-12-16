/**
 * Capital gains & repatriation report.
 *
 * Computes per-lot holding-period classification and illustrative Indian
 * capital-gains tax with a versioned rates table. Every figure is an
 * educational estimate, never a tax computation: rates change frequently and
 * set-off, indexation, surcharge, DTAA relief and residence-country tax are
 * intentionally not modeled. Assumptions and limitations are returned with
 * every report so the UI can display them.
 */

export type AssetType =
  | 'EQUITY_MF'
  | 'LISTED_EQUITY'
  | 'DEBT_MF'
  | 'PROPERTY'
  | 'FIXED_DEPOSIT'
  | 'OTHER';

export interface CapitalGainsLotInput {
  label?: string;
  assetType: AssetType;
  purchaseValue: number;
  saleValue: number;
  purchaseDate: string;
  saleDate: string;
  expenses?: number;
  tdsPaid?: number;
}

export interface CapitalGainsInput {
  lots: CapitalGainsLotInput[];
  countryOfTaxResidence?: string;
  financialYear?: string;
}

export type HoldingClass = 'SHORT_TERM' | 'LONG_TERM' | 'SLAB';

export interface LotResult {
  label: string;
  assetType: AssetType;
  holdingDays: number;
  holdingMonths: number;
  classification: HoldingClass;
  gain: number;
  rateLabel: string;
  notes: string[];
}

export interface CapitalGainsTotals {
  proceeds: number;
  cost: number;
  netGains: number;
  shortTermEquityGains: number;
  longTermEquityGains: number;
  longTermPropertyGains: number;
  slabTaxedGains: number;
  equityLtcgExemption: number;
  taxableLongTermEquity: number;
  estimatedTaxBeforeCess: number;
  cess: number;
  estimatedTax: number;
  tdsPaid: number;
  netTaxPayable: number;
}

export interface CapitalGainsReport {
  version: string;
  available: boolean;
  financialYear: string | null;
  lots: LotResult[];
  totals: CapitalGainsTotals;
  dtaa: { country: string | null; note: string; documents: string[] };
  repatriation: {
    accountRoute: string;
    steps: string[];
    documents: string[];
    limits: string;
  };
  assumptions: string[];
  limitations: string[];
}

const VERSION = '2026.1-illustrative';

/**
 * Illustrative reference points only. These are NOT authoritative rates:
 * verify current law with the Income Tax Department of India.
 */
const RATES = {
  equityLtMonths: 12,
  propertyLtMonths: 24,
  debtLtMonths: 24,
  equityStcgPercent: 20,
  equityLtcgPercent: 12.5,
  equityLtcgExemption: 125000,
  propertyLtcgPercent: 12.5,
  cessPercent: 4,
};

const ASSET_LABELS: Record<AssetType, string> = {
  EQUITY_MF: 'Equity mutual fund',
  LISTED_EQUITY: 'Listed equity shares',
  DEBT_MF: 'Debt mutual fund',
  PROPERTY: 'Property',
  FIXED_DEPOSIT: 'Fixed deposit',
  OTHER: 'Other asset',
};

function monthsBetween(start: Date, end: Date): number {
  const days = Math.max(0, Math.round((end.getTime() - start.getTime()) / 86400000));
  return days / 30.4375;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function buildCapitalGainsReport(input: CapitalGainsInput): CapitalGainsReport {
  const lotResults: LotResult[] = [];

  let stEquity = 0;
  let ltEquity = 0;
  let ltProperty = 0;
  let slabGains = 0;
  let proceeds = 0;
  let cost = 0;
  let tdsPaid = 0;
  let hasSlabLots = false;

  for (const lot of input.lots) {
    const purchase = new Date(lot.purchaseDate);
    const sale = new Date(lot.saleDate);
    const validDates = !isNaN(purchase.getTime()) && !isNaN(sale.getTime());
    const holdingMonths = validDates ? monthsBetween(purchase, sale) : 0;
    const holdingDays = Math.round(holdingMonths * 30.4375);
    const expenses = lot.expenses ?? 0;
    const gain = round2(lot.saleValue - lot.purchaseValue - expenses);

    const isEquity = lot.assetType === 'EQUITY_MF' || lot.assetType === 'LISTED_EQUITY';
    const isProperty = lot.assetType === 'PROPERTY';
    const isSlab =
      lot.assetType === 'DEBT_MF' ||
      lot.assetType === 'FIXED_DEPOSIT' ||
      lot.assetType === 'OTHER';

    let classification: HoldingClass;
    let rateLabel: string;
    const notes: string[] = [];

    if (isEquity) {
      classification = holdingMonths >= RATES.equityLtMonths ? 'LONG_TERM' : 'SHORT_TERM';
      rateLabel =
        classification === 'LONG_TERM'
          ? `Long-term equity (illustrative ${RATES.equityLtcgPercent}%, exemption applied on aggregate)`
          : `Short-term equity (illustrative ${RATES.equityStcgPercent}%)`;
      if (classification === 'LONG_TERM') ltEquity += gain;
      else stEquity += gain;
    } else if (isProperty) {
      classification = holdingMonths >= RATES.propertyLtMonths ? 'LONG_TERM' : 'SHORT_TERM';
      rateLabel =
        classification === 'LONG_TERM'
          ? `Long-term property (illustrative ${RATES.propertyLtcgPercent}%)`
          : 'Short-term property (slab rates apply)';
      if (classification === 'LONG_TERM') ltProperty += gain;
      else {
        slabGains += gain;
        hasSlabLots = true;
        notes.push('Short-term property gains are taxed at slab rates, not computed here.');
      }
    } else if (isSlab) {
      classification = holdingMonths >= RATES.debtLtMonths ? 'SLAB' : 'SLAB';
      rateLabel = 'Taxed at slab rates (not computed)';
      slabGains += gain;
      hasSlabLots = true;
      notes.push(
        'Debt, deposits and other assets are largely taxed at slab rates under current rules; holding-period benefits have changed repeatedly and are not modeled.'
      );
    } else {
      classification = 'SLAB';
      rateLabel = 'Unrecognized asset type';
      hasSlabLots = true;
    }

    if (!validDates) {
      notes.push('Purchase or sale date was invalid, so holding-period classification may be wrong.');
    }
    if (gain < 0) {
      notes.push('Loss-making lot: set-off and carry-forward rules apply and are not modeled.');
    }

    lotResults.push({
      label: lot.label || `${ASSET_LABELS[lot.assetType]} lot`,
      assetType: lot.assetType,
      holdingDays,
      holdingMonths: round2(holdingMonths),
      classification,
      gain,
      rateLabel,
      notes,
    });

    proceeds += lot.saleValue;
    cost += lot.purchaseValue + expenses;
    tdsPaid += lot.tdsPaid ?? 0;
  }

  const stTaxable = Math.max(0, stEquity);
  const ltEquityAfterExemption = Math.max(0, ltEquity - RATES.equityLtcgExemption);
  const ltPropertyTaxable = Math.max(0, ltProperty);

  const stTax = stTaxable * (RATES.equityStcgPercent / 100);
  const ltEquityTax = ltEquityAfterExemption * (RATES.equityLtcgPercent / 100);
  const ltPropertyTax = ltPropertyTaxable * (RATES.propertyLtcgPercent / 100);
  const taxBeforeCess = stTax + ltEquityTax + ltPropertyTax;
  const cess = taxBeforeCess * (RATES.cessPercent / 100);
  const totalTax = taxBeforeCess + cess;

  const totals: CapitalGainsTotals = {
    proceeds: round2(proceeds),
    cost: round2(cost),
    netGains: round2(proceeds - cost),
    shortTermEquityGains: round2(stEquity),
    longTermEquityGains: round2(ltEquity),
    longTermPropertyGains: round2(ltProperty),
    slabTaxedGains: round2(slabGains),
    equityLtcgExemption: RATES.equityLtcgExemption,
    taxableLongTermEquity: round2(ltEquityAfterExemption),
    estimatedTaxBeforeCess: round2(taxBeforeCess),
    cess: round2(cess),
    estimatedTax: round2(totalTax),
    tdsPaid: round2(tdsPaid),
    netTaxPayable: round2(Math.max(0, totalTax - tdsPaid)),
  };

  const country = input.countryOfTaxResidence ?? null;
  const dtaa = {
    country,
    note: country
      ? `${country} may tax your worldwide income including these Indian gains, and may offer a foreign tax credit for Indian tax paid under the India–${country} treaty, if one applies. Treaty relief in India generally requires a Tax Residency Certificate and Form 10F. We do not compute treaty benefits or foreign tax.`
      : 'No country of tax residence provided. A foreign tax credit may be available in your country of residence for Indian tax paid under an applicable DTAA.',
    documents: [
      'Tax Residency Certificate (TRC) from your country of residence',
      'Form 10F (if required for treaty benefits)',
      'Proof of Indian tax paid / TDS certificates (Form 16A, Form 26AS)',
      'Capital gains computation statement',
    ],
  };

  const repatriation = {
    accountRoute:
      'Sale proceeds credited to an NRE account are generally repatriable; proceeds in an NRO account require tax evidence before outward remittance.',
    steps: [
      'Confirm whether proceeds are credited to an NRE (repatriable) or NRO (non-repatriable without tax evidence) account.',
      'For NRO proceeds: settle or provide for Indian taxes and obtain a CA certificate (Form 15CB) where required.',
      'File Form 15CA online with the Income Tax Department before remittance.',
      'Submit the bank’s outward remittance request with supporting documents and the 15CA/15CB reference.',
      'Keep TDS certificates, the gains computation, and purchase/sale documents for your records and for your home-country return.',
    ],
    documents: [
      'PAN card',
      'Form 15CA acknowledgment and Form 15CB CA certificate',
      'TDS certificates (Form 16A) and Form 26AS tax credit statement',
      'Bank statements for the NRE/NRO accounts',
      'Purchase and sale documents (contract notes, deeds, statements)',
      'Tax Residency Certificate and Form 10F if claiming DTAA benefits',
    ],
    limits:
      'Outward remittance from an NRO account is generally subject to the USD 1 million per financial year scheme limit. Confirm the current limit and documentation with your bank.',
  };

  const assumptions = [
    'All amounts are in INR and illustrative.',
    `Rates reference version ${VERSION}; classification assumes the lot was held in the account specified by the dates provided.`,
    'The equity LTCG exemption is applied once across all long-term equity lots in this report.',
    'Only capital gains are estimated; dividend, interest and business income are out of scope.',
  ];

  const limitations = [
    'Educational illustration only — this is not a tax computation, return, or liability.',
    'Rates, exemptions and holding periods are versioned illustrative references and may not reflect current law.',
    'Surcharge, indexation, loss set-off/carry-forward, and alternate tax regimes are not modeled.',
    'Slab-rate gains (debt, deposits, short-term property) are shown but not taxed numerically.',
    'Treaty benefits and tax in your country of residence are not computed.',
    'Residential status (NRI/RNOR/ROR) changes the scope of Indian taxation and is not assessed here.',
  ];

  if (hasSlabLots) {
    limitations.push(
      'Some lots fall in slab-rate buckets; their tax depends on your total Indian income and is not estimated.'
    );
  }

  return {
    version: VERSION,
    available: true,
    financialYear: input.financialYear ?? null,
    lots: lotResults,
    totals,
    dtaa,
    repatriation,
    assumptions,
    limitations,
  };
}

export { VERSION as CAPITAL_GAINS_VERSION };
