/**
 * Advisor workspace aggregation.
 *
 * Builds a read-only, cross-module summary of one client for their linked
 * advisor: profile, goals with projections, holdings summary, vault
 * documents with expiry status, checklists, and recent eligibility checks.
 * Advisors never receive file bytes or credentials through this view.
 */

import { db } from '../db';
import { computeReadiness } from './readiness';
import { projectGoal } from './goalPlanner';
import { computePortfolioSummary } from './portfolio';
import { buildComplianceCalendar } from './complianceCalendar';
import { expiryStatus } from './documentOcr';
import type { ServerLang } from './serverI18n';

export async function buildClientWorkspace(clientUserId: string, lang: ServerLang = 'en') {
  const [user, profile, goals, holdings, documents, checklists, checks, readiness] = await Promise.all([
    db.findUserById(clientUserId),
    db.findUserProfileByUserId(clientUserId),
    db.listGoalsByUser(clientUserId),
    db.listHoldingsByUser(clientUserId),
    db.listDocumentsByUser(clientUserId),
    db.listChecklistsByUser(clientUserId),
    db.listEligibilityChecksByUser(clientUserId),
    computeReadiness(clientUserId),
  ]);

  const calendar = buildComplianceCalendar({
    residencyStatus: profile?.residencyStatus || undefined,
    countryOfResidence: profile?.countryOfResidence || undefined,
    lang,
  });

  return {
    client: user
      ? { id: user.id, email: user.email, name: user.name, role: user.role, mfaEnabled: !!user.mfaEnabled }
      : null,
    profile: profile
      ? {
          countryOfResidence: profile.countryOfResidence,
          residencyStatus: profile.residencyStatus,
          riskPreference: profile.riskPreference,
          investmentAmountRange: profile.investmentAmountRange,
          repatriationPreference: profile.repatriationPreference,
          completedOnboarding: profile.completedOnboarding,
        }
      : null,
    goals: goals.map((g: any) => ({ ...g, projection: projectGoal(g, new Date(), lang) })),
    readiness,
    holdings,
    holdingsSummary: computePortfolioSummary(holdings),
    documents: documents.map((d: any) => ({
      id: d.id,
      name: d.name,
      documentType: d.documentType,
      status: d.status,
      expiresAt: d.expiresAt,
      expiry: expiryStatus(d.expiresAt),
      extractedFields: d.extractedFields
        ? {
            panNumber: d.extractedFields.panNumber,
            passportNumber: d.extractedFields.passportNumber,
            fullName: d.extractedFields.fullName,
            confidence: d.extractedFields.confidence,
          }
        : null,
    })),
    checklists: checklists.map((c: any) => ({
      id: c.id,
      title: c.title,
      category: c.category,
      isCompleted: c.isCompleted,
      createdAt: c.createdAt,
    })),
    recentChecks: checks.slice(0, 10).map((c: any) => ({
      id: c.id,
      categoryId: c.categoryId,
      countryOfResidence: c.countryOfResidence,
      residencyStatus: c.residencyStatus,
      overallOutcome: c.overallOutcome,
      summary: c.summary,
      createdAt: c.createdAt,
    })),
    upcomingDeadlines: calendar.events.slice(0, 6),
  };
}
