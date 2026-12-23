/**
 * Remittance cost comparison (illustrative).
 *
 * Compares channels for sending money to India by total cost: explicit fees
 * plus the FX markup versus an illustrative mid-market rate. Rates and fees
 * are a versioned reference table for education only — always confirm the
 * live quote (rate, fees, taxes, limits) with the provider before sending.
 */

export const REMITTANCE_VERSION = '2026.2-illustrative';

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
  /** Amount the sender must send (in fromCurrency) to deliver the target INR. Reverse mode only. */
  sendAmount?: number;
  /** INR saved vs the most expensive channel for the same target. Reverse mode only. */
  savingsVsWorstInr?: number;
}

export interface RemittanceComparison {
  version: string;
  /** 'send' = amount is what the sender sends; 'receive' = amount is the INR target to deliver. */
  mode: 'send' | 'receive';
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
  toCurrency = 'INR',
  mode: 'send' | 'receive' = 'send'
): RemittanceComparison {
  const from = fromCurrency.toUpperCase();
  const to = toCurrency.toUpperCase();
  const midRate = (MID_RATES_TO_INR[from] ?? 1) / (MID_RATES_TO_INR[to] ?? 1);
  const usdRate = MID_RATES_TO_INR.USD;

  // In 'send' mode the mid-market value is amount*midRate. In 'receive' mode
  // `amount` is the INR target the recipient must get; each channel's send
  // amount is solved from  received = send*midRate - fixedFee - (fee%+fx%)*send*midRate.
  const rows: RemittanceRow[] = CHANNELS.map((c) => {
    const fixedFeeInr = c.fixedFeeUsd * usdRate;
    const varRate = (c.feePercent + c.fxMarkupPercent) / 100;

    let sendAmount: number;
    let midValue: number;
    let receivedInr: number;
    if (mode === 'receive') {
      const target = amount; // INR to deliver
      sendAmount = (target + fixedFeeInr) / ((1 - varRate) * midRate);
      midValue = sendAmount * midRate;
      receivedInr = midValue - fixedFeeInr - midValue * varRate;
    } else {
      sendAmount = amount;
      midValue = amount * midRate;
      receivedInr = midValue - fixedFeeInr - midValue * varRate;
    }

    const feeInr = fixedFeeInr + midValue * (c.feePercent / 100);
    const fxMarkupCostInr = midValue * (c.fxMarkupPercent / 100);
    return {
      channelId: c.id,
      label: c.label,
      note: c.note,
      feeInr: round2(feeInr),
      fxMarkupCostInr: round2(fxMarkupCostInr),
      totalCostInr: round2(feeInr + fxMarkupCostInr),
      receivedInr: round2(receivedInr),
      effectiveRate: sendAmount > 0 ? round2(receivedInr / sendAmount) : 0,
      costPercent: midValue > 0 ? round2(((feeInr + fxMarkupCostInr) / midValue) * 100) : 0,
      ...(mode === 'receive' ? { sendAmount: round2(sendAmount) } : {}),
    };
  }).sort((a, b) => b.receivedInr - a.receivedInr || (a.sendAmount ?? 0) - (b.sendAmount ?? 0));

  // Reverse mode: every channel delivers the same INR target, so rank by the
  // smallest send amount and report INR savings vs the priciest channel.
  if (mode === 'receive') {
    rows.sort((a, b) => (a.sendAmount ?? 0) - (b.sendAmount ?? 0));
    const worstCostInr = Math.max(...rows.map((r) => r.totalCostInr));
    for (const r of rows) {
      r.savingsVsWorstInr = round2(Math.max(0, worstCostInr - r.totalCostInr));
    }
  }

  return {
    version: REMITTANCE_VERSION,
    mode,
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
      ...(mode === 'receive'
        ? ['Reverse mode solves the send amount per channel so the recipient receives the target INR after fees and FX markup.']
        : []),
    ],
    disclaimer:
      'Educational comparison only. Confirm the live rate, total fees, delivery time, and FEMA documentation with the provider before sending.',
  };
}
