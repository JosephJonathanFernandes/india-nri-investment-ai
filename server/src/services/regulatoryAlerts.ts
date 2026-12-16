/**
 * Regulatory alert fan-out.
 *
 * When a rule is published, every watchlist subscription that matches the
 * rule's jurisdiction and investor category receives an in-app notification.
 * Email delivery uses SMTP when configured, otherwise the optional
 * ALERT_EMAIL_WEBHOOK_URL relay, otherwise it is logged (see services/email).
 */

import { db, type StoreEligibilityRule, type StoreWatchlistSubscription } from '../db';
import { logger } from '../logger';
import { sendEmail, buildRuleChangeEmail } from './email';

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
    logger.info({ ruleId: rule.ruleId, recipients: created }, 'Regulatory alerts queued');
  }
  return created;
}

/**
 * Deliver an alert email via SMTP when configured, else the webhook fallback,
 * else log-only. Never throws: alert delivery must not fail the rule update.
 */
async function sendAlertEmail(
  sub: StoreWatchlistSubscription,
  rule: StoreEligibilityRule,
  changeText: string
): Promise<void> {
  const user = await db.findUserById(sub.userId);
  if (!user?.email) {
    logger.info(
      { userId: sub.userId, ruleId: rule.ruleId },
      'Alert email skipped (no recipient email)'
    );
    return;
  }
  await sendEmail(
    buildRuleChangeEmail({
      toEmail: user.email,
      ruleId: rule.ruleId,
      jurisdiction: rule.jurisdiction,
      investorCategory: rule.investorCategory,
      changeText,
      outcome: rule.outcome,
    })
  );
}
