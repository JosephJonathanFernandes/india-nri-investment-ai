/**
 * Remittance cost comparison (illustrative).
 *
 * Compares channels for sending money to India by total cost: explicit fees
 * plus the FX markup versus an illustrative mid-market rate. Rates and fees
 * are a versioned reference table for education only — always confirm the
 * live quote (rate, fees, taxes, limits) with the provider before sending.
 */

export const REMITTANCE_VERSION = '2026.1-illustrative';

/** Illustrative mid-market rates to INR. */
export const MID_RATES_TO_INR: Record<string, number> = {
  USD: 83.5,
  EUR: 90.2,
  GBP: 105.8,
  AED: 22.73,
  CAD: 61.4,
  SGD: 62.1,
  AUD: 54.9,
  INR: 1,
};

export interface ChannelDef {
  id: string;
  label: string;
  /** Fixed fee expressed in USD, converted at mid-market. */
  fixedFeeUsd: number;
  feePercent: number;
  fxMarkupPercent: number;
  note: string;
}

export const CHANNELS: ChannelDef[] = [
  {
    id: 'bank-wire',
    label: 'Bank wire (SWIFT to NRE/NRO)',
    fixedFeeUsd: 25,
    feePercent: 0.5,
    fxMarkupPercent: 1.2,
    note: 'Widely available; correspondent-bank deductions may apply on top of the quoted fee.',
  },
  {
    id: 'nbpc-transfer',
    label: 'NBFC / fintech transfer (Wise-style)',
    fixedFeeUsd: 4.5,
    feePercent: 0.43,
    fxMarkupPercent: 0.35,
    note: 'Usually the cheapest for small-to-mid amounts; verify the exact quote and payout timeline.',
  },
  {
    id: 'broker-fx',
    label: 'Brokerage FX transfer',
    fixedFeeUsd: 0,
    feePercent: 0.1,
    fxMarkupPercent: 0.15,
    note: 'Requires a brokerage account that supports INR transfers; spreads vary by currency pair.',
  },
  {
    id: 'demand-draft',
    label: 'Demand draft / cheque',
    fixedFeeUsd: 15,
    feePercent: 0.8,
    fxMarkupPercent: 1.8,
    note: 'Slowest option; courier and clearing time usually add several days.',
  },
];

export interface RemittanceRow {
  channelId: string;
  label: string;
  note: string;
  feeInr: number;
  fxMarkupCostInr: number;
  totalCostInr: number;
  receivedInr: number;
  effectiveRate: number;
  costPercent: number;
}

export interface RemittanceComparison {
  version: string;
  amount: number;
  fromCurrency: string;
  toCurrency: string;
  midRate: number;
  rows: RemittanceRow[];
  bestChannelId: string;
  assumptions: string[];
  disclaimer: string;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function compareRemittance(
  amount: number,
  fromCurrency: string,
  toCurrency = 'INR'
): RemittanceComparison {
  const from = fromCurrency.toUpperCase();
  const to = toCurrency.toUpperCase();
  const midRate = (MID_RATES_TO_INR[from] ?? 1) / (MID_RATES_TO_INR[to] ?? 1);
  const midValue = amount * midRate;
  const usdRate = MID_RATES_TO_INR.USD;

  const rows: RemittanceRow[] = CHANNELS.map((c) => {
    const fixedFeeInr = c.fixedFeeUsd * usdRate;
    const percentFeeInr = midValue * (c.feePercent / 100);
    const feeInr = fixedFeeInr + percentFeeInr;
    const fxMarkupCostInr = midValue * (c.fxMarkupPercent / 100);
    const receivedInr = midValue - feeInr - fxMarkupCostInr;
    return {
      channelId: c.id,
      label: c.label,
      note: c.note,
      feeInr: round2(feeInr),
      fxMarkupCostInr: round2(fxMarkupCostInr),
      totalCostInr: round2(feeInr + fxMarkupCostInr),
      receivedInr: round2(receivedInr),
      effectiveRate: amount > 0 ? round2(receivedInr / amount) : 0,
      costPercent: midValue > 0 ? round2(((feeInr + fxMarkupCostInr) / midValue) * 100) : 0,
    };
  }).sort((a, b) => b.receivedInr - a.receivedInr);

  return {
    version: REMITTANCE_VERSION,
    amount,
    fromCurrency: from,
    toCurrency: to,
    midRate: round2(midRate),
    rows,
    bestChannelId: rows[0]?.channelId ?? '',
    assumptions: [
      'Mid-market rates are an illustrative versioned reference, not a live quote.',
      'Fixed fees are modeled in USD and converted at the mid-market USD/INR rate.',
      'Receiver-side charges, taxes, and intermediary-bank deductions are not included.',
      'Same-currency transfers into India are assumed to land in an NRE/NRO account.',
    ],
    disclaimer:
      'Educational comparison only. Confirm the live rate, total fees, delivery time, and FEMA documentation with the provider before sending.',
  };
}
