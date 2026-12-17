import { PrismaClient } from '@prisma/client';

/**
 * Database layer.
 *
 * Attempts to connect to PostgreSQL via Prisma when DATABASE_URL is set and
 * reachable. Falls back to a fully functional in-memory store so the demo
 * runs without any external database. The same `db` interface is used by all
 * routes and services, keeping eligibility rules, auth, and data access
 * independent of the underlying storage.
 */

let prisma: PrismaClient | null = null;
let usePrisma = false;

function createPrisma() {
  if (!prisma) {
    prisma = new PrismaClient({
      log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
    });
  }
  return prisma;
}

async function tryConnectPrisma(): Promise<boolean> {
  if (!process.env.DATABASE_URL) return false;
  try {
    const p = createPrisma();
    await p.$connect();
    usePrisma = true;
    // eslint-disable-next-line no-console
    console.log('[db] Connected to PostgreSQL via Prisma');
    return true;
  } catch (err) {
    console.warn(
      '[db] PostgreSQL unavailable, falling back to in-memory store:',
      (err as Error).message
    );
    usePrisma = false;
    return false;
  }
}

// ---------------------------------------------------------------------------
// In-memory store (mirrors the Prisma schema)
// ---------------------------------------------------------------------------

type Json = Record<string, unknown> | Array<unknown> | string | number | boolean | null;

