import { describe, it, expect } from 'vitest';
import { compareRemittance, CHANNELS } from '../services/remittance';

describe('remittance comparison', () => {
  it('ranks channels by amount received, cheapest first', () => {
    const cmp = compareRemittance(1000, 'USD');
    expect(cmp.rows).toHaveLength(CHANNELS.length);
    const received = cmp.rows.map((r) => r.receivedInr);
    expect([...received].sort((a, b) => b - a)).toEqual(received);
    // Broker FX (no fixed fee, tightest markup) should win at scale.
    expect(cmp.bestChannelId).toBe('broker-fx');
    const bank = cmp.rows.find((r) => r.channelId === 'bank-wire')!;
    expect(bank.totalCostInr).toBeGreaterThan(cmp.rows[0].totalCostInr);
    expect(bank.costPercent).toBeGreaterThan(cmp.rows[0].costPercent);
  });

  it('applies fixed fees proportionally more on small amounts', () => {
    const small = compareRemittance(100, 'USD');
    const large = compareRemittance(100000, 'USD');
    const smallBank = small.rows.find((r) => r.channelId === 'bank-wire')!;
    const largeBank = large.rows.find((r) => r.channelId === 'bank-wire')!;
    expect(smallBank.costPercent).toBeGreaterThan(largeBank.costPercent * 3);
  });

  it('uses the right mid rate per currency', () => {
    const gbp = compareRemittance(500, 'GBP');
    expect(gbp.midRate).toBe(105.8);
    expect(gbp.rows[0].receivedInr).toBeGreaterThan(0);
    expect(gbp.rows[0].receivedInr).toBeLessThan(500 * 105.8);
  });

  it('handles INR-to-INR as a no-FX baseline', () => {
    const cmp = compareRemittance(100000, 'INR');
    expect(cmp.midRate).toBe(1);
    expect(cmp.rows[0].effectiveRate).toBeLessThanOrEqual(1);
  });
});
