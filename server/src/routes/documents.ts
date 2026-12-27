import { Router } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { db } from '../db';
import { validate, apiError } from '../middleware/validation';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { auditLog } from '../middleware/audit';
import { extractFieldsFromText, expiryStatus, DOCUMENT_LABELS } from '../services/documentOcr';

const router = Router();
router.use(requireAuth);

const MAX_BYTES = 5 * 1024 * 1024;

const documentTypeEnum = z.enum([
  'PAN_CARD',
  'PASSPORT',
  'VISA',
  'OCI_CARD',
  'BANK_STATEMENT',
  'TAX_RETURN',
  'ADDRESS_PROOF',
  'OTHER',
]);

const createSchema = z.object({
  name: z.string().min(1, 'Name is required').max(200).trim(),
  documentType: documentTypeEnum,
  fileName: z.string().max(255).optional(),
  mimeType: z.string().max(100).optional(),
  contentBase64: z.string().max(8_000_000).optional(),
  extractedText: z.string().max(100_000).optional(),
  expiresAt: z.string().optional(),
  notes: z.string().max(500).optional(),
});

const patchSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  documentType: documentTypeEnum.optional(),
  expiresAt: z.string().nullable().optional(),
  notes: z.string().max(500).nullable().optional(),
  extractedFields: z.record(z.string(), z.any()).optional(),
  status: z.enum(['UPLOADED', 'EXTRACTED', 'NEEDS_REVIEW', 'VERIFIED']).optional(),
});

const ocrSchema = z.object({
  text: z.string().min(1, 'OCR text is required').max(100_000),
});

function sanitize(doc: any) {
  if (!doc) return doc;
  const { content, ...rest } = doc;
  void content;
  return {
    ...rest,
    typeLabel: DOCUMENT_LABELS[doc.documentType] ?? doc.documentType,
    hasContent: !!content,
    expiry: expiryStatus(doc.expiresAt),
    extractedText: doc.extractedText ? doc.extractedText.slice(0, 4000) : null,
  };
}

async function assertOwned(req: AuthRequest, id: string, res: any) {
  const doc = await db.findDocumentById(id);
  if (!doc) {
    apiError(res, 404, 'not_found', 'Document not found.');
    return null;
  }
  if (req.user!.role !== 'ADMIN' && doc.userId !== req.user!.userId) {
    apiError(res, 403, 'forbidden', 'You can only access your own documents.');
    return null;
  }
  return doc;
}

/** Extract readable text from an uploaded payload (client OCR text wins). */
function obtainText(data: z.infer<typeof createSchema>, buffer?: Buffer): string | undefined {
  if (data.extractedText?.trim()) return data.extractedText;
  if (buffer && data.mimeType?.startsWith('text/')) {
    return buffer.toString('utf8');
  }
  return undefined;
}

/** POST /api/documents */
router.post(
  '/',
  validate(createSchema),
  auditLog('DOCUMENT_CREATE', 'Document'),
  async (req: AuthRequest, res) => {
    const data = req.body as z.infer<typeof createSchema>;

    let buffer: Buffer | undefined;
    if (data.contentBase64) {
      buffer = Buffer.from(data.contentBase64, 'base64');
      if (buffer.length > MAX_BYTES) {
        apiError(res, 413, 'file_too_large', 'Document exceeds the 5 MB limit.');
        return;
      }
    }

    const text = obtainText(data, buffer);
    const fields = text ? extractFieldsFromText(text, data.documentType) : undefined;
    const status = fields
      ? fields.confidence === 'LOW'
        ? 'NEEDS_REVIEW'
        : 'EXTRACTED'
      : 'UPLOADED';

    const expiresAt = data.expiresAt ? new Date(data.expiresAt) : null;
    const effectiveExpiry =
      expiresAt && !isNaN(expiresAt.getTime()) ? expiresAt : null;

    const doc = await db.createDocument({
      userId: req.user!.userId,
      name: data.name,
      documentType: data.documentType,
      fileName: data.fileName ?? null,
      mimeType: data.mimeType ?? null,
      sizeBytes: buffer ? buffer.length : text ? Buffer.byteLength(text) : 0,
      contentHash: buffer ? crypto.createHash('sha256').update(buffer).digest('hex') : null,
      content: buffer ?? null,
      extractedText: text ?? null,
      extractedFields: fields ?? null,
      status,
      expiresAt: effectiveExpiry ?? (fields?.expiryDate ? new Date(fields.expiryDate) : null),
      notes: data.notes ?? null,
    });

    res.status(201).json({ document: sanitize(doc) });
  }
);

