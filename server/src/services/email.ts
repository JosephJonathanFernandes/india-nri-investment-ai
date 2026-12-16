/**
 * Transactional email delivery.
 *
 * Channel priority:
 *  1. SMTP (nodemailer) when SMTP_HOST is configured
 *  2. Webhook POST (ALERT_EMAIL_WEBHOOK_URL) — e.g. an email relay/ESP bridge
 *  3. Log-only (demo/dev) — message is recorded, nothing is sent
 *
 * sendEmail never throws: callers (alerts, welcome mail) must not fail their
 * primary operation because email is unavailable.
 */

import nodemailer, { type Transporter } from 'nodemailer';
import { config } from '../config';
import { logger } from '../logger';

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface EmailDeliveryResult {
  delivered: boolean;
  channel: 'smtp' | 'webhook' | 'log-only' | 'skipped';
  reason?: string;
}

export interface EmailDeps {
  /** Override transport (used in tests). */
  transport?: Pick<Transporter, 'sendMail'>;
  webhookUrl?: string;
  fetchFn?: typeof fetch;
  smtpConfigured?: boolean;
}

let cachedTransport: Transporter | null = null;

function getTransport(): Transporter {
  if (!cachedTransport) {
    cachedTransport = nodemailer.createTransport({
      host: config.smtpHost,
      port: config.smtpPort,
      secure: config.smtpSecure,
      auth:
        config.smtpUser || config.smtpPassword
          ? { user: config.smtpUser, pass: config.smtpPassword }
          : undefined,
    });
  }
  return cachedTransport;
}

/** Test hook: drop the cached transport (e.g. after env changes). */
export function resetEmailTransport(): void {
  cachedTransport = null;
}

export async function sendEmail(
  message: EmailMessage,
  deps: EmailDeps = {}
): Promise<EmailDeliveryResult> {
  const smtpConfigured = deps.smtpConfigured ?? !!config.smtpHost;
  const webhookUrl = deps.webhookUrl ?? config.alertEmailWebhookUrl;
  const doFetch = deps.fetchFn ?? fetch;

  try {
    if (deps.transport || smtpConfigured) {
      const transport = deps.transport ?? getTransport();
      await transport.sendMail({
        from: config.emailFrom,
        to: message.to,
        subject: message.subject,
        text: message.text,
        html: message.html,
      });
      logger.info('Email delivered via SMTP', { to: message.to, subject: message.subject });
      return { delivered: true, channel: 'smtp' };
    }

    if (webhookUrl) {
      const res = await doFetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: config.emailFrom,
          to: message.to,
          subject: message.subject,
          text: message.text,
          html: message.html,
        }),
      });
      if (!res.ok) {
        return { delivered: false, channel: 'webhook', reason: `webhook returned ${res.status}` };
      }
      return { delivered: true, channel: 'webhook' };
    }

    logger.info('Email skipped (no SMTP/webhook configured)', {
      to: message.to,
      subject: message.subject,
    });
    return { delivered: false, channel: 'log-only', reason: 'no delivery channel configured' };
  } catch (err) {
    logger.warn('Email delivery failed', {
      to: message.to,
      subject: message.subject,
      error: (err as Error).message,
    });
    return { delivered: false, channel: 'skipped', reason: (err as Error).message };
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Regulatory alert email for a watchlist-rule change. */
export function buildRuleChangeEmail(args: {
  toEmail: string;
  ruleId: string;
  jurisdiction: string;
  investorCategory: string;
  changeText: string;
  outcome: string;
}): EmailMessage {
  const subject = `[NRI Investment Simplifier] Rule update affecting ${args.jurisdiction}`;
  const text = `Hello,

A rule relevant to your watchlist was updated.

Rule: ${args.ruleId} (${args.jurisdiction} · ${args.investorCategory})
Change: ${args.changeText}
Outcome: ${args.outcome}

Review the latest details in your dashboard under Regulatory Alerts.

— NRI Investment Simplifier (educational guidance only, not financial advice)`;
  const html = `<p>Hello,</p><p>A rule relevant to your watchlist was updated.</p><ul><li><strong>Rule:</strong> ${escapeHtml(args.ruleId)} (${escapeHtml(args.jurisdiction)} · ${escapeHtml(args.investorCategory)})</li><li><strong>Change:</strong> ${escapeHtml(args.changeText)}</li><li><strong>Outcome:</strong> ${escapeHtml(args.outcome)}</li></ul><p>Review the latest details in your dashboard under Regulatory Alerts.</p><p>— NRI Investment Simplifier (educational guidance only, not financial advice)</p>`;
  return { to: args.toEmail, subject, text, html };
}

/** Welcome email sent on registration. */
export function buildWelcomeEmail(name: string | undefined, email: string): EmailMessage {
  const greeting = name ? `Hello ${name},` : 'Hello,';
  const subject = 'Welcome to NRI Investment Simplifier';
  const text = `${greeting}

Welcome aboard! Your account (${email}) is ready.

Next steps:
1. Complete onboarding (country of residence and residency status)
2. Run your first eligibility check
3. Optionally enable authenticator MFA in Settings

Educational guidance only — not professional legal, tax, or investment advice.`;
  const html = `<p>${escapeHtml(greeting)}</p><p>Welcome aboard! Your account (<strong>${escapeHtml(email)}</strong>) is ready.</p><ol><li>Complete onboarding (country of residence and residency status)</li><li>Run your first eligibility check</li><li>Optionally enable authenticator MFA in Settings</li></ol><p>Educational guidance only — not professional legal, tax, or investment advice.</p>`;
  return { to: email, subject, text, html };
}
