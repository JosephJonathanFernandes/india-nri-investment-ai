/**
 * Regulatory alert fan-out.
 *
 * When a rule is published, every watchlist subscription that matches the
 * rule's jurisdiction and investor category receives an in-app notification.
 * Email delivery is optional: if ALERT_EMAIL_WEBHOOK_URL is configured the
 * alert is POSTed to that webhook (e.g. an email relay); otherwise it is
 * logged so the behaviour is observable without an SMTP dependency.
 */

import { db, type StoreEligibilityRule, type StoreWatchlistSubscription } from '../db';
import { logger } from '../logger';

export interface RuleChangeSummary {
  field: string;
  oldValue?: string | null;
  newValue?: string | null;
  note?: string;
}

function jurisdictionMatches(rule: StoreEligibilityRule, sub: StoreWatchlistSubscription): boolean {
  if (!rule.jurisdiction || rule.jurisdiction === '*') return true;
  return rule.jurisdiction.toLowerCase() === sub.country.toLowerCase();
}

function investorCategoryMatches(
  rule: StoreEligibilityRule,
  sub: StoreWatchlistSubscription
): boolean {
  if (!rule.investorCategory || rule.investorCategory === 'ANY') return true;
  return rule.investorCategory.toLowerCase() === sub.residencyStatus.toLowerCase();
}

/**
 * Notify all subscribers whose watchlist matches this rule.
 * Returns the number of in-app notifications created.
 */
export async function notifySubscribersOfRuleChange(
  rule: StoreEligibilityRule,
  change: RuleChangeSummary
): Promise<number> {
  const subscriptions = await db.listAllWatchlistSubscriptions();
  const matching = subscriptions.filter(
    (sub: StoreWatchlistSubscription) =>
      jurisdictionMatches(rule, sub) && investorCategoryMatches(rule, sub)
  );

  const changeText = change.note
    ? change.note
    : `${change.field} changed from "${change.oldValue ?? 'not set'}" to "${
        change.newValue ?? 'not set'
      }"`;

  let created = 0;
  for (const sub of matching) {
    await db.createNotification({
      userId: sub.userId,
      type: 'RULE_CHANGE',
      title: `Rule update: ${rule.ruleId}`,
      message: `A rule relevant to your profile (${sub.country} · ${sub.residencyStatus}) was updated. ${changeText}. Outcome: ${rule.outcome}.`,
      ruleId: rule.ruleId,
      metadata: {
        jurisdiction: rule.jurisdiction,
        investorCategory: rule.investorCategory,
        version: rule.version,
        field: change.field,
      },
    });
    created++;

    if (sub.emailAlerts) {
      await sendAlertEmail(sub, rule, changeText);
    }
  }

  if (created > 0) {
    logger.info('Regulatory alerts queued', { ruleId: rule.ruleId, recipients: created });
  }
  return created;
}

/**
 * Deliver an alert email via the configured webhook, or log it when no
 * delivery channel is configured. Never throws: alert delivery must not
 * fail the underlying rule update.
 */
async function sendAlertEmail(
  sub: StoreWatchlistSubscription,
  rule: StoreEligibilityRule,
  changeText: string
): Promise<void> {
  const webhook = process.env.ALERT_EMAIL_WEBHOOK_URL;
  const payload = {
    toUserId: sub.userId,
    subject: `[NRI Investment Simplifier] Rule update affecting ${sub.country}`,
    body: `Rule ${rule.ruleId} (${rule.jurisdiction} · ${rule.investorCategory}) was updated: ${changeText}. Review the latest details in your dashboard.`,
  };

  if (!webhook) {
    logger.info('Alert email skipped (no ALERT_EMAIL_WEBHOOK_URL configured)', {
      userId: sub.userId,
      ruleId: rule.ruleId,
    });
    return;
  }

  try {
    const res = await fetch(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      logger.warn('Alert email webhook returned an error', {
        status: res.status,
        ruleId: rule.ruleId,
      });
    }
  } catch (err) {
    logger.warn('Alert email webhook failed', {
      error: (err as Error).message,
      ruleId: rule.ruleId,
    });
  }
}
