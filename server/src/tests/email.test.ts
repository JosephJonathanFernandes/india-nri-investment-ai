import { describe, it, expect, vi } from 'vitest';
import { sendEmail, buildRuleChangeEmail, buildWelcomeEmail } from '../services/email';

function fakeTransport() {
  const sent: any[] = [];
  return {
    sent,
    transport: {
      sendMail: vi.fn(async (mail: any) => {
        sent.push(mail);
        return { messageId: 'fake-1' };
      }),
    },
  };
}

describe('email service', () => {
  it('delivers via SMTP transport when configured', async () => {
    const { sent, transport } = fakeTransport();
    const result = await sendEmail(
      { to: 'a@example.com', subject: 'Hi', text: 'Body' },
      { transport: transport as any, smtpConfigured: true }
    );
    expect(result).toEqual({ delivered: true, channel: 'smtp' });
    expect(sent[0].to).toBe('a@example.com');
    expect(sent[0].subject).toBe('Hi');
    expect(sent[0].from).toContain('NRI Investment Simplifier');
  });

  it('falls back to the webhook relay', async () => {
    const fetchFn = vi.fn(async () => ({ ok: true, status: 200 } as any));
    const result = await sendEmail(
      { to: 'a@example.com', subject: 'Hi', text: 'Body' },
      { webhookUrl: 'https://relay.example/send', fetchFn: fetchFn as any, smtpConfigured: false }
    );
    expect(result.delivered).toBe(true);
    expect(result.channel).toBe('webhook');
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe('https://relay.example/send');
    expect(JSON.parse((init as any).body).to).toBe('a@example.com');
  });

  it('reports webhook failures without throwing', async () => {
    const fetchFn = vi.fn(async () => ({ ok: false, status: 500 } as any));
    const result = await sendEmail(
      { to: 'a@example.com', subject: 'Hi', text: 'Body' },
      { webhookUrl: 'https://relay.example/send', fetchFn: fetchFn as any, smtpConfigured: false }
    );
    expect(result.delivered).toBe(false);
    expect(result.reason).toContain('500');
  });

  it('is log-only when nothing is configured', async () => {
    const result = await sendEmail(
      { to: 'a@example.com', subject: 'Hi', text: 'Body' },
      { webhookUrl: '', smtpConfigured: false }
    );
    expect(result).toEqual(
      expect.objectContaining({ delivered: false, channel: 'log-only' })
    );
  });

  it('swallows transport errors', async () => {
    const transport = { sendMail: vi.fn(async () => { throw new Error('SMTP down'); }) };
    const result = await sendEmail(
      { to: 'a@example.com', subject: 'Hi', text: 'Body' },
      { transport: transport as any, smtpConfigured: true }
    );
    expect(result.delivered).toBe(false);
    expect(result.channel).toBe('skipped');
    expect(result.reason).toContain('SMTP down');
  });

  it('builds rule-change and welcome templates with escaped HTML', () => {
    const alert = buildRuleChangeEmail({
      toEmail: 'a@example.com',
      ruleId: 'MF-US-001',
      jurisdiction: 'United States',
      investorCategory: 'NRI',
      changeText: 'status changed',
      outcome: 'POTENTIALLY_ELIGIBLE',
    });
    expect(alert.subject).toContain('United States');
    expect(alert.text).toContain('MF-US-001');
    expect(alert.html).toContain('MF-US-001');

    const welcome = buildWelcomeEmail('Priya <script>', 'priya@example.com');
    expect(welcome.to).toBe('priya@example.com');
    expect(welcome.html).not.toContain('<script>');
    expect(welcome.html).toContain('&lt;script&gt;');
  });
});