/** GET /api/documents */
router.get('/', async (req: AuthRequest, res) => {
  const docs = await db.listDocumentsByUser(req.user!.userId);
  res.json({ documents: docs.map(sanitize) });
});

const READINESS_TYPES = ['PAN_CARD', 'PASSPORT', 'ADDRESS_PROOF', 'BANK_STATEMENT'] as const;

/**
 * GET /api/documents/readiness
 * Pre-flight readiness score: how many of the core KYC document types are on
 * file (expiring-soon documents count half). Computed from vault metadata.
 */
router.get('/readiness', async (req: AuthRequest, res) => {
  const docs = await db.listDocumentsByUser(req.user!.userId);
  const items = READINESS_TYPES.map((documentType) => {
    const matches = docs.filter((d: any) => d.documentType === documentType);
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

  // Checklist completion across the user's checklists. Also collects the top
  // incomplete REQUIRED items (list order, then item order) so the vault can
  // surface "what's still missing" without a page hop.
  const lists = await db.listChecklistsByUser(req.user!.userId);
  let checklistItemsTotal = 0;
  let checklistItemsDone = 0;
  let requiredTotal = 0;
  let requiredDone = 0;
  const incompleteRequired: Array<{ checklistId: string; checklistTitle: string; itemId: string; title: string }> = [];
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

  res.json({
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
  });
});

/** GET /api/documents/:id */
router.get('/:id', async (req: AuthRequest, res) => {
  const doc = await assertOwned(req, req.params.id, res);
  if (!doc) return;
  res.json({ document: sanitize(doc) });
});

/** GET /api/documents/:id/download */
router.get('/:id/download', async (req: AuthRequest, res) => {
  const doc = await assertOwned(req, req.params.id, res);
  if (!doc) return;
  if (!doc.content) {
    apiError(res, 404, 'no_content', 'No file content is stored for this document.');
    return;
  }
  const body = Buffer.isBuffer(doc.content) ? doc.content : Buffer.from(doc.content as any);
  res.setHeader('Content-Type', doc.mimeType || 'application/octet-stream');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${(doc.fileName || doc.name).replace(/"/g, '')}"`
  );
  res.send(body);
});

/** POST /api/documents/:id/ocr - (re)run extraction from OCR text supplied by the client */
router.post('/:id/ocr', validate(ocrSchema), async (req: AuthRequest, res) => {
  const doc = await assertOwned(req, req.params.id, res);
  if (!doc) return;
  const { text } = req.body as z.infer<typeof ocrSchema>;
  const fields = extractFieldsFromText(text, doc.documentType);
  const updated = await db.updateDocument(doc.id, {
    extractedText: text,
    extractedFields: fields as any,
    status: fields.confidence === 'LOW' ? 'NEEDS_REVIEW' : 'EXTRACTED',
    ...(fields.expiryDate && !doc.expiresAt ? { expiresAt: new Date(fields.expiryDate) } : {}),
  });
  res.json({ document: sanitize(updated) });
});

/** PUT /api/documents/:id */
router.put('/:id', validate(patchSchema), async (req: AuthRequest, res) => {
  const doc = await assertOwned(req, req.params.id, res);
  if (!doc) return;
  const data = req.body as z.infer<typeof patchSchema>;
  const updated = await db.updateDocument(doc.id, {
    ...data,
    ...(data.expiresAt !== undefined
      ? { expiresAt: data.expiresAt ? new Date(data.expiresAt) : null }
      : {}),
    ...(data.extractedFields !== undefined
      ? { extractedFields: data.extractedFields as any }
      : {}),
  });
  res.json({ document: sanitize(updated) });
});

/** DELETE /api/documents/:id */
router.delete('/:id', async (req: AuthRequest, res) => {
  const doc = await assertOwned(req, req.params.id, res);
  if (!doc) return;
  await db.deleteDocument(doc.id);
  res.json({ ok: true });
});

export default router;