function uid(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
function now(): Date {
  return new Date();
}

interface StoreUser {
  id: string;
  email: string;
  passwordHash: string;
  name?: string | null;
  role: string;
  emailVerified: boolean;
  // MFA fields
  mfaEnabled: boolean;
  mfaSecret?: string | null;
  mfaRecoveryCodes: string[];
  createdAt: Date;
  updatedAt: Date;
  // Account lockout fields
  failedLoginAttempts: number;
  lockoutUntil?: Date | null;
}
interface StoreSession {
  id: string;
  userId: string;
  userAgent?: string | null;
  ip?: string | null;
  createdAt: Date;
  lastSeenAt: Date;
  revokedAt?: Date | null;
}
interface StoreGoal {
  id: string;
  userId: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  monthlyContribution: number;
  expectedReturnPct: number;
  targetDate: Date;
  notes?: string | null;
  createdAt: Date;
  updatedAt: Date;
}
interface StoreFamilyProfile {
  id: string;
  ownerUserId: string;
  name: string;
  relationship: string;
  countryOfResidence: string;
  residencyStatus: string;
  dateOfBirth?: Date | null;
  notes?: string | null;
  createdAt: Date;
  updatedAt: Date;
}
interface StoreDocument {
  id: string;
  userId: string;
  name: string;
  documentType: string;
  fileName?: string | null;
  mimeType?: string | null;
  sizeBytes: number;
  contentHash?: string | null;
  content?: Buffer | null;
  extractedText?: string | null;
  extractedFields?: Record<string, unknown> | null;
  status: string;
  expiresAt?: Date | null;
  notes?: string | null;
  createdAt: Date;
  updatedAt: Date;
}
interface StoreAdvisorClient {
  id: string;
  advisorUserId: string;
  clientUserId: string;
  status: string;
  note?: string | null;
  createdAt: Date;
  updatedAt: Date;
}
interface StorePasskeyCredential {
  id: string;
  userId: string;
  publicKey: string;
  counter: number;
  transports: string[];
  name?: string | null;
  createdAt: Date;
  lastUsedAt?: Date | null;
}
interface StoreAdvisorNote {
  id: string;
  linkId: string;
  advisorUserId: string;
  clientUserId: string;
  body: string;
  createdAt: Date;
}
interface StoreUserProfile {
  id: string;
  userId: string;
  countryOfResidence: string;
  residencyStatus: string;
  investmentObjectives: string[];
  riskPreference: string;
  investmentAmountRange: string;
  repatriationPreference: string;
  existingBanking: string[];
  completedOnboarding: boolean;
  createdAt: Date;
  updatedAt: Date;
}
interface StoreInvestmentCategory {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  riskLevel?: string | null;
  liquidity?: string | null;
  repatriation?: string | null;
  taxComplexity?: string | null;
  accountRequirements?: string | null;
  officialSources: string[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
interface StoreEligibilityRule {
  id: string;
  ruleId: string;
  categoryId: string;
  jurisdiction: string;
  investorCategory: string;
  conditions: Json;
  outcome: string;
  explanation: string;
  conditionsDetail?: string | null;
  exceptions?: string | null;
  accountType?: string | null;
  documentation?: string | null;
  repatriation?: string | null;
  taxConsiderations?: string | null;
  sourceUrl?: string | null;
  sourceName?: string | null;
  effectiveFrom?: Date | null;
  effectiveTo?: Date | null;
  lastVerified?: Date | null;
  status: string;
  version: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
interface StoreRegulatorySource {
  id: string;
  name: string;
  url: string;
  type: string;
  country: string;
  lastChecked?: Date | null;
  isReliable: boolean;
  createdAt: Date;
}
interface StoreEligibilityCheck {
  id: string;
  userId: string;
  categoryId?: string | null;
  countryOfResidence: string;
  residencyStatus: string;
  investmentAmount?: string | null;
  repatriationPreference?: string | null;
  overallOutcome: string;
  summary?: string | null;
  createdAt: Date;
}
interface StoreEligibilityResult {
  id: string;
  checkId: string;
  ruleId?: string | null;
  category: string;
  outcome: string;
  explanation: string;
  conditions?: string | null;
  exceptions?: string | null;
  accountType?: string | null;
  documentation?: string | null;
  repatriation?: string | null;
  taxConsiderations?: string | null;
  sourceUrl?: string | null;
  sourceName?: string | null;
  effectiveFrom?: Date | null;
  effectiveTo?: Date | null;
  lastVerified?: Date | null;
  status: string;
  reviewStatus: string;
  version: number;
  isIllustrative: boolean;
  createdAt: Date;
}
interface StoreChecklist {
  id: string;
  userId: string;
  title: string;
  category?: string | null;
  isCompleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}
interface StoreChecklistItem {
  id: string;
  checklistId: string;
  title: string;
  description?: string | null;
  isRequired: boolean;
  isConditional: boolean;
  isCompleted: boolean;
  category?: string | null;
  order: number;
  createdAt: Date;
}
interface StoreSavedInvestment {
  id: string;
  userId: string;
  categoryId: string;
  notes?: string | null;
  createdAt: Date;
}
interface StoreRegulatoryUpdate {
  id: string;
  title: string;
  summary: string;
  sourceUrl?: string | null;
  publishedAt: Date;
  isActive: boolean;
}
interface StoreChatConversation {
  id: string;
  userId?: string | null;
  title?: string | null;
  createdAt: Date;
  updatedAt: Date;
}
interface StoreChatMessage {
  id: string;
  conversationId: string;
  role: string;
  content: string;
  sources: string[];
  createdAt: Date;
}
interface StoreAuditLog {
  id: string;
  action: string;
  entity: string;
  entityId?: string | null;
  userId?: string | null;
  metadata?: Json | null;
  createdAt: Date;
}
interface StoreWatchlistSubscription {
  id: string;
  userId: string;
  country: string;
  residencyStatus: string;
  emailAlerts: boolean;
  createdAt: Date;
}
interface StoreNotification {
  id: string;
  userId: string;
  type: string;
  title: string;
  message: string;
  ruleId?: string | null;
  metadata?: Json | null;
  readAt?: Date | null;
  createdAt: Date;
}
interface StoreRuleReport {
  id: string;
  ruleId: string;
  ruleInternalId?: string | null;
  userId: string;
  reason: string;
  details?: string | null;
  status: string;
  createdAt: Date;
  resolvedAt?: Date | null;
  resolvedBy?: string | null;
}
interface StoreHolding {
  id: string;
  userId: string;
  name: string;
  symbol?: string | null;
  assetType: string;
  units: number;
  avgCost: number;
  currentPrice?: number | null;
  accountType: string;
  purchaseDate?: Date | null;
  notes?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

class MemoryDb {
  users = new Map<string, StoreUser>();
  userProfiles = new Map<string, StoreUserProfile>();
  investmentCategories = new Map<string, StoreInvestmentCategory>();
  eligibilityRules = new Map<string, StoreEligibilityRule>();
  regulatorySources = new Map<string, StoreRegulatorySource>();
  eligibilityChecks = new Map<string, StoreEligibilityCheck>();
  eligibilityResults = new Map<string, StoreEligibilityResult>();
  checklists = new Map<string, StoreChecklist>();
  checklistItems = new Map<string, StoreChecklistItem>();
  savedInvestments = new Map<string, StoreSavedInvestment>();
  regulatoryUpdates = new Map<string, StoreRegulatoryUpdate>();
  chatConversations = new Map<string, StoreChatConversation>();
  chatMessages = new Map<string, StoreChatMessage>();
  auditLogs = new Map<string, StoreAuditLog>();
  watchlistSubscriptions = new Map<string, StoreWatchlistSubscription>();
  notifications = new Map<string, StoreNotification>();
  ruleReports = new Map<string, StoreRuleReport>();
  holdings = new Map<string, StoreHolding>();
  sessions = new Map<string, StoreSession>();
  goals = new Map<string, StoreGoal>();
  familyProfiles = new Map<string, StoreFamilyProfile>();
  documents = new Map<string, StoreDocument>();
  advisorClients = new Map<string, StoreAdvisorClient>();
  advisorNotes = new Map<string, StoreAdvisorNote>();
  passkeyCredentials = new Map<string, StorePasskeyCredential>();

  // ---- User ----
  async createUser(data: Partial<StoreUser>): Promise<StoreUser> {
    const id = data.id || uid();
    const user: StoreUser = {
      id,
      email: data.email!,
      passwordHash: data.passwordHash!,
      name: data.name ?? null,
      role: data.role ?? 'USER',
      emailVerified: data.emailVerified ?? false,
      mfaEnabled: data.mfaEnabled ?? false,
      mfaSecret: data.mfaSecret ?? null,
      mfaRecoveryCodes: data.mfaRecoveryCodes ? [...data.mfaRecoveryCodes] : [],
      failedLoginAttempts: data.failedLoginAttempts ?? 0,
      lockoutUntil: data.lockoutUntil ?? null,
      createdAt: data.createdAt ?? now(),
      updatedAt: now(),
    };
    this.users.set(id, user);
    return { ...user };
  }
  async findUserByEmail(email: string): Promise<StoreUser | null> {
    const found = [...this.users.values()].find(
      (u) => u.email.toLowerCase() === email.toLowerCase()
    );
    return found ? { ...found } : null;
  }
  async findUserById(id: string): Promise<StoreUser | null> {
    const found = this.users.get(id);
    return found ? { ...found } : null;
  }
  async updateUser(id: string, data: Partial<StoreUser>): Promise<StoreUser | null> {
    const existing = this.users.get(id);
    if (!existing) return null;
    const updated: StoreUser = { ...existing, ...data, updatedAt: now() };
    this.users.set(id, updated);
    return { ...updated };
  }
  async deleteUser(id: string): Promise<boolean> {
    return this.users.delete(id);
  }
  async listUsers(): Promise<StoreUser[]> {
    return [...this.users.values()].map((u) => ({ ...u }));
  }

  // ---- UserProfile ----
  async createUserProfile(data: Partial<StoreUserProfile>): Promise<StoreUserProfile> {
    const id = data.id || uid();
    const profile: StoreUserProfile = {
      id,
      userId: data.userId!,
      countryOfResidence: data.countryOfResidence!,
      residencyStatus: data.residencyStatus!,
      investmentObjectives: data.investmentObjectives ?? [],
      riskPreference: data.riskPreference!,
      investmentAmountRange: data.investmentAmountRange!,
      repatriationPreference: data.repatriationPreference!,
      existingBanking: data.existingBanking ?? [],
      completedOnboarding: data.completedOnboarding ?? false,
      createdAt: data.createdAt ?? now(),
      updatedAt: now(),
    };
    this.userProfiles.set(id, profile);
    return { ...profile };
  }
  async findUserProfileByUserId(userId: string): Promise<StoreUserProfile | null> {
    const found = [...this.userProfiles.values()].find((p) => p.userId === userId);
    return found ? { ...found } : null;
  }
  async updateUserProfile(
    userId: string,
    data: Partial<StoreUserProfile>
  ): Promise<StoreUserProfile | null> {
    const existing = await this.findUserProfileByUserId(userId);
    if (!existing) return null;
    const updated: StoreUserProfile = {
      ...existing,
      id: existing.id,
      updatedAt: now(),
      ...(data.countryOfResidence !== undefined
        ? { countryOfResidence: data.countryOfResidence }
        : {}),
      ...(data.residencyStatus !== undefined ? { residencyStatus: data.residencyStatus } : {}),
      ...(data.investmentObjectives !== undefined
        ? { investmentObjectives: data.investmentObjectives }
        : {}),
      ...(data.riskPreference !== undefined ? { riskPreference: data.riskPreference } : {}),
      ...(data.investmentAmountRange !== undefined
        ? { investmentAmountRange: data.investmentAmountRange }
        : {}),
      ...(data.repatriationPreference !== undefined
        ? { repatriationPreference: data.repatriationPreference }
        : {}),
      ...(data.existingBanking !== undefined ? { existingBanking: data.existingBanking } : {}),
      ...(data.completedOnboarding !== undefined
        ? { completedOnboarding: data.completedOnboarding }
        : {}),
    };
    this.userProfiles.set(existing.id, updated);
    return { ...updated };
  }

  // ---- InvestmentCategory ----
  async createInvestmentCategory(
    data: Partial<StoreInvestmentCategory>
  ): Promise<StoreInvestmentCategory> {
    const id = data.id || uid();
    const cat: StoreInvestmentCategory = {
      id,
      name: data.name!,
      slug: data.slug!,
      description: data.description ?? null,
      riskLevel: data.riskLevel ?? null,
      liquidity: data.liquidity ?? null,
      repatriation: data.repatriation ?? null,
      taxComplexity: data.taxComplexity ?? null,
      accountRequirements: data.accountRequirements ?? null,
      officialSources: data.officialSources ?? [],
      isActive: data.isActive ?? true,
      createdAt: data.createdAt ?? now(),
      updatedAt: now(),
    };
    this.investmentCategories.set(id, cat);
    return { ...cat };
  }
  async findInvestmentCategoryById(id: string): Promise<StoreInvestmentCategory | null> {
    const found = this.investmentCategories.get(id);
    return found ? { ...found } : null;
  }
  async findInvestmentCategoryBySlug(slug: string): Promise<StoreInvestmentCategory | null> {
    const found = [...this.investmentCategories.values()].find((c) => c.slug === slug);
    return found ? { ...found } : null;
  }
  async listInvestmentCategories(onlyActive = true): Promise<StoreInvestmentCategory[]> {
    return [...this.investmentCategories.values()]
      .filter((c) => !onlyActive || c.isActive)
      .map((c) => ({ ...c }));
  }
  async updateInvestmentCategory(
    id: string,
    data: Partial<StoreInvestmentCategory>
  ): Promise<StoreInvestmentCategory | null> {
    const existing = this.investmentCategories.get(id);
    if (!existing) return null;
    const updated: StoreInvestmentCategory = { ...existing, ...data, updatedAt: now() };
    this.investmentCategories.set(id, updated);
    return { ...updated };
  }
  async deleteInvestmentCategory(id: string): Promise<boolean> {
    return this.investmentCategories.delete(id);
  }

  // ---- EligibilityRule ----
  async createEligibilityRule(data: Partial<StoreEligibilityRule>): Promise<StoreEligibilityRule> {
    const id = data.id || uid();
    const rule: StoreEligibilityRule = {
      id,
      ruleId: data.ruleId!,
      categoryId: data.categoryId!,
      jurisdiction: data.jurisdiction!,
      investorCategory: data.investorCategory!,
      conditions: data.conditions ?? {},
      outcome: data.outcome!,
      explanation: data.explanation!,
      conditionsDetail: data.conditionsDetail ?? null,
      exceptions: data.exceptions ?? null,
      accountType: data.accountType ?? null,
      documentation: data.documentation ?? null,
      repatriation: data.repatriation ?? null,
      taxConsiderations: data.taxConsiderations ?? null,
      sourceUrl: data.sourceUrl ?? null,
      sourceName: data.sourceName ?? null,
      effectiveFrom: data.effectiveFrom ?? null,
      effectiveTo: data.effectiveTo ?? null,
      lastVerified: data.lastVerified ?? null,
      status: data.status ?? 'DRAFT',
      version: data.version ?? 1,
      isActive: data.isActive ?? true,
      createdAt: data.createdAt ?? now(),
      updatedAt: now(),
    };
    this.eligibilityRules.set(id, rule);
    return { ...rule };
  }
  async findEligibilityRuleById(id: string): Promise<StoreEligibilityRule | null> {
    const found = this.eligibilityRules.get(id);
    return found ? { ...found } : null;
  }
  async findEligibilityRuleByRuleId(ruleId: string): Promise<StoreEligibilityRule | null> {
    const found = [...this.eligibilityRules.values()].find((r) => r.ruleId === ruleId);
    return found ? { ...found } : null;
  }
  async listEligibilityRules(filter?: {
    categoryId?: string;
    jurisdiction?: string;
    investorCategory?: string;
    isActive?: boolean;
    status?: string;
  }): Promise<StoreEligibilityRule[]> {
    let rules = [...this.eligibilityRules.values()];
    if (filter) {
      if (filter.categoryId) rules = rules.filter((r) => r.categoryId === filter.categoryId);
      if (filter.jurisdiction) rules = rules.filter((r) => r.jurisdiction === filter.jurisdiction);
      if (filter.investorCategory)
        rules = rules.filter((r) => r.investorCategory === filter.investorCategory);
      if (filter.isActive !== undefined)
        rules = rules.filter((r) => r.isActive === filter.isActive);
      if (filter.status) rules = rules.filter((r) => r.status === filter.status);
    }
    return rules.map((r) => ({
      ...r,
      conditions: Array.isArray(r.conditions)
        ? [...r.conditions]
        : r.conditions && typeof r.conditions === 'object'
          ? { ...r.conditions }
          : r.conditions,
    }));
  }
  async updateEligibilityRule(
    id: string,
    data: Partial<StoreEligibilityRule>
  ): Promise<StoreEligibilityRule | null> {
    const existing = this.eligibilityRules.get(id);
    if (!existing) return null;
    const updated: StoreEligibilityRule = { ...existing, ...data, id, updatedAt: now() };
    if (data.conditions && typeof data.conditions === 'object' && !Array.isArray(data.conditions)) {
      updated.conditions = { ...data.conditions };
    }
    this.eligibilityRules.set(id, updated);
    return { ...updated };
  }
  async deleteEligibilityRule(id: string): Promise<boolean> {
    return this.eligibilityRules.delete(id);
  }

  // ---- RegulatorySource ----
  async createRegulatorySource(
    data: Partial<StoreRegulatorySource>
  ): Promise<StoreRegulatorySource> {
    const id = data.id || uid();
    const src: StoreRegulatorySource = {
      id,
      name: data.name!,
      url: data.url!,
      type: data.type!,
      country: data.country!,
      lastChecked: data.lastChecked ?? null,
      isReliable: data.isReliable ?? true,
      createdAt: data.createdAt ?? now(),
    };
    this.regulatorySources.set(id, src);
    return { ...src };
  }
  async listRegulatorySources(): Promise<StoreRegulatorySource[]> {
    return [...this.regulatorySources.values()].map((s) => ({ ...s }));
  }

  // ---- EligibilityCheck ----
  async createEligibilityCheck(
    data: Partial<StoreEligibilityCheck>
  ): Promise<StoreEligibilityCheck> {
    const id = data.id || uid();
    const check: StoreEligibilityCheck = {
      id,
      userId: data.userId!,
      categoryId: data.categoryId ?? null,
      countryOfResidence: data.countryOfResidence!,
      residencyStatus: data.residencyStatus!,
      investmentAmount: data.investmentAmount ?? null,
      repatriationPreference: data.repatriationPreference ?? null,
      overallOutcome: data.overallOutcome!,
      summary: data.summary ?? null,
      createdAt: data.createdAt ?? now(),
    };
    this.eligibilityChecks.set(id, check);
    return { ...check };
  }
  async findEligibilityCheckById(id: string): Promise<StoreEligibilityCheck | null> {
    const found = this.eligibilityChecks.get(id);
    return found ? { ...found } : null;
  }
  async listEligibilityChecksByUser(userId: string): Promise<StoreEligibilityCheck[]> {
    return [...this.eligibilityChecks.values()]
      .filter((c) => c.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((c) => ({ ...c }));
  }
  async deleteEligibilityCheck(id: string): Promise<boolean> {
    // cascade results
    for (const [rid, r] of this.eligibilityResults) {
      if (r.checkId === id) this.eligibilityResults.delete(rid);
    }
    return this.eligibilityChecks.delete(id);
  }

  // ---- EligibilityResult ----
  async createEligibilityResult(
    data: Partial<StoreEligibilityResult>
  ): Promise<StoreEligibilityResult> {
    const id = data.id || uid();
    const result: StoreEligibilityResult = {
      id,
      checkId: data.checkId!,
      ruleId: data.ruleId ?? null,
      category: data.category!,
      outcome: data.outcome!,
      explanation: data.explanation!,
      conditions: data.conditions ?? null,
      exceptions: data.exceptions ?? null,
      accountType: data.accountType ?? null,
      documentation: data.documentation ?? null,
      repatriation: data.repatriation ?? null,
      taxConsiderations: data.taxConsiderations ?? null,
      sourceUrl: data.sourceUrl ?? null,
      sourceName: data.sourceName ?? null,
      effectiveFrom: data.effectiveFrom ?? null,
      effectiveTo: data.effectiveTo ?? null,
      lastVerified: data.lastVerified ?? null,
      status: data.status ?? 'DRAFT',
      reviewStatus:
        data.reviewStatus ??
        (data.status === 'PUBLISHED' ? 'VERIFIED' : data.status === 'ARCHIVED' ? 'OUTDATED' : 'ILLUSTRATIVE'),
      version: data.version!,
      isIllustrative: data.isIllustrative ?? false,
      createdAt: data.createdAt ?? now(),
    };
    this.eligibilityResults.set(id, result);
    return { ...result };
  }
  async listEligibilityResultsByCheck(checkId: string): Promise<StoreEligibilityResult[]> {
    return [...this.eligibilityResults.values()]
      .filter((r) => r.checkId === checkId)
      .map((r) => ({ ...r }));
  }

  // ---- Checklist ----
  async createChecklist(data: Partial<StoreChecklist>): Promise<StoreChecklist> {
    const id = data.id || uid();
    const list: StoreChecklist = {
      id,
      userId: data.userId!,
      title: data.title!,
      category: data.category ?? null,
      isCompleted: data.isCompleted ?? false,
      createdAt: data.createdAt ?? now(),
      updatedAt: now(),
    };
    this.checklists.set(id, list);
    return { ...list };
  }
  async findChecklistById(id: string): Promise<StoreChecklist | null> {
    const found = this.checklists.get(id);
    return found ? { ...found } : null;
  }
  async listChecklistsByUser(userId: string): Promise<StoreChecklist[]> {
    return [...this.checklists.values()]
      .filter((c) => c.userId === userId)
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
      .map((c) => ({ ...c }));
  }
  async updateChecklist(id: string, data: Partial<StoreChecklist>): Promise<StoreChecklist | null> {
    const existing = this.checklists.get(id);
    if (!existing) return null;
    const updated: StoreChecklist = { ...existing, ...data, updatedAt: now() };
    this.checklists.set(id, updated);
    return { ...updated };
  }
  async deleteChecklist(id: string): Promise<boolean> {
    for (const [iid, it] of this.checklistItems) {
      if (it.checklistId === id) this.checklistItems.delete(iid);
    }
    return this.checklists.delete(id);
  }

  // ---- ChecklistItem ----
  async createChecklistItem(data: Partial<StoreChecklistItem>): Promise<StoreChecklistItem> {
    const id = data.id || uid();
    const item: StoreChecklistItem = {
      id,
      checklistId: data.checklistId!,
      title: data.title!,
      description: data.description ?? null,
      isRequired: data.isRequired ?? false,
      isConditional: data.isConditional ?? true,
      isCompleted: data.isCompleted ?? false,
      category: data.category ?? null,
      order: data.order ?? 0,
      createdAt: data.createdAt ?? now(),
    };
    this.checklistItems.set(id, item);
    return { ...item };
  }
  async listChecklistItems(checklistId: string): Promise<StoreChecklistItem[]> {
    return [...this.checklistItems.values()]
      .filter((i) => i.checklistId === checklistId)
      .sort((a, b) => a.order - b.order)
      .map((i) => ({ ...i }));
  }
  async updateChecklistItem(
    id: string,
    data: Partial<StoreChecklistItem>
  ): Promise<StoreChecklistItem | null> {
    const existing = this.checklistItems.get(id);
    if (!existing) return null;
    const updated: StoreChecklistItem = { ...existing, ...data, id };
    this.checklistItems.set(id, updated);
    return { ...updated };
  }
  async deleteChecklistItem(id: string): Promise<boolean> {
    return this.checklistItems.delete(id);
  }

  // ---- SavedInvestment ----
  async createSavedInvestment(data: Partial<StoreSavedInvestment>): Promise<StoreSavedInvestment> {
    const id = data.id || uid();
    const saved: StoreSavedInvestment = {
      id,
      userId: data.userId!,
      categoryId: data.categoryId!,
      notes: data.notes ?? null,
      createdAt: data.createdAt ?? now(),
    };
    this.savedInvestments.set(id, saved);
    return { ...saved };
  }
  async listSavedInvestmentsByUser(userId: string): Promise<StoreSavedInvestment[]> {
    return [...this.savedInvestments.values()]
      .filter((s) => s.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((s) => ({ ...s }));
  }
  async findSavedInvestmentById(id: string): Promise<StoreSavedInvestment | null> {
    const found = this.savedInvestments.get(id);
    return found ? { ...found } : null;
  }
  async deleteSavedInvestment(id: string): Promise<boolean> {
    return this.savedInvestments.delete(id);
  }

  // ---- RegulatoryUpdate ----
  async createRegulatoryUpdate(
    data: Partial<StoreRegulatoryUpdate>
  ): Promise<StoreRegulatoryUpdate> {
    const id = data.id || uid();
    const up: StoreRegulatoryUpdate = {
      id,
      title: data.title!,
      summary: data.summary!,
      sourceUrl: data.sourceUrl ?? null,
      publishedAt: data.publishedAt ?? now(),
      isActive: data.isActive ?? true,
    };
    this.regulatoryUpdates.set(id, up);
    return { ...up };
  }
  async listRegulatoryUpdates(onlyActive = true): Promise<StoreRegulatoryUpdate[]> {
    return [...this.regulatoryUpdates.values()]
      .filter((u) => !onlyActive || u.isActive)
      .sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime())
      .map((u) => ({ ...u }));
  }

  // ---- ChatConversation ----
  async createChatConversation(
    data: Partial<StoreChatConversation>
  ): Promise<StoreChatConversation> {
    const id = data.id || uid();
    const conv: StoreChatConversation = {
      id,
      userId: data.userId ?? null,
      title: data.title ?? null,
      createdAt: data.createdAt ?? now(),
      updatedAt: now(),
    };
    this.chatConversations.set(id, conv);
    return { ...conv };
  }
  async findChatConversationById(id: string): Promise<StoreChatConversation | null> {
    const found = this.chatConversations.get(id);
    return found ? { ...found } : null;
  }
  async listChatConversations(userId?: string): Promise<StoreChatConversation[]> {
    return [...this.chatConversations.values()]
      .filter((c) => (userId ? c.userId === userId : true))
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
      .map((c) => ({ ...c }));
  }
  async updateChatConversation(
    id: string,
    data: Partial<StoreChatConversation>
  ): Promise<StoreChatConversation | null> {
    const existing = this.chatConversations.get(id);
    if (!existing) return null;
    const updated: StoreChatConversation = { ...existing, ...data, updatedAt: now() };
    this.chatConversations.set(id, updated);
    return { ...updated };
  }

  // ---- ChatMessage ----
  async createChatMessage(data: Partial<StoreChatMessage>): Promise<StoreChatMessage> {
    const id = data.id || uid();
    const msg: StoreChatMessage = {
      id,
      conversationId: data.conversationId!,
      role: data.role!,
      content: data.content!,
      sources: data.sources ?? [],
      createdAt: data.createdAt ?? now(),
    };
    this.chatMessages.set(id, msg);
    return { ...msg };
  }
  async listChatMessages(conversationId: string): Promise<StoreChatMessage[]> {
    return [...this.chatMessages.values()]
      .filter((m) => m.conversationId === conversationId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map((m) => ({ ...m }));
  }

  // ---- AuditLog ----
  async createAuditLog(data: Partial<StoreAuditLog>): Promise<StoreAuditLog> {
    const id = data.id || uid();
    const log: StoreAuditLog = {
      id,
      action: data.action!,
      entity: data.entity!,
      entityId: data.entityId ?? null,
      userId: data.userId ?? null,
      metadata: data.metadata ?? null,
      createdAt: data.createdAt ?? now(),
    };
    this.auditLogs.set(id, log);
    return { ...log };
  }
  async listAuditLogs(filter?: {
    userId?: string;
    entity?: string;
    entityId?: string;
    action?: string;
    limit?: number;
  }): Promise<StoreAuditLog[]> {
    let logs = [...this.auditLogs.values()];
    if (filter) {
      if (filter.userId) logs = logs.filter((l) => l.userId === filter.userId);
      if (filter.entity) logs = logs.filter((l) => l.entity === filter.entity);
      if (filter.entityId) logs = logs.filter((l) => l.entityId === filter.entityId);
      if (filter.action) logs = logs.filter((l) => l.action === filter.action);
    }
    return logs
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, filter?.limit ?? 100)
      .map((l) => ({ ...l }));
  }

  async $disconnect(): Promise<void> {
    // no-op for in-memory
  }

  // ---- WatchlistSubscription ----
  async createWatchlistSubscription(
    data: Partial<StoreWatchlistSubscription>
  ): Promise<StoreWatchlistSubscription> {
    const existing = [...this.watchlistSubscriptions.values()].find(
      (s) =>
        s.userId === data.userId &&
        s.country === data.country &&
        s.residencyStatus === data.residencyStatus
    );
    if (existing) return { ...existing };
    const id = data.id || uid();
    const sub: StoreWatchlistSubscription = {
      id,
      userId: data.userId!,
      country: data.country!,
      residencyStatus: data.residencyStatus!,
      emailAlerts: data.emailAlerts ?? true,
      createdAt: data.createdAt ?? now(),
    };
    this.watchlistSubscriptions.set(id, sub);
    return { ...sub };
  }
  async listWatchlistSubscriptionsByUser(userId: string): Promise<StoreWatchlistSubscription[]> {
    return [...this.watchlistSubscriptions.values()]
      .filter((s) => s.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((s) => ({ ...s }));
  }
  async listAllWatchlistSubscriptions(): Promise<StoreWatchlistSubscription[]> {
    return [...this.watchlistSubscriptions.values()].map((s) => ({ ...s }));
  }
  async findWatchlistSubscriptionById(id: string): Promise<StoreWatchlistSubscription | null> {
    const found = this.watchlistSubscriptions.get(id);
    return found ? { ...found } : null;
  }
  async deleteWatchlistSubscription(id: string): Promise<boolean> {
    return this.watchlistSubscriptions.delete(id);
  }

  // ---- Notification ----
  async createNotification(data: Partial<StoreNotification>): Promise<StoreNotification> {
    const id = data.id || uid();
    const notification: StoreNotification = {
      id,
      userId: data.userId!,
      type: data.type ?? 'SYSTEM',
      title: data.title!,
      message: data.message!,
      ruleId: data.ruleId ?? null,
      metadata: data.metadata ?? null,
      readAt: data.readAt ?? null,
      createdAt: data.createdAt ?? now(),
    };
    this.notifications.set(id, notification);
    return { ...notification };
  }
  async listNotificationsByUser(userId: string): Promise<StoreNotification[]> {
    return [...this.notifications.values()]
      .filter((n) => n.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, 100)
      .map((n) => ({ ...n }));
  }
  async countUnreadNotifications(userId: string): Promise<number> {
    let count = 0;
    for (const n of this.notifications.values()) {
      if (n.userId === userId && !n.readAt) count++;
    }
    return count;
  }
  async markNotificationRead(id: string): Promise<StoreNotification | null> {
    const existing = this.notifications.get(id);
    if (!existing) return null;
    const updated: StoreNotification = { ...existing, readAt: existing.readAt ?? now() };
    this.notifications.set(id, updated);
    return { ...updated };
  }
  async markAllNotificationsRead(userId: string): Promise<number> {
    let count = 0;
    for (const [id, n] of this.notifications) {
      if (n.userId === userId && !n.readAt) {
        this.notifications.set(id, { ...n, readAt: now() });
        count++;
      }
    }
    return count;
  }

  // ---- RuleReport ----
  async createRuleReport(data: Partial<StoreRuleReport>): Promise<StoreRuleReport> {
    const id = data.id || uid();
    const report: StoreRuleReport = {
      id,
      ruleId: data.ruleId!,
      ruleInternalId: data.ruleInternalId ?? null,
      userId: data.userId!,
      reason: data.reason!,
      details: data.details ?? null,
      status: data.status ?? 'OPEN',
      createdAt: data.createdAt ?? now(),
      resolvedAt: data.resolvedAt ?? null,
      resolvedBy: data.resolvedBy ?? null,
    };
    this.ruleReports.set(id, report);
    return { ...report };
  }
  async listRuleReports(filter?: { status?: string }): Promise<StoreRuleReport[]> {
    let reports = [...this.ruleReports.values()];
    if (filter?.status) reports = reports.filter((r) => r.status === filter.status);
    return reports
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((r) => ({ ...r }));
  }
  async findRuleReportById(id: string): Promise<StoreRuleReport | null> {
    const found = this.ruleReports.get(id);
    return found ? { ...found } : null;
  }
  async updateRuleReport(id: string, data: Partial<StoreRuleReport>): Promise<StoreRuleReport | null> {
    const existing = this.ruleReports.get(id);
    if (!existing) return null;
    const updated: StoreRuleReport = { ...existing, ...data, id };
    this.ruleReports.set(id, updated);
    return { ...updated };
  }

  // ---- Holding ----
  async createHolding(data: Partial<StoreHolding>): Promise<StoreHolding> {
    const id = data.id || uid();
    const holding: StoreHolding = {
      id,
      userId: data.userId!,
      name: data.name!,
      symbol: data.symbol ?? null,
      assetType: data.assetType!,
      units: data.units!,
      avgCost: data.avgCost!,
      currentPrice: data.currentPrice ?? null,
      accountType: data.accountType ?? 'NRO',
      purchaseDate: data.purchaseDate ?? null,
      notes: data.notes ?? null,
      createdAt: data.createdAt ?? now(),
      updatedAt: now(),
    };
    this.holdings.set(id, holding);
    return { ...holding };
  }
  async listHoldingsByUser(userId: string): Promise<StoreHolding[]> {
    return [...this.holdings.values()]
      .filter((h) => h.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((h) => ({ ...h }));
  }
  async findHoldingById(id: string): Promise<StoreHolding | null> {
    const found = this.holdings.get(id);
    return found ? { ...found } : null;
  }
  async updateHolding(id: string, data: Partial<StoreHolding>): Promise<StoreHolding | null> {
    const existing = this.holdings.get(id);
    if (!existing) return null;
    const updated: StoreHolding = { ...existing, ...data, id, updatedAt: now() };
    this.holdings.set(id, updated);
    return { ...updated };
  }
  async deleteHolding(id: string): Promise<boolean> {
    return this.holdings.delete(id);
  }

  // ---- Session ----
  async createSession(data: Partial<StoreSession>): Promise<StoreSession> {
    const id = data.id || uid();
    const session: StoreSession = {
      id,
      userId: data.userId!,
      userAgent: data.userAgent ?? null,
      ip: data.ip ?? null,
      createdAt: data.createdAt ?? now(),
      lastSeenAt: data.lastSeenAt ?? now(),
      revokedAt: data.revokedAt ?? null,
    };
    this.sessions.set(id, session);
    return { ...session };
  }
  async findSessionById(id: string): Promise<StoreSession | null> {
    const found = this.sessions.get(id);
    return found ? { ...found } : null;
  }
  async listSessionsByUser(userId: string): Promise<StoreSession[]> {
    return [...this.sessions.values()]
      .filter((s) => s.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((s) => ({ ...s }));
  }
  async touchSession(id: string): Promise<StoreSession | null> {
    const existing = this.sessions.get(id);
    if (!existing) return null;
    const updated: StoreSession = { ...existing, lastSeenAt: now() };
    this.sessions.set(id, updated);
    return { ...updated };
  }
  async revokeSession(id: string): Promise<StoreSession | null> {
    const existing = this.sessions.get(id);
    if (!existing) return null;
    const updated: StoreSession = {
      ...existing,
      revokedAt: existing.revokedAt ?? now(),
    };
    this.sessions.set(id, updated);
    return { ...updated };
  }
  async revokeAllSessions(userId: string, exceptId?: string): Promise<number> {
    let count = 0;
    for (const [id, s] of this.sessions) {
      if (s.userId === userId && s.id !== exceptId && !s.revokedAt) {
        this.sessions.set(id, { ...s, revokedAt: now() });
        count++;
      }
    }
    return count;
  }

  // ---- Goal ----
  async createGoal(data: Partial<StoreGoal>): Promise<StoreGoal> {
    const id = data.id || uid();
    const goal: StoreGoal = {
      id,
      userId: data.userId!,
      name: data.name!,
      targetAmount: data.targetAmount!,
      currentAmount: data.currentAmount ?? 0,
      monthlyContribution: data.monthlyContribution ?? 0,
      expectedReturnPct: data.expectedReturnPct ?? 12,
      targetDate: data.targetDate!,
      notes: data.notes ?? null,
      createdAt: data.createdAt ?? now(),
      updatedAt: now(),
    };
    this.goals.set(id, goal);
    return { ...goal };
  }
  async listGoalsByUser(userId: string): Promise<StoreGoal[]> {
    return [...this.goals.values()]
      .filter((g) => g.userId === userId)
      .sort((a, b) => a.targetDate.getTime() - b.targetDate.getTime())
      .map((g) => ({ ...g }));
  }
  async findGoalById(id: string): Promise<StoreGoal | null> {
    const found = this.goals.get(id);
    return found ? { ...found } : null;
  }
  async updateGoal(id: string, data: Partial<StoreGoal>): Promise<StoreGoal | null> {
    const existing = this.goals.get(id);
    if (!existing) return null;
    const updated: StoreGoal = { ...existing, ...data, id, updatedAt: now() };
    this.goals.set(id, updated);
    return { ...updated };
  }
  async deleteGoal(id: string): Promise<boolean> {
    return this.goals.delete(id);
  }

  // ---- FamilyProfile ----
  async createFamilyProfile(data: Partial<StoreFamilyProfile>): Promise<StoreFamilyProfile> {
    const id = data.id || uid();
    const profile: StoreFamilyProfile = {
      id,
      ownerUserId: data.ownerUserId!,
      name: data.name!,
      relationship: data.relationship!,
      countryOfResidence: data.countryOfResidence!,
      residencyStatus: data.residencyStatus!,
      dateOfBirth: data.dateOfBirth ?? null,
      notes: data.notes ?? null,
      createdAt: data.createdAt ?? now(),
      updatedAt: now(),
    };
    this.familyProfiles.set(id, profile);
    return { ...profile };
  }
  async listFamilyProfilesByOwner(ownerUserId: string): Promise<StoreFamilyProfile[]> {
    return [...this.familyProfiles.values()]
      .filter((p) => p.ownerUserId === ownerUserId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map((p) => ({ ...p }));
  }
  async findFamilyProfileById(id: string): Promise<StoreFamilyProfile | null> {
    const found = this.familyProfiles.get(id);
    return found ? { ...found } : null;
  }
  async updateFamilyProfile(
    id: string,
    data: Partial<StoreFamilyProfile>
  ): Promise<StoreFamilyProfile | null> {
    const existing = this.familyProfiles.get(id);
    if (!existing) return null;
    const updated: StoreFamilyProfile = { ...existing, ...data, id, updatedAt: now() };
    this.familyProfiles.set(id, updated);
    return { ...updated };
  }
  async deleteFamilyProfile(id: string): Promise<boolean> {
    return this.familyProfiles.delete(id);
  }

  // ---- Document ----
  async createDocument(data: Partial<StoreDocument>): Promise<StoreDocument> {
    const id = data.id || uid();
    const doc: StoreDocument = {
      id,
      userId: data.userId!,
      name: data.name!,
      documentType: data.documentType!,
      fileName: data.fileName ?? null,
      mimeType: data.mimeType ?? null,
      sizeBytes: data.sizeBytes ?? 0,
      contentHash: data.contentHash ?? null,
      content: data.content ?? null,
      extractedText: data.extractedText ?? null,
      extractedFields: data.extractedFields ?? null,
      status: data.status ?? 'UPLOADED',
      expiresAt: data.expiresAt ?? null,
      notes: data.notes ?? null,
      createdAt: data.createdAt ?? now(),
      updatedAt: now(),
    };
    this.documents.set(id, doc);
    return { ...doc };
  }
  async listDocumentsByUser(userId: string): Promise<StoreDocument[]> {
    return [...this.documents.values()]
      .filter((d) => d.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((d) => ({ ...d, content: undefined }));
  }
  async findDocumentById(id: string): Promise<StoreDocument | null> {
    const found = this.documents.get(id);
    return found ? { ...found } : null;
  }
  async updateDocument(id: string, data: Partial<StoreDocument>): Promise<StoreDocument | null> {
    const existing = this.documents.get(id);
    if (!existing) return null;
    const updated: StoreDocument = { ...existing, ...data, id, updatedAt: now() };
    this.documents.set(id, updated);
    return { ...updated };
  }
  async deleteDocument(id: string): Promise<boolean> {
    return this.documents.delete(id);
  }

  // ---- AdvisorClient ----
  async createAdvisorClient(data: Partial<StoreAdvisorClient>): Promise<StoreAdvisorClient> {
    const id = data.id || uid();
    const link: StoreAdvisorClient = {
      id,
      advisorUserId: data.advisorUserId!,
      clientUserId: data.clientUserId!,
      status: data.status ?? 'PENDING',
      note: data.note ?? null,
      createdAt: data.createdAt ?? now(),
      updatedAt: now(),
    };
    this.advisorClients.set(id, link);
    return { ...link };
  }
  async listAdvisorClientsByAdvisor(advisorUserId: string): Promise<StoreAdvisorClient[]> {
    return [...this.advisorClients.values()]
      .filter((l) => l.advisorUserId === advisorUserId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((l) => ({ ...l }));
  }
  async listAdvisorClientsByClient(clientUserId: string): Promise<StoreAdvisorClient[]> {
    return [...this.advisorClients.values()]
      .filter((l) => l.clientUserId === clientUserId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((l) => ({ ...l }));
  }
  async findAdvisorClientById(id: string): Promise<StoreAdvisorClient | null> {
    const found = this.advisorClients.get(id);
    return found ? { ...found } : null;
  }
  async findAdvisorClient(advisorUserId: string, clientUserId: string): Promise<StoreAdvisorClient | null> {
    const found = [...this.advisorClients.values()].find(
      (l) => l.advisorUserId === advisorUserId && l.clientUserId === clientUserId
    );
    return found ? { ...found } : null;
  }
  async updateAdvisorClient(id: string, data: Partial<StoreAdvisorClient>): Promise<StoreAdvisorClient | null> {
    const existing = this.advisorClients.get(id);
    if (!existing) return null;
    const updated: StoreAdvisorClient = { ...existing, ...data, id, updatedAt: now() };
    this.advisorClients.set(id, updated);
    return { ...updated };
  }
  async deleteAdvisorClient(id: string): Promise<boolean> {
    for (const [nid, n] of this.advisorNotes) {
      if (n.linkId === id) this.advisorNotes.delete(nid);
    }
    return this.advisorClients.delete(id);
  }

  // ---- AdvisorNote ----
  async createAdvisorNote(data: Partial<StoreAdvisorNote>): Promise<StoreAdvisorNote> {
    const id = data.id || uid();
    const note: StoreAdvisorNote = {
      id,
      linkId: data.linkId!,
      advisorUserId: data.advisorUserId!,
      clientUserId: data.clientUserId!,
      body: data.body!,
      createdAt: data.createdAt ?? now(),
    };
    this.advisorNotes.set(id, note);
    return { ...note };
  }
  async listAdvisorNotes(linkId: string): Promise<StoreAdvisorNote[]> {
    return [...this.advisorNotes.values()]
      .filter((n) => n.linkId === linkId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((n) => ({ ...n }));
  }

  // ---- WebAuthnCredential ----
  async createPasskeyCredential(data: Partial<StorePasskeyCredential>): Promise<StorePasskeyCredential> {
    const cred: StorePasskeyCredential = {
      id: data.id!,
      userId: data.userId!,
      publicKey: data.publicKey!,
      counter: data.counter ?? 0,
      transports: data.transports ? [...data.transports] : [],
      name: data.name ?? null,
      createdAt: data.createdAt ?? now(),
      lastUsedAt: data.lastUsedAt ?? null,
    };
    this.passkeyCredentials.set(cred.id, cred);
    return { ...cred, transports: [...cred.transports] };
  }
  async listPasskeyCredentialsByUser(userId: string): Promise<StorePasskeyCredential[]> {
    return [...this.passkeyCredentials.values()]
      .filter((c) => c.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((c) => ({ ...c, transports: [...c.transports] }));
  }
  async findPasskeyCredentialById(id: string): Promise<StorePasskeyCredential | null> {
    const found = this.passkeyCredentials.get(id);
    return found ? { ...found, transports: [...found.transports] } : null;
  }
  async updatePasskeyCredential(
    id: string,
    data: Partial<StorePasskeyCredential>
  ): Promise<StorePasskeyCredential | null> {
    const existing = this.passkeyCredentials.get(id);
    if (!existing) return null;
    const updated: StorePasskeyCredential = { ...existing, ...data, id };
    this.passkeyCredentials.set(id, updated);
    return { ...updated };
  }
  async deletePasskeyCredential(id: string): Promise<boolean> {
    return this.passkeyCredentials.delete(id);
  }
}

const memory = new MemoryDb();

// Export store types for route type annotations.
export type {
  StoreUser,
  StoreUserProfile,
  StoreInvestmentCategory,
  StoreEligibilityRule,
  StoreRegulatorySource,
  StoreEligibilityCheck,
  StoreEligibilityResult,
  StoreChecklist,
  StoreChecklistItem,
  StoreSavedInvestment,
  StoreRegulatoryUpdate,
  StoreChatConversation,
  StoreChatMessage,
  StoreAuditLog,
  StoreWatchlistSubscription,
  StoreNotification,
  StoreRuleReport,
  StoreHolding,
  StoreSession,
  StoreGoal,
  StoreFamilyProfile,
  StoreDocument,
  StoreAdvisorClient,
  StoreAdvisorNote,
  StorePasskeyCredential,
};

// ---------------------------------------------------------------------------
// Exported `db` — Prisma when available, else in-memory
// ---------------------------------------------------------------------------

export { PrismaClient };
export { memory };
export { usePrisma };

export const db = {
  // User
  createUser: (data: any) =>
    usePrisma ? createPrisma().user.create({ data }) : memory.createUser(data),
  findUserByEmail: (email: string) =>
    usePrisma
      ? createPrisma().user.findUnique({ where: { email } })
      : memory.findUserByEmail(email),
  findUserById: (id: string) =>
    usePrisma ? createPrisma().user.findUnique({ where: { id } }) : memory.findUserById(id),
  updateUser: (id: string, data: any) =>
    usePrisma ? createPrisma().user.update({ where: { id }, data }) : memory.updateUser(id, data),
  deleteUser: (id: string) =>
    usePrisma ? createPrisma().user.delete({ where: { id } }) : memory.deleteUser(id),
  listUsers: () => (usePrisma ? createPrisma().user.findMany() : memory.listUsers()),

  // UserProfile
  createUserProfile: (data: any) =>
    usePrisma ? createPrisma().userProfile.create({ data }) : memory.createUserProfile(data),
  findUserProfileByUserId: (userId: string) =>
    usePrisma
      ? createPrisma().userProfile.findUnique({ where: { userId } })
      : memory.findUserProfileByUserId(userId),
  updateUserProfile: (userId: string, data: any) =>
    usePrisma
      ? createPrisma().userProfile.update({ where: { userId }, data })
      : memory.updateUserProfile(userId, data),

  // InvestmentCategory
  createInvestmentCategory: (data: any) =>
    usePrisma
      ? createPrisma().investmentCategory.create({ data })
      : memory.createInvestmentCategory(data),
  findInvestmentCategoryById: (id: string) =>
    usePrisma
      ? createPrisma().investmentCategory.findUnique({ where: { id } })
      : memory.findInvestmentCategoryById(id),
  findInvestmentCategoryBySlug: (slug: string) =>
    usePrisma
      ? createPrisma().investmentCategory.findUnique({ where: { slug } })
      : memory.findInvestmentCategoryBySlug(slug),
  listInvestmentCategories: (onlyActive = true) =>
    usePrisma
      ? createPrisma().investmentCategory.findMany({ where: { isActive: onlyActive } })
      : memory.listInvestmentCategories(onlyActive),
  updateInvestmentCategory: (id: string, data: any) =>
    usePrisma
      ? createPrisma().investmentCategory.update({ where: { id }, data })
      : memory.updateInvestmentCategory(id, data),
  deleteInvestmentCategory: (id: string) =>
    usePrisma
      ? createPrisma().investmentCategory.delete({ where: { id } })
      : memory.deleteInvestmentCategory(id),

  // EligibilityRule
  createEligibilityRule: (data: any) =>
    usePrisma
      ? createPrisma().eligibilityRule.create({ data })
      : memory.createEligibilityRule(data),
  findEligibilityRuleById: (id: string) =>
    usePrisma
      ? createPrisma().eligibilityRule.findUnique({ where: { id } })
      : memory.findEligibilityRuleById(id),
  findEligibilityRuleByRuleId: (ruleId: string) =>
    usePrisma
      ? createPrisma().eligibilityRule.findUnique({ where: { ruleId } })
      : memory.findEligibilityRuleByRuleId(ruleId),
  listEligibilityRules: (filter?: any) =>
    usePrisma
      ? createPrisma().eligibilityRule.findMany({ where: filter })
      : memory.listEligibilityRules(filter),
  updateEligibilityRule: (id: string, data: any) =>
    usePrisma
      ? createPrisma().eligibilityRule.update({ where: { id }, data })
      : memory.updateEligibilityRule(id, data),
  deleteEligibilityRule: (id: string) =>
    usePrisma
      ? createPrisma().eligibilityRule.delete({ where: { id } })
      : memory.deleteEligibilityRule(id),

  // RegulatorySource
  createRegulatorySource: (data: any) =>
    usePrisma
      ? createPrisma().regulatorySource.create({ data })
      : memory.createRegulatorySource(data),
  listRegulatorySources: () =>
    usePrisma ? createPrisma().regulatorySource.findMany() : memory.listRegulatorySources(),

  // EligibilityCheck
  createEligibilityCheck: (data: any) =>
    usePrisma
      ? createPrisma().eligibilityCheck.create({ data })
      : memory.createEligibilityCheck(data),
  findEligibilityCheckById: (id: string) =>
    usePrisma
      ? createPrisma().eligibilityCheck.findUnique({ where: { id } })
      : memory.findEligibilityCheckById(id),
  listEligibilityChecksByUser: (userId: string) =>
    usePrisma
      ? createPrisma().eligibilityCheck.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
        })
      : memory.listEligibilityChecksByUser(userId),
  deleteEligibilityCheck: (id: string) =>
    usePrisma
      ? createPrisma().eligibilityCheck.delete({ where: { id } })
      : memory.deleteEligibilityCheck(id),

  // EligibilityResult
  createEligibilityResult: (data: any) =>
    usePrisma
      ? createPrisma().eligibilityResult.create({ data })
      : memory.createEligibilityResult(data),
  listEligibilityResultsByCheck: (checkId: string) =>
    usePrisma
      ? createPrisma().eligibilityResult.findMany({ where: { checkId } })
      : memory.listEligibilityResultsByCheck(checkId),

  // Checklist
  createChecklist: (data: any) =>
    usePrisma ? createPrisma().checklist.create({ data }) : memory.createChecklist(data),
  findChecklistById: (id: string) =>
    usePrisma
      ? createPrisma().checklist.findUnique({ where: { id } })
      : memory.findChecklistById(id),
  listChecklistsByUser: (userId: string) =>
    usePrisma
      ? createPrisma().checklist.findMany({ where: { userId }, orderBy: { updatedAt: 'desc' } })
      : memory.listChecklistsByUser(userId),
  updateChecklist: (id: string, data: any) =>
    usePrisma
      ? createPrisma().checklist.update({ where: { id }, data })
      : memory.updateChecklist(id, data),
  deleteChecklist: (id: string) =>
    usePrisma ? createPrisma().checklist.delete({ where: { id } }) : memory.deleteChecklist(id),

  // ChecklistItem
  createChecklistItem: (data: any) =>
    usePrisma ? createPrisma().checklistItem.create({ data }) : memory.createChecklistItem(data),
  listChecklistItems: (checklistId: string) =>
    usePrisma
      ? createPrisma().checklistItem.findMany({ where: { checklistId }, orderBy: { order: 'asc' } })
      : memory.listChecklistItems(checklistId),
  updateChecklistItem: (id: string, data: any) =>
    usePrisma
      ? createPrisma().checklistItem.update({ where: { id }, data })
      : memory.updateChecklistItem(id, data),
  deleteChecklistItem: (id: string) =>
    usePrisma
      ? createPrisma().checklistItem.delete({ where: { id } })
      : memory.deleteChecklistItem(id),

  // SavedInvestment
  createSavedInvestment: (data: any) =>
    usePrisma
      ? createPrisma().savedInvestment.create({ data })
      : memory.createSavedInvestment(data),
  listSavedInvestmentsByUser: (userId: string) =>
    usePrisma
      ? createPrisma().savedInvestment.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
        })
      : memory.listSavedInvestmentsByUser(userId),
  findSavedInvestmentById: (id: string) =>
    usePrisma
      ? createPrisma().savedInvestment.findUnique({ where: { id } })
      : memory.findSavedInvestmentById(id),
  deleteSavedInvestment: (id: string) =>
    usePrisma
      ? createPrisma().savedInvestment.delete({ where: { id } })
      : memory.deleteSavedInvestment(id),

  // RegulatoryUpdate
  createRegulatoryUpdate: (data: any) =>
    usePrisma
      ? createPrisma().regulatoryUpdate.create({ data })
      : memory.createRegulatoryUpdate(data),
  listRegulatoryUpdates: (onlyActive = true) =>
    usePrisma
      ? createPrisma().regulatoryUpdate.findMany({
          where: { isActive: onlyActive },
          orderBy: { publishedAt: 'desc' },
        })
      : memory.listRegulatoryUpdates(onlyActive),

  // ChatConversation
  createChatConversation: (data: any) =>
    usePrisma
      ? createPrisma().chatConversation.create({ data })
      : memory.createChatConversation(data),
  findChatConversationById: (id: string) =>
    usePrisma
      ? createPrisma().chatConversation.findUnique({ where: { id } })
      : memory.findChatConversationById(id),
  listChatConversations: (userId?: string) =>
    usePrisma
      ? createPrisma().chatConversation.findMany({
          where: userId ? { userId } : {},
          orderBy: { updatedAt: 'desc' },
        })
      : memory.listChatConversations(userId),
  updateChatConversation: (id: string, data: any) =>
    usePrisma
      ? createPrisma().chatConversation.update({ where: { id }, data })
      : memory.updateChatConversation(id, data),

  // ChatMessage
  createChatMessage: (data: any) =>
    usePrisma ? createPrisma().chatMessage.create({ data }) : memory.createChatMessage(data),
  listChatMessages: (conversationId: string) =>
    usePrisma
      ? createPrisma().chatMessage.findMany({
          where: { conversationId },
          orderBy: { createdAt: 'asc' },
        })
      : memory.listChatMessages(conversationId),

  // AuditLog
  createAuditLog: (data: any) =>
    usePrisma ? createPrisma().auditLog.create({ data }) : memory.createAuditLog(data),
  listAuditLogs: (filter?: any) =>
    usePrisma
      ? createPrisma().auditLog.findMany({
          where: filter,
          orderBy: { createdAt: 'desc' },
          take: filter?.limit ?? 100,
        })
      : memory.listAuditLogs(filter),

  // WatchlistSubscription
  createWatchlistSubscription: (data: any) =>
    usePrisma
      ? createPrisma().watchlistSubscription.create({ data })
      : memory.createWatchlistSubscription(data),
  listWatchlistSubscriptionsByUser: (userId: string) =>
    usePrisma
      ? createPrisma().watchlistSubscription.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
        })
      : memory.listWatchlistSubscriptionsByUser(userId),
  listAllWatchlistSubscriptions: () =>
    usePrisma
      ? createPrisma().watchlistSubscription.findMany()
      : memory.listAllWatchlistSubscriptions(),
  findWatchlistSubscriptionById: (id: string) =>
    usePrisma
      ? createPrisma().watchlistSubscription.findUnique({ where: { id } })
      : memory.findWatchlistSubscriptionById(id),
  deleteWatchlistSubscription: (id: string) =>
    usePrisma
      ? createPrisma().watchlistSubscription.delete({ where: { id } })
      : memory.deleteWatchlistSubscription(id),

  // Notification
  createNotification: (data: any) =>
    usePrisma ? createPrisma().notification.create({ data }) : memory.createNotification(data),
  listNotificationsByUser: (userId: string) =>
    usePrisma
      ? createPrisma().notification.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
          take: 100,
        })
      : memory.listNotificationsByUser(userId),
  countUnreadNotifications: (userId: string) =>
    usePrisma
      ? createPrisma().notification.count({ where: { userId, readAt: null } })
      : memory.countUnreadNotifications(userId),
  markNotificationRead: (id: string) =>
    usePrisma
      ? createPrisma().notification.update({ where: { id }, data: { readAt: new Date() } })
      : memory.markNotificationRead(id),
  markAllNotificationsRead: (userId: string) =>
    usePrisma
      ? createPrisma().notification.updateMany({
          where: { userId, readAt: null },
          data: { readAt: new Date() },
        })
      : memory.markAllNotificationsRead(userId),

  // RuleReport
  createRuleReport: (data: any) =>
    usePrisma ? createPrisma().ruleReport.create({ data }) : memory.createRuleReport(data),
  listRuleReports: (filter?: any) =>
    usePrisma
      ? createPrisma().ruleReport.findMany({
          where: filter,
          orderBy: { createdAt: 'desc' },
        })
      : memory.listRuleReports(filter),
  findRuleReportById: (id: string) =>
    usePrisma
      ? createPrisma().ruleReport.findUnique({ where: { id } })
      : memory.findRuleReportById(id),
  updateRuleReport: (id: string, data: any) =>
    usePrisma
      ? createPrisma().ruleReport.update({ where: { id }, data })
      : memory.updateRuleReport(id, data),

  // Holding
  createHolding: (data: any) =>
    usePrisma ? createPrisma().holding.create({ data }) : memory.createHolding(data),
  listHoldingsByUser: (userId: string) =>
    usePrisma
      ? createPrisma().holding.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } })
      : memory.listHoldingsByUser(userId),
  findHoldingById: (id: string) =>
    usePrisma ? createPrisma().holding.findUnique({ where: { id } }) : memory.findHoldingById(id),
  updateHolding: (id: string, data: any) =>
    usePrisma
      ? createPrisma().holding.update({ where: { id }, data })
      : memory.updateHolding(id, data),
  deleteHolding: (id: string) =>
    usePrisma ? createPrisma().holding.delete({ where: { id } }) : memory.deleteHolding(id),

  // Session
  createSession: (data: any) =>
    usePrisma ? createPrisma().session.create({ data }) : memory.createSession(data),
  findSessionById: (id: string) =>
    usePrisma
      ? createPrisma().session.findUnique({ where: { id } })
      : memory.findSessionById(id),
  listSessionsByUser: (userId: string) =>
    usePrisma
      ? createPrisma().session.findMany({
          where: { userId, revokedAt: null },
          orderBy: { createdAt: 'desc' },
        })
      : memory.listSessionsByUser(userId),
  touchSession: (id: string) =>
    usePrisma
      ? createPrisma().session.update({ where: { id }, data: { lastSeenAt: new Date() } })
      : memory.touchSession(id),
  revokeSession: (id: string) =>
    usePrisma
      ? createPrisma().session.update({ where: { id }, data: { revokedAt: new Date() } })
      : memory.revokeSession(id),
  revokeAllSessions: (userId: string, exceptId?: string) =>
    usePrisma
      ? createPrisma().session.updateMany({
          where: {
            userId,
            revokedAt: null,
            ...(exceptId ? { id: { not: exceptId } } : {}),
          },
          data: { revokedAt: new Date() },
        })
      : memory.revokeAllSessions(userId, exceptId),

  // Goal
  createGoal: (data: any) =>
    usePrisma ? createPrisma().goal.create({ data }) : memory.createGoal(data),
  listGoalsByUser: (userId: string) =>
    usePrisma
      ? createPrisma().goal.findMany({ where: { userId }, orderBy: { targetDate: 'asc' } })
      : memory.listGoalsByUser(userId),
  findGoalById: (id: string) =>
    usePrisma ? createPrisma().goal.findUnique({ where: { id } }) : memory.findGoalById(id),
  updateGoal: (id: string, data: any) =>
    usePrisma ? createPrisma().goal.update({ where: { id }, data }) : memory.updateGoal(id, data),
  deleteGoal: (id: string) =>
    usePrisma ? createPrisma().goal.delete({ where: { id } }) : memory.deleteGoal(id),

  // FamilyProfile
  createFamilyProfile: (data: any) =>
    usePrisma
      ? createPrisma().familyProfile.create({ data })
      : memory.createFamilyProfile(data),
  listFamilyProfilesByOwner: (ownerUserId: string) =>
    usePrisma
      ? createPrisma().familyProfile.findMany({
          where: { ownerUserId },
          orderBy: { createdAt: 'asc' },
        })
      : memory.listFamilyProfilesByOwner(ownerUserId),
  findFamilyProfileById: (id: string) =>
    usePrisma
      ? createPrisma().familyProfile.findUnique({ where: { id } })
      : memory.findFamilyProfileById(id),
  updateFamilyProfile: (id: string, data: any) =>
    usePrisma
      ? createPrisma().familyProfile.update({ where: { id }, data })
      : memory.updateFamilyProfile(id, data),
  deleteFamilyProfile: (id: string) =>
    usePrisma
      ? createPrisma().familyProfile.delete({ where: { id } })
      : memory.deleteFamilyProfile(id),

  // Document
  createDocument: (data: any) =>
    usePrisma ? createPrisma().document.create({ data }) : memory.createDocument(data),
  listDocumentsByUser: (userId: string) =>
    usePrisma
      ? createPrisma().document.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
        })
      : memory.listDocumentsByUser(userId),
  findDocumentById: (id: string) =>
    usePrisma ? createPrisma().document.findUnique({ where: { id } }) : memory.findDocumentById(id),
  updateDocument: (id: string, data: any) =>
    usePrisma
      ? createPrisma().document.update({ where: { id }, data })
      : memory.updateDocument(id, data),
  deleteDocument: (id: string) =>
    usePrisma
      ? createPrisma().document.delete({ where: { id } })
      : memory.deleteDocument(id),

  // AdvisorClient
  createAdvisorClient: (data: any) =>
    usePrisma ? createPrisma().advisorClient.create({ data }) : memory.createAdvisorClient(data),
  listAdvisorClientsByAdvisor: (advisorUserId: string) =>
    usePrisma
      ? createPrisma().advisorClient.findMany({ where: { advisorUserId }, orderBy: { createdAt: 'desc' } })
      : memory.listAdvisorClientsByAdvisor(advisorUserId),
  listAdvisorClientsByClient: (clientUserId: string) =>
    usePrisma
      ? createPrisma().advisorClient.findMany({ where: { clientUserId }, orderBy: { createdAt: 'desc' } })
      : memory.listAdvisorClientsByClient(clientUserId),
  findAdvisorClientById: (id: string) =>
    usePrisma
      ? createPrisma().advisorClient.findUnique({ where: { id } })
      : memory.findAdvisorClientById(id),
  findAdvisorClient: (advisorUserId: string, clientUserId: string) =>
    usePrisma
      ? createPrisma().advisorClient.findUnique({
          where: { advisorUserId_clientUserId: { advisorUserId, clientUserId } },
        })
      : memory.findAdvisorClient(advisorUserId, clientUserId),
  updateAdvisorClient: (id: string, data: any) =>
    usePrisma
      ? createPrisma().advisorClient.update({ where: { id }, data })
      : memory.updateAdvisorClient(id, data),
  deleteAdvisorClient: (id: string) =>
    usePrisma
      ? createPrisma().advisorClient.delete({ where: { id } })
      : memory.deleteAdvisorClient(id),

  // AdvisorNote
  createAdvisorNote: (data: any) =>
    usePrisma ? createPrisma().advisorNote.create({ data }) : memory.createAdvisorNote(data),
  listAdvisorNotes: (linkId: string) =>
    usePrisma
      ? createPrisma().advisorNote.findMany({ where: { linkId }, orderBy: { createdAt: 'desc' } })
      : memory.listAdvisorNotes(linkId),

  // WebAuthnCredential (counter stored as BigInt in Prisma, number in memory)
  createPasskeyCredential: async (data: any) => {
    if (!usePrisma) return memory.createPasskeyCredential(data);
    const cred = await createPrisma().webAuthnCredential.create({
      data: { ...data, counter: BigInt(data.counter ?? 0) },
    });
    return { ...cred, counter: Number(cred.counter) };
  },
  listPasskeyCredentialsByUser: async (userId: string) => {
    if (!usePrisma) return memory.listPasskeyCredentialsByUser(userId);
    const rows = await createPrisma().webAuthnCredential.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((c: any) => ({ ...c, counter: Number(c.counter) }));
  },
  findPasskeyCredentialById: async (id: string) => {
    if (!usePrisma) return memory.findPasskeyCredentialById(id);
    const cred = await createPrisma().webAuthnCredential.findUnique({ where: { id } });
    return cred ? { ...cred, counter: Number(cred.counter) } : null;
  },
  updatePasskeyCredential: async (id: string, data: any) => {
    if (!usePrisma) return memory.updatePasskeyCredential(id, data);
    const cred = await createPrisma().webAuthnCredential.update({
      where: { id },
      data: { ...data, ...(data.counter !== undefined ? { counter: BigInt(data.counter) } : {}) },
    });
    return { ...cred, counter: Number(cred.counter) };
  },
  deletePasskeyCredential: (id: string) =>
    usePrisma
      ? createPrisma().webAuthnCredential.delete({ where: { id } })
      : memory.deletePasskeyCredential(id),

  $connect: tryConnectPrisma,
  $disconnect: async () => {
    if (usePrisma && prisma) await prisma.$disconnect();
    else await memory.$disconnect();
  },
};

export default db;
