/**
 * Combined pre-flight readiness (documents 60% + checklist completion 40%).
 *
 * Shared by the vault endpoint (GET /api/documents/readiness) and the advisor
 * workspace so both surfaces report the identical score.
 */

import { db } from '../db';
import { expiryStatus } from './documentOcr';

export const READINESS_TYPES = ['PAN_CARD', 'PASSPORT', 'ADDRESS_PROOF', 'BANK_STATEMENT'] as const;

export interface ReadinessResult {
  scorePercent: number;
  combinedScorePercent: number;
  items: Array<{
    documentType: string;
    status: 'PRESENT' | 'EXPIRING_SOON' | 'EXPIRED' | 'MISSING';
    score: number;
    count: number;
    nearestExpiry: string | null;
  }>;
  documentsTotal: number;
  checklist: {
    scorePercent: number | null;
    itemsTotal: number;
    itemsDone: number;
    requiredTotal: number;
    requiredDone: number;
    incompleteRequired: Array<{ checklistId: string; checklistTitle: string; itemId: string; title: string }>;
  };
}

export async function computeReadiness(userId: string): Promise<ReadinessResult> {
  const docs = await db.listDocumentsByUser(userId);
  const items = READINESS_TYPES.map((documentType) => {
    const matches = (docs as any[]).filter((d) => d.documentType === documentType);
    let status: 'PRESENT' | 'EXPIRING_SOON' | 'EXPIRED' | 'MISSING' = 'MISSING';
    let nearestExpiry: string | null = null;
    for (const doc of matches) {
      const expiry = expiryStatus(doc.expiresAt);
      if (expiry.label === 'VALID' || expiry.label === 'UNKNOWN') {
        status = 'PRESENT';
        nearestExpiry = doc.expiresAt ? new Date(doc.expiresAt).toISOString() : null;
        break;
      }
      if (expiry.label === 'EXPIRING_SOON' && status === 'MISSING') {
        status = 'EXPIRING_SOON';
        nearestExpiry = doc.expiresAt ? new Date(doc.expiresAt).toISOString() : null;
      } else if (expiry.label === 'EXPIRED' && status === 'MISSING') {
        status = 'EXPIRED';
      }
    }
    const score = status === 'PRESENT' ? 1 : status === 'EXPIRING_SOON' ? 0.5 : 0;
    return { documentType, status, score, count: matches.length, nearestExpiry };
  });

  const total = items.reduce((sum, i) => sum + i.score, 0);
  const documentScorePercent = Math.round((total / items.length) * 100);

  const lists = await db.listChecklistsByUser(userId);
  let checklistItemsTotal = 0;
  let checklistItemsDone = 0;
  let requiredTotal = 0;
  let requiredDone = 0;
  const incompleteRequired: ReadinessResult['checklist']['incompleteRequired'] = [];
  for (const list of lists) {
    const listItems = await db.listChecklistItems(list.id);
    for (const it of listItems as any[]) {
      checklistItemsTotal += 1;
      if (it.isCompleted) checklistItemsDone += 1;
      if (it.isRequired) {
        requiredTotal += 1;
        if (it.isCompleted) {
          requiredDone += 1;
        } else if (incompleteRequired.length < 3) {
          incompleteRequired.push({
            checklistId: list.id,
            checklistTitle: (list as any).title ?? '',
            itemId: it.id,
            title: it.title,
          });
        }
      }
    }
  }
  const checklistScorePercent =
    checklistItemsTotal > 0 ? Math.round((checklistItemsDone / checklistItemsTotal) * 100) : null;

  const combinedScorePercent =
    checklistScorePercent === null
      ? documentScorePercent
      : Math.round(documentScorePercent * 0.6 + checklistScorePercent * 0.4);

  return {
    scorePercent: documentScorePercent,
    combinedScorePercent,
    items,
    documentsTotal: docs.length,
    checklist: {
      scorePercent: checklistScorePercent,
      itemsTotal: checklistItemsTotal,
      itemsDone: checklistItemsDone,
      requiredTotal,
      requiredDone,
      incompleteRequired,
    },
  };
}
