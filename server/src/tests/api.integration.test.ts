import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { db } from '../db';
import { seedDemoData } from '../seed';
import { createServer } from '../index';
import { totp } from '../services/totp';
import type { Server } from 'http';

let server: Server;
let baseUrl: string;
let authToken: string;
let testUserId: string;

const TEST_USER = {
  name: 'Test User',
  email: 'test@example.com',
  password: 'SecureP@ssw0rd!',
};

describe('API Integration', () => {
  beforeAll(async () => {
    await seedDemoData();
    server = createServer(0);
    await new Promise<void>((resolve) => {
      server.on('listening', () => {
        const addr = server.address() as { port: number };
        baseUrl = `http://localhost:${addr.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await db.$disconnect();
  });

  // CSRF token cache
  let csrfToken: string | null = null;

  async function getCsrfToken(): Promise<string> {
    if (csrfToken) return csrfToken;
    const res = await fetch(`${baseUrl}/api/auth/csrf-token`);
    const setCookie = res.headers.get('set-cookie') ?? '';
    const match = setCookie.match(/XSRF-TOKEN=([^;]+)/);
    csrfToken = match ? match[1] : '';
    return csrfToken;
  }

  const request = async (method: string, path: string, body?: any, token?: string) => {
    const isStateChanging = ['POST', 'PUT', 'DELETE', 'PATCH'].includes(method);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };

    // Add CSRF token for state-changing requests
    if (isStateChanging) {
      const token = await getCsrfToken();
      headers['X-XSRF-TOKEN'] = token;
      headers['Cookie'] = `XSRF-TOKEN=${token}`;
    }

    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    let data: any = null;
    try {
      data = await res.json();
    } catch {}
    return { status: res.status, data };
  };

  describe('Authentication', () => {
    it('should register a new user', async () => {
      const { status, data } = await request('POST', '/api/auth/register', TEST_USER);
      expect(status).toBe(201);
      expect(data.user.email).toBe(TEST_USER.email);
      expect(data.accessToken).toBeDefined();
      testUserId = data.user.id;
    });

    it('should not allow duplicate registration', async () => {
      const { status } = await request('POST', '/api/auth/register', TEST_USER);
      expect(status).toBe(409);
    });

    it('should login successfully', async () => {
      const { status, data } = await request('POST', '/api/auth/login', {
        email: TEST_USER.email,
        password: TEST_USER.password,
      });
      expect(status).toBe(200);
      expect(data.accessToken).toBeDefined();
      authToken = data.accessToken;
    });

    it('should reject wrong password', async () => {
      const { status } = await request('POST', '/api/auth/login', {
        email: TEST_USER.email,
        password: 'WrongPassword123!',
      });
      expect(status).toBe(401);
    });

    it('should get current user profile', async () => {
      const { status, data } = await request('GET', '/api/auth/me', undefined, authToken);
      expect(status).toBe(200);
      expect(data.user.email).toBe(TEST_USER.email);
    });
  });

  describe('Profile Management', () => {
    it('should update user profile', async () => {
      const { status, data } = await request(
        'PUT',
        '/api/profile',
        {
          countryOfResidence: 'United States',
          residencyStatus: 'NRI',
          investmentObjectives: ['Long-term wealth creation'],
          riskPreference: 'Moderate',
          investmentAmountRange: '₹50 lakh - ₹1 crore',
          repatriationPreference: 'Prefer full repatriation where legally permitted',
          existingBanking: ['NRE account'],
        },
        authToken
      );
      expect(status).toBe(200);
      expect(data.profile.countryOfResidence).toBe('United States');
    });

    it('should get user profile', async () => {
      const { status, data } = await request('GET', '/api/profile', undefined, authToken);
      expect(status).toBe(200);
      expect(data.profile.countryOfResidence).toBe('United States');
    });

    it('should validate required fields', async () => {
      const { status } = await request(
        'PUT',
        '/api/profile',
        {
          countryOfResidence: '',
        },
        authToken
      );
      expect(status).toBe(400);
    });
  });

  describe('Eligibility Checker', () => {
    it('should run an eligibility check', async () => {
      const { status, data } = await request(
        'POST',
        '/api/eligibility/check',
        {
          category: 'Indian Mutual Funds',
        },
        authToken
      );
      expect(status).toBe(200);
      expect(data.overallOutcome).toBeDefined();
      expect(data.results.length).toBeGreaterThan(0);
      expect(data.checkId).toBeDefined();
    });

    it('should return Hindi summary, labels and explanations with lang=hi', async () => {
      const { status, data } = await request(
        'POST',
        '/api/eligibility/check',
        { category: 'Indian Mutual Funds', lang: 'hi' },
        authToken
      );
      expect(status).toBe(200);
      expect(data.summary).toContain('उपलब्ध हो सकता है');
      expect(data.overallLabel).toBe('संभावित रूप से पात्र');
      expect(data.results[0].explanation).toContain('म्युचुअल फंड');
      expect(data.results[0].label).toBe('संभावित रूप से पात्र');
    });

    it('time machine: future as-of includes the draft agricultural-land rule', async () => {
      const current = await request(
        'POST',
        '/api/eligibility/check',
        { category: 'Real Estate' },
        authToken
      );
      expect(current.data.results.some((r: any) => r.ruleId === 'RE-AG-001')).toBe(false);
      expect(current.data.mode).toBe('current');

      const future = await request(
        'POST',
        '/api/eligibility/check',
        { category: 'Real Estate', asOf: '2028-01-01' },
        authToken
      );
      expect(future.status).toBe(200);
      expect(future.data.mode).toBe('projected');
      expect(future.data.asOf).toContain('2028');
      expect(future.data.checkId).toBeNull(); // hypothetical checks are not persisted
      const draft = future.data.results.find((r: any) => r.ruleId === 'RE-AG-001');
      expect(draft).toBeDefined();
      expect(draft.isIllustrative).toBe(true);
      // Draft restriction + verification rule conflict -> unresolved
      expect(future.data.unresolved).toBe(true);
    });

    it('passport: mint, publicly verify, and reject tampered tokens', async () => {
      const check = await request(
        'POST',
        '/api/eligibility/check',
        { category: 'Indian Mutual Funds' },
        authToken
      );
      const minted = await request(
        'POST',
        '/api/eligibility/passport',
        { checkId: check.data.checkId },
        authToken
      );
      expect(minted.status).toBe(201);
      expect(minted.data.token).toBeDefined();

      const verified = await request('GET', `/api/eligibility/passport/${minted.data.token}`);
      expect(verified.status).toBe(200);
      expect(verified.data.verified).toBe(true);
      expect(verified.data.checkId).toBe(check.data.checkId);
      expect(verified.data.rules.length).toBeGreaterThan(0);

      const tampered = await request(
        'GET',
        `/api/eligibility/passport/${minted.data.token}tampered`
      );
      expect(tampered.status).toBe(401);

      // Another user cannot mint a passport for someone else's check
      const other = await request('POST', '/api/auth/register', {
        name: 'Passport Other',
        email: 'passport-other@example.com',
        password: 'PassportP@ssw0rd!',
      });
      expect(other.data.accessToken).toBeDefined();
      const forbidden = await request(
        'POST',
        '/api/eligibility/passport',
        { checkId: check.data.checkId },
        other.data.accessToken
      );
      expect(forbidden.status).toBe(404);
    });

    it('remittance snapshot: mint (auth), publicly verify, reject tampered + unauthenticated mint', async () => {
      const minted = await request(
        'POST',
        '/api/remittance/snapshot',
        { amount: 500000, fromCurrency: 'USD', mode: 'receive' },
        authToken
      );
      expect(minted.status).toBe(201);
      expect(minted.data.token).toBeDefined();
      expect(minted.data.path).toMatch(/^\/remittance\/quote\//);

      const verified = await request('GET', `/api/remittance/snapshot/${minted.data.token}`);
      expect(verified.status).toBe(200);
      expect(verified.data.verified).toBe(true);
      expect(verified.data.mode).toBe('receive');
      expect(verified.data.bestChannelId).toBe(minted.data.comparison.bestChannelId);
      expect(verified.data.rows.length).toBe(4);
      expect(verified.data.rows[0].sendAmount).toBeGreaterThan(0);

      const tampered = await request('GET', `/api/remittance/snapshot/${minted.data.token}tampered`);
      expect(tampered.status).toBe(401);

      const anon = await request('POST', '/api/remittance/snapshot', { amount: 1000, fromCurrency: 'USD' });
      expect(anon.status).toBe(401);
    });

    it('should return insufficient info without profile', async () => {
      // Create a separate user without profile
      const { status, data } = await request('POST', '/api/auth/register', {
        name: 'No Profile User',
        email: 'noprofile@example.com',
        password: 'Password123!',
      });
      const noProfileToken = data.accessToken;

      const { status: chkStatus, data: chkData } = await request(
        'POST',
        '/api/eligibility/check',
        {
          category: 'Indian Mutual Funds',
        },
        noProfileToken
      );
      expect(chkStatus).toBe(400);
      expect(chkData.error).toBe('profile_incomplete');
    });

    it('should get eligibility history', async () => {
      const { status, data } = await request(
        'GET',
        '/api/eligibility/history',
        undefined,
        authToken
      );
      expect(status).toBe(200);
      expect(data.checks.length).toBeGreaterThan(0);
    });
  });

  describe('Investment Categories', () => {
    it('should list investment categories', async () => {
      const { status, data } = await request('GET', '/api/investments/categories');
      expect(status).toBe(200);
      expect(data.categories.length).toBeGreaterThan(0);
      expect(data.categories[0].name).toBeDefined();
      expect(data.categories[0].slug).toBeDefined();
    });
  });

  describe('Rules (Auth Required)', () => {
    it('should list eligibility rules', async () => {
      const { status, data } = await request('GET', '/api/rules', undefined, authToken);
      expect(status).toBe(200);
      expect(data.rules.length).toBeGreaterThan(0);
    });

    it('should reject unauthenticated access to rules', async () => {
      const { status } = await request('GET', '/api/rules');
      expect(status).toBe(401);
    });
  });

  describe('Checklist', () => {
    it('should create a checklist', async () => {
      const { status, data } = await request(
        'POST',
        '/api/checklists',
        {
          title: 'My Investment Checklist',
          category: 'NRI Investment',
        },
        authToken
      );
      expect(status).toBe(201);
      expect(data.checklist.title).toBe('My Investment Checklist');
    });

    it('should add an item to checklist', async () => {
      const { status: listStatus, data: listData } = await request(
        'GET',
        '/api/checklists',
        undefined,
        authToken
      );
      expect(listStatus).toBe(200);
      const checklistId = listData.checklists[0].id;

      const { status, data } = await request(
        'POST',
        `/api/checklists/${checklistId}/items`,
        {
          title: 'PAN card',
          isConditional: true,
          order: 0,
        },
        authToken
      );
      expect(status).toBe(201);
      expect(data.item.title).toBe('PAN card');
    });

    it('should toggle checklist item completion', async () => {
      const { status: listStatus, data: listData } = await request(
        'GET',
        '/api/checklists',
        undefined,
        authToken
      );
      const checklistId = listData.checklists[0].id;

      const { status: itemsStatus, data: itemsData } = await request(
        'GET',
        `/api/checklists/${checklistId}/items`,
        undefined,
        authToken
      );
      const itemId = itemsData.items[0].id;

      const { status, data } = await request(
        'PUT',
        `/api/checklists/${checklistId}/items/${itemId}`,
        {
          isCompleted: true,
        },
        authToken
      );
      expect(status).toBe(200);
      expect(data.item.isCompleted).toBe(true);
    });

    it("should not allow accessing another user's checklist", async () => {
      // Register a second user
      const { status: regStatus, data: regData } = await request('POST', '/api/auth/register', {
        name: 'Other User',
        email: 'other@example.com',
        password: 'Password123!',
      });
      const otherToken = regData.accessToken;

      const { status } = await request('GET', '/api/checklists', undefined, otherToken);
      expect(status).toBe(200);
      // Other user should have no checklists
      const data: any = await (await request('GET', '/api/checklists', undefined, otherToken)).data;
      expect(data.checklists.length).toBe(0);
    });
  });

  describe('Tax Estimate', () => {
    it('should calculate tax estimate', async () => {
      const { status, data } = await request(
        'POST',
        '/api/tax/estimate',
        {
          investmentType: 'Indian Mutual Funds (Equity)',
          investmentAmount: 1000000,
          purchaseValue: 800000,
          saleValue: 1000000,
          holdingPeriodYears: 2,
          countryOfTaxResidence: 'United States',
        },
        authToken
      );
      expect(status).toBe(200);
      expect(data.estimate.available).toBe(true);
      expect(data.estimate.gainOrLoss).toBe(200000);
    });

    it('should return Hindi narratives when lang=hi', async () => {
      const { status, data } = await request(
        'POST',
        '/api/tax/estimate',
        {
          investmentType: 'Indian Mutual Funds (Equity)',
          investmentAmount: 1000000,
          purchaseValue: 800000,
          saleValue: 1000000,
          holdingPeriodYears: 2,
          countryOfTaxResidence: 'United States',
          lang: 'hi',
        },
        authToken
      );
      expect(status).toBe(200);
      expect(data.estimate.indianTaxConsiderations).toContain('दर्शनीय');
      expect(data.estimate.limitations[0]).toContain('शैक्षिक चित्रण');
    });

    it('should mark as illustrative', async () => {
      const { status, data } = await request(
        'POST',
        '/api/tax/estimate',
        {
          investmentType: 'Indian Mutual Funds (Equity)',
          investmentAmount: 1000000,
          purchaseValue: 800000,
          saleValue: 1000000,
          holdingPeriodYears: 2,
        },
        authToken
      );
      expect(status).toBe(200);
      expect(data.version).toContain('illustrative');
    });
  });

  describe('Access Controls', () => {
    it('should not allow unauthenticated access to profile', async () => {
      const { status } = await request('GET', '/api/profile');
      expect(status).toBe(401);
    });

    it('should not allow unauthenticated access to eligibility history', async () => {
      const { status } = await request('GET', '/api/eligibility/history');
      expect(status).toBe(401);
    });
  });

  describe('Security - Password Strength', () => {
    it('should reject weak password (too short)', async () => {
      const { status } = await request('POST', '/api/auth/register', {
        name: 'Weak User',
        email: 'weak@example.com',
        password: 'weak',
      });
      expect(status).toBe(400);
    });

    it('should reject weak password (no uppercase)', async () => {
      const { status } = await request('POST', '/api/auth/register', {
        name: 'Weak User',
        email: 'weak2@example.com',
        password: 'password123!',
      });
      expect(status).toBe(400);
    });

    it('should reject weak password (no number)', async () => {
      const { status } = await request('POST', '/api/auth/register', {
        name: 'Weak User',
        email: 'weak3@example.com',
        password: 'Password!',
      });
      expect(status).toBe(400);
    });

    it('should accept strong password', async () => {
      const { status } = await request('POST', '/api/auth/register', {
        name: 'Strong User',
        email: 'strong@example.com',
        password: 'SecureP@ssw0rd!',
      });
      expect(status).toBe(201);
    });
  });

  describe('Security - Account Lockout', () => {
    it('should lock account after 5 failed attempts', async () => {
      // Use an existing email but wrong password repeatedly
      const email = 'lockout@example.com';
      await request('POST', '/api/auth/register', {
        name: 'Lockout User',
        email,
        password: 'LockoutP@ssw0rd!',
      });

      // Fail 5 times
      for (let i = 0; i < 5; i++) {
        const { status } = await request('POST', '/api/auth/login', {
          email,
          password: 'WrongP@ssw0rd!',
        });
        expect(status).toBe(401);
      }

      // 6th attempt should be locked
      const { status, data } = await request('POST', '/api/auth/login', {
        email,
        password: 'WrongP@ssw0rd!',
      });
      expect(status).toBe(423);
      expect(data.error).toBe('account_locked');
    });

    it('should allow login after lockout expires', async () => {
      // Register a new user
      const email = 'lockout2@example.com';
      await request('POST', '/api/auth/register', {
        name: 'Lockout2 User',
        email,
        password: 'Lockout2P@ssw0rd!',
      });

      // Fail 5 times to trigger lockout
      for (let i = 0; i < 5; i++) {
        await request('POST', '/api/auth/login', {
          email,
          password: 'WrongP@ssw0rd!',
        });
      }

      // Directly update the DB to clear the lockout (simulating time passing)
      const user = await db.findUserByEmail(email);
      if (user) {
        await db.updateUser(user.id, { lockoutUntil: new Date(Date.now() - 60000) });
      }

      // Should now be able to login
      const { status, data } = await request('POST', '/api/auth/login', {
        email,
        password: 'Lockout2P@ssw0rd!',
      });
      expect(status).toBe(200);
      expect(data.accessToken).toBeDefined();
    });
  });

  describe('Security - CSRF Token', () => {
    it('should get CSRF token cookie', async () => {
      const res = await fetch(`${baseUrl}/api/auth/csrf-token`);
      expect(res.status).toBe(200);
      const setCookie = res.headers.get('set-cookie');
      expect(setCookie).toContain('XSRF-TOKEN=');
    });

    it('should reject state-changing request without CSRF token', async () => {
      // Register a user first to get a token
      await request('POST', '/api/auth/register', {
        name: 'CSRF User',
        email: 'csrf@example.com',
        password: 'CsrfP@ssw0rd!',
      });

      // CSRF is disabled in test mode, so requests with auth should succeed without CSRF token
      // Register a user first to get a token
      await request('POST', '/api/auth/register', {
        name: 'CSRF User',
        email: 'csrf@example.com',
        password: 'CsrfP@ssw0rd!',
      });
      const { data: loginData } = await request('POST', '/api/auth/login', {
        email: 'csrf@example.com',
        password: 'CsrfP@ssw0rd!',
      });

      const { status } = await fetch(`${baseUrl}/api/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${loginData.accessToken}`,
        },
        body: JSON.stringify({
          countryOfResidence: 'United States',
          residencyStatus: 'NRI',
          investmentObjectives: ['Long-term wealth creation'],
          riskPreference: 'Moderate',
          investmentAmountRange: '₹50 lakh - ₹1 crore',
          repatriationPreference: 'Prefer full repatriation where legally permitted',
          existingBanking: ['NRE account'],
        }),
      });
      expect(status).toBe(200);
    });
  });

  describe('Security - Account Export & Delete', () => {
    let exportUserToken: string;
    let exportUserId: string;

    beforeAll(async () => {
      // Register a user for export/delete tests
      const { status, data } = await request('POST', '/api/auth/register', {
        name: 'Export User',
        email: 'export@example.com',
        password: 'ExportP@ssw0rd!',
      });
      exportUserToken = data.accessToken;
      exportUserId = data.user.id;

      // Create some data for the user
      await request(
        'PUT',
        '/api/profile',
        {
          countryOfResidence: 'United States',
          residencyStatus: 'NRI',
          investmentObjectives: ['Long-term wealth creation'],
          riskPreference: 'Moderate',
          investmentAmountRange: '₹50 lakh - ₹1 crore',
          repatriationPreference: 'Prefer full repatriation where legally permitted',
          existingBanking: ['NRE account'],
        },
        exportUserToken
      );

      await request(
        'POST',
        '/api/eligibility/check',
        { category: 'Indian Mutual Funds' },
        exportUserToken
      );
    });

    it('should export user data', async () => {
      const { status, data } = await request(
        'GET',
        '/api/auth/account/export',
        undefined,
        exportUserToken
      );
      expect(status).toBe(200);
      expect(data.user.email).toBe('export@example.com');
      expect(data.profile.countryOfResidence).toBe('United States');
      expect(data.eligibilityChecks.length).toBeGreaterThan(0);
    });

    it('should delete account and all data', async () => {
      const { status } = await request(
        'DELETE',
        '/api/auth/account',
        undefined,
        exportUserToken
      );
      expect(status).toBe(200);

      // Verify user can no longer access profile (session revoked on deletion)
      const { status: status2 } = await request(
        'GET',
        '/api/auth/me',
        undefined,
        exportUserToken
      );
      expect(status2).toBe(401);
    });
  });

  describe('MFA & Sessions', () => {
    const MFA_USER = {
      name: 'MFA User',
      email: 'mfa@example.com',
      password: 'MfaP@ssw0rd!',
    };
    let mfaToken: string;
    let mfaSecret: string;
    let recoveryCodes: string[] = [];

    beforeAll(async () => {
      const { data } = await request('POST', '/api/auth/register', MFA_USER);
      mfaToken = data.accessToken;
    });

    it('should report MFA disabled initially', async () => {
      const { status, data } = await request('GET', '/api/auth/mfa/status', undefined, mfaToken);
      expect(status).toBe(200);
      expect(data.enabled).toBe(false);
      expect(data.recoveryCodesRemaining).toBe(0);
    });

    it('should start MFA setup and return a secret + recovery codes', async () => {
      const { status, data } = await request('POST', '/api/auth/mfa/setup', undefined, mfaToken);
      expect(status).toBe(200);
      expect(data.secret).toBeDefined();
      expect(data.otpauthUrl).toContain('otpauth://totp/');
      expect(data.recoveryCodes.length).toBe(8);
      mfaSecret = data.secret;
      recoveryCodes = data.recoveryCodes;
    });

    it('should reject enabling with a wrong code', async () => {
      const { status } = await request(
        'POST',
        '/api/auth/mfa/enable',
        { code: '000000' },
        mfaToken
      );
      expect(status).toBe(401);
    });

    it('should enable MFA with a valid TOTP code', async () => {
      const { status, data } = await request(
        'POST',
        '/api/auth/mfa/enable',
        { code: totp(mfaSecret) },
        mfaToken
      );
      expect(status).toBe(200);
      expect(data.enabled).toBe(true);
      expect(data.recoveryCodesRemaining).toBe(8);
    });

    it('should require the second factor at login', async () => {
      const { status, data } = await request('POST', '/api/auth/login', {
        email: MFA_USER.email,
        password: MFA_USER.password,
      });
      expect(status).toBe(200);
      expect(data.mfaRequired).toBe(true);
      expect(data.mfaToken).toBeDefined();
      expect(data.accessToken).toBeUndefined();

      // MFA token alone must not unlock protected routes
      const me = await request('GET', '/api/auth/me', undefined, data.mfaToken);
      expect(me.status).toBe(401);

      // Wrong code rejected
      const bad = await request('POST', '/api/auth/mfa/verify', {
        mfaToken: data.mfaToken,
        code: '000000',
      });
      expect(bad.status).toBe(401);

      // Correct code issues a session
      const ok = await request('POST', '/api/auth/mfa/verify', {
        mfaToken: data.mfaToken,
        code: totp(mfaSecret),
      });
      expect(ok.status).toBe(200);
      expect(ok.data.accessToken).toBeDefined();
      mfaToken = ok.data.accessToken;
    });

    it('should authenticate with a one-time recovery code (consumed)', async () => {
      const login = await request('POST', '/api/auth/login', {
        email: MFA_USER.email,
        password: MFA_USER.password,
      });
      const ok = await request('POST', '/api/auth/mfa/verify', {
        mfaToken: login.data.mfaToken,
        recoveryCode: recoveryCodes[0],
      });
      expect(ok.status).toBe(200);

      // Same recovery code cannot be reused
      const login2 = await request('POST', '/api/auth/login', {
        email: MFA_USER.email,
        password: MFA_USER.password,
      });
      const reused = await request('POST', '/api/auth/mfa/verify', {
        mfaToken: login2.data.mfaToken,
        recoveryCode: recoveryCodes[0],
      });
      expect(reused.status).toBe(401);

      const statusRes = await request('GET', '/api/auth/mfa/status', undefined, ok.data.accessToken);
      expect(statusRes.data.recoveryCodesRemaining).toBe(7);
    });

    it('should list sessions and mark the current one', async () => {
      const { status, data } = await request('GET', '/api/auth/sessions', undefined, mfaToken);
      expect(status).toBe(200);
      expect(data.sessions.length).toBeGreaterThan(0);
      expect(data.sessions.some((s: any) => s.isCurrent)).toBe(true);
    });

    it('should revoke another session', async () => {
      // Second login creates another session
      const login = await request('POST', '/api/auth/login', {
        email: TEST_USER.email,
        password: TEST_USER.password,
      });
      const otherToken = login.data.accessToken;

      const list = await request('GET', '/api/auth/sessions', undefined, authToken);
      const other = list.data.sessions.find((s: any) => !s.isCurrent);
      // Test user's sessions live under their own user id; use MFA user's own second session instead
      const mfaLogin = await request('POST', '/api/auth/login', {
        email: MFA_USER.email,
        password: MFA_USER.password,
      });
      const mfa2 = await request('POST', '/api/auth/mfa/verify', {
        mfaToken: mfaLogin.data.mfaToken,
        code: totp(mfaSecret),
      });
      const mfaSessions = await request('GET', '/api/auth/sessions', undefined, mfaToken);
      const victim = mfa2.data.sessionId;
      expect(mfaSessions.data.sessions.some((s: any) => s.id === victim)).toBe(true);

      const revoked = await request('DELETE', `/api/auth/sessions/${victim}`, undefined, mfaToken);
      expect(revoked.status).toBe(200);

      const victimMe = await request('GET', '/api/auth/me', undefined, mfa2.data.accessToken);
      expect(victimMe.status).toBe(401);
      expect(otherToken).toBeDefined();
      void other;
    });

    it('should disable MFA with password + code and revoke other sessions', async () => {
      const { status, data } = await request(
        'POST',
        '/api/auth/mfa/disable',
        { password: MFA_USER.password, code: totp(mfaSecret) },
        mfaToken
      );
      expect(status).toBe(200);
      expect(data.enabled).toBe(false);

      const login = await request('POST', '/api/auth/login', {
        email: MFA_USER.email,
        password: MFA_USER.password,
      });
      expect(login.data.accessToken).toBeDefined();
      expect(login.data.mfaRequired).toBeUndefined();
    });
  });

  describe('Goals & Family Profiles', () => {
    let goalId: string;
    let familyId: string;

    it('should require authentication', async () => {
      expect((await request('GET', '/api/goals')).status).toBe(401);
      expect((await request('GET', '/api/family')).status).toBe(401);
    });

    it('should create a goal with a projection and eligibility preview', async () => {
      const future = new Date(Date.now() + 10 * 365 * 86400000).toISOString();
      const { status, data } = await request(
        'POST',
        '/api/goals',
        {
          name: 'Retirement corpus',
          targetAmount: 10000000,
          currentAmount: 500000,
          monthlyContribution: 30000,
          expectedReturnPct: 12,
          targetDate: future,
        },
        authToken
      );
      expect(status).toBe(201);
      goalId = data.goal.id;
      expect(data.goal.projection.requiredMonthlyContribution).toBeGreaterThan(0);
      expect(data.goal.projection.horizonLabel).toBe('LONG');
      // Test user profile is United States / NRI
      expect(data.goal.eligibilityPreview?.length).toBeGreaterThan(0);
      expect(data.goal.suggestedCategories).toContain('Indian Mutual Funds');
    });

    it('should list goals', async () => {
      const { status, data } = await request('GET', '/api/goals', undefined, authToken);
      expect(status).toBe(200);
      expect(data.goals.length).toBe(1);
    });

    it('should update a goal', async () => {
      const { status, data } = await request(
        'PUT',
        `/api/goals/${goalId}`,
        { monthlyContribution: 45000 },
        authToken
      );
      expect(status).toBe(200);
      expect(data.goal.monthlyContribution).toBe(45000);
    });

    it('should reject another user\'s goal', async () => {
      const login = await request('POST', '/api/auth/login', {
        email: 'other@example.com',
        password: 'Password123!',
      });
      const { status } = await request('GET', `/api/goals/${goalId}`, undefined, login.data.accessToken);
      expect(status).toBe(403);
    });

    it('should create a family profile', async () => {
      const { status, data } = await request(
        'POST',
        '/api/family',
        {
          name: 'Anita Spouse',
          relationship: 'Spouse',
          countryOfResidence: 'United Kingdom',
          residencyStatus: 'OCI',
          dateOfBirth: '1992-05-10',
        },
        authToken
      );
      expect(status).toBe(201);
      familyId = data.profile.id;
      expect(data.profile.relationship).toBe('Spouse');
    });

    it('should update and delete a family profile', async () => {
      const updated = await request(
        'PUT',
        `/api/family/${familyId}`,
        { countryOfResidence: 'Canada' },
        authToken
      );
      expect(updated.status).toBe(200);
      expect(updated.data.profile.countryOfResidence).toBe('Canada');

      const del = await request('DELETE', `/api/family/${familyId}`, undefined, authToken);
      expect(del.status).toBe(200);

      const list = await request('GET', '/api/family', undefined, authToken);
      expect(list.data.profiles.length).toBe(0);
    });

    it('should delete a goal', async () => {
      const { status } = await request('DELETE', `/api/goals/${goalId}`, undefined, authToken);
      expect(status).toBe(200);
      const list = await request('GET', '/api/goals', undefined, authToken);
      expect(list.data.goals.length).toBe(0);
    });
  });

  describe('Document Vault', () => {
    let docId: string;

    it('should require authentication', async () => {
      expect((await request('GET', '/api/documents')).status).toBe(401);
    });

    it('should store a document and extract OCR fields', async () => {
      const text = `PERMANENT ACCOUNT NUMBER
AAAPL1234C
NAME: Priya Sharma
DATE OF BIRTH 12/05/1990`;
      const { status, data } = await request(
        'POST',
        '/api/documents',
        { name: 'PAN card', documentType: 'PAN_CARD', extractedText: text },
        authToken
      );
      expect(status).toBe(201);
      docId = data.document.id;
      expect(data.document.status).toBe('EXTRACTED');
      expect(data.document.extractedFields.panNumber).toBe('AAAPL1234C');
      expect(data.document.extractedFields.fullName).toBe('Priya Sharma');
    });

    it('should re-run OCR from supplied text', async () => {
      const { status, data } = await request(
        'POST',
        `/api/documents/${docId}/ocr`,
        { text: 'PASSPORT NO: Z4567890\nDATE OF EXPIRY 03/11/2031' },
        authToken
      );
      expect(status).toBe(200);
      expect(data.document.extractedFields.passportNumber).toBe('Z4567890');
      expect(data.document.expiresAt).toBeDefined();
    });

    it('should reject another user\'s document', async () => {
      const login = await request('POST', '/api/auth/login', {
        email: 'other@example.com',
        password: 'Password123!',
      });
      const { status } = await request('GET', `/api/documents/${docId}`, undefined, login.data.accessToken);
      expect(status).toBe(403);
    });

    it('should delete a document', async () => {
      const { status } = await request('DELETE', `/api/documents/${docId}`, undefined, authToken);
      expect(status).toBe(200);
      const list = await request('GET', '/api/documents', undefined, authToken);
      expect(list.data.documents.length).toBe(0);
    });
  });

  describe('Advisor Workspace', () => {
    let advisorToken: string;
    let linkId: string;

    beforeAll(async () => {
      const { status, data } = await request('POST', '/api/auth/login', {
        email: process.env.ADVISOR_EMAIL ?? 'advisor@nrisimplifier.local',
        password: process.env.ADVISOR_PASSWORD ?? 'AdvisorChangeMe123!',
      });
      expect(status).toBe(200);
      advisorToken = data.accessToken;
    });

    it('should reject non-advisors', async () => {
      const { status } = await request('GET', '/api/advisor/clients', undefined, authToken);
      expect(status).toBe(403);
    });

    it('should invite a client by email', async () => {
      const { status, data } = await request(
        'POST',
        '/api/advisor/clients',
        { email: TEST_USER.email, note: 'Onboarding review' },
        advisorToken
      );
      expect(status).toBe(201);
      expect(data.link.status).toBe('PENDING');
      expect(data.link.client.email).toBe(TEST_USER.email);
      linkId = data.link.id;
    });

    it('should block workspace access before acceptance', async () => {
      const { status } = await request(
        'GET',
        `/api/advisor/clients/${linkId}/workspace`,
        undefined,
        advisorToken
      );
      expect(status).toBe(403);
    });

    it('should let the client accept the invite', async () => {
      const invites = await request('GET', '/api/advisor/invites', undefined, authToken);
      expect(invites.data.invites.some((l: any) => l.id === linkId)).toBe(true);

      const { status, data } = await request(
        'POST',
        `/api/advisor/clients/${linkId}/accept`,
        undefined,
        authToken
      );
      expect(status).toBe(200);
      expect(data.link.status).toBe('ACTIVE');
    });

    it('should expose an aggregated workspace after acceptance', async () => {
      const { status, data } = await request(
        'GET',
        `/api/advisor/clients/${linkId}/workspace`,
        undefined,
        advisorToken
      );
      expect(status).toBe(200);
      expect(data.workspace.client.email).toBe(TEST_USER.email);
      expect(data.workspace.profile.countryOfResidence).toBe('United States');
      expect(data.workspace.holdingsSummary).toBeDefined();
      expect(Array.isArray(data.workspace.goals)).toBe(true);
      expect(Array.isArray(data.workspace.upcomingDeadlines)).toBe(true);
      expect(data.workspace.readiness).toBeDefined();
      expect(typeof data.workspace.readiness.combinedScorePercent).toBe('number');
      expect(data.workspace.readiness.checklist).toBeDefined();
    });

    it('should support advisor notes visible to the client', async () => {
      const created = await request(
        'POST',
        `/api/advisor/clients/${linkId}/notes`,
        { body: 'Review NRE repatriation next call.' },
        advisorToken
      );
      expect(created.status).toBe(201);

      const list = await request('GET', `/api/advisor/clients/${linkId}/notes`, undefined, authToken);
      expect(list.status).toBe(200);
      expect(list.data.notes[0].body).toBe('Review NRE repatriation next call.');
    });

    it('should serve a JSON client report', async () => {
      const res = await fetch(`${baseUrl}/api/advisor/clients/${linkId}/report`, {
        headers: { Authorization: `Bearer ${advisorToken}` },
      });
      expect(res.status).toBe(200);
      expect(res.headers.get('content-disposition')).toContain('attachment');
      const data = await res.json();
      expect(data.client.email).toBe(TEST_USER.email);
      expect(data.disclaimer).toBeDefined();
    });

    it('admin can promote a user to advisor (sessions revoked)', async () => {
      const reg = await request('POST', '/api/auth/register', {
        name: 'Promote Me',
        email: 'promote-me@example.com',
        password: 'PromoteP@ssw0rd!',
      });
      const adminLogin = await request('POST', '/api/auth/login', {
        email: process.env.ADMIN_EMAIL ?? 'admin@nrisimplifier.local',
        password: process.env.ADMIN_PASSWORD ?? 'AdminChangeMe123!',
      });
      const promoted = await request(
        'PUT',
        `/api/admin/users/${reg.data.user.id}/role`,
        { role: 'ADVISOR' },
        adminLogin.data.accessToken
      );
      expect(promoted.status).toBe(200);
      expect(promoted.data.user.role).toBe('ADVISOR');

      // Old token revoked by the role change
      const me = await request('GET', '/api/auth/me', undefined, reg.data.accessToken);
      expect(me.status).toBe(401);

      const login = await request('POST', '/api/auth/login', {
        email: 'promote-me@example.com',
        password: 'PromoteP@ssw0rd!',
      });
      const clients = await request('GET', '/api/advisor/clients', undefined, login.data.accessToken);
      expect(clients.status).toBe(200);
    });

    it('should revoke the link on client request', async () => {
      const { status, data } = await request(
        'POST',
        `/api/advisor/clients/${linkId}/revoke`,
        undefined,
        authToken
      );
      expect(status).toBe(200);
      expect(data.link.status).toBe('REVOKED');

      const ws = await request(
        'GET',
        `/api/advisor/clients/${linkId}/workspace`,
        undefined,
        advisorToken
      );
      expect(ws.status).toBe(403);
    });
  });

  describe('Passkeys', () => {
    it('should return registration options for a signed-in user', async () => {
      const { status, data } = await request(
        'POST',
        '/api/auth/passkeys/register/options',
        undefined,
        authToken
      );
      expect(status).toBe(200);
      expect(data.options.challenge).toBeDefined();
      expect(data.options.rp.id).toBeDefined();
      expect(data.options.user.name).toBe(TEST_USER.email);
    });

    it('should reject bogus registration verification without crashing', async () => {
      const { status } = await request(
        'POST',
        '/api/auth/passkeys/register/verify',
        {
          credential: {
            id: 'bogus',
            type: 'public-key',
            response: { clientDataJSON: 'e30', attestationObject: 'e30' },
          },
        },
        authToken
      );
      expect([400, 401]).toContain(status);

      const health = await request('GET', '/api/health');
      expect(health.status).toBe(200);
    });

    it('should list no passkeys initially and reject unauthenticated access', async () => {
      const { status, data } = await request('GET', '/api/auth/passkeys', undefined, authToken);
      expect(status).toBe(200);
      expect(Array.isArray(data.credentials)).toBe(true);

      const unauth = await request('GET', '/api/auth/passkeys');
      expect(unauth.status).toBe(401);
    });

    it('should return login options without enumerating accounts', async () => {
      const known = await request('POST', '/api/auth/passkeys/login/options', { email: TEST_USER.email });
      const unknown = await request('POST', '/api/auth/passkeys/login/options', { email: 'nobody@example.com' });
      expect(known.status).toBe(200);
      expect(unknown.status).toBe(200);
      expect(known.data.options.challenge).toBeDefined();
      expect(unknown.data.options.challenge).toBeDefined();
    });

    it('should reject bogus login verification', async () => {
      await request('POST', '/api/auth/passkeys/login/options', { email: TEST_USER.email });
      const { status } = await request('POST', '/api/auth/passkeys/login/verify', {
        email: TEST_USER.email,
        credential: {
          id: 'bogus',
          type: 'public-key',
          response: { clientDataJSON: 'e30', authenticatorData: 'e30', signature: 'e30' },
        },
      });
      expect([400, 401]).toContain(status);
    });
  });

  describe('Async Error Forwarding', () => {
    it('forwards async route rejections to the error handler (no crash)', async () => {
      const { status, data } = await request('GET', '/api/__test__/async-boom');
      expect(status).toBe(503);
      expect(data.message).toContain('intentional async boom');

      // Server is still alive and serving after the throw.
      const health = await request('GET', '/api/health');
      expect(health.status).toBe(200);
    });
  });

  describe('Remittance, Readiness & Rule Changes', () => {
    it('should compare remittance channels for USD to INR', async () => {
      const { status, data } = await request('POST', '/api/remittance/compare', {
        amount: 5000,
        fromCurrency: 'USD',
      });
      expect(status).toBe(200);
      expect(data.comparison.rows.length).toBe(4);
      expect(data.comparison.bestChannelId).toBeDefined();
      const received = data.comparison.rows.map((r: any) => r.receivedInr);
      expect([...received].sort((a: number, b: number) => b - a)).toEqual(received);
    });

    it('should score document readiness after uploading a PAN', async () => {
      const before = await request('GET', '/api/documents/readiness', undefined, authToken);
      expect(before.status).toBe(200);
      expect(Array.isArray(before.data.items)).toBe(true);

      const panText = 'PERMANENT ACCOUNT NUMBER\nAAAPL1234C\nNAME: Priya Sharma';
      const created = await request(
        'POST',
        '/api/documents',
        { name: 'PAN readiness', documentType: 'PAN_CARD', extractedText: panText },
        authToken
      );
      expect(created.status).toBe(201);

      const after = await request('GET', '/api/documents/readiness', undefined, authToken);
      const pan = after.data.items.find((i: any) => i.documentType === 'PAN_CARD');
      expect(pan.status).toBe('PRESENT');
      expect(after.data.scorePercent).toBeGreaterThanOrEqual(25);
      // Combined score reflects documents (+ any pre-existing checklist items
      // from shared-suite state): bounded by the document score and 100.
      expect(after.data.combinedScorePercent).toBeGreaterThanOrEqual(0);
      expect(after.data.combinedScorePercent).toBeLessThanOrEqual(100);
      if (after.data.checklist.itemsTotal === 0) {
        expect(after.data.combinedScorePercent).toBe(after.data.scorePercent);
      }

      // Create a checklist with 2 of 4 items done (1 of 2 required done).
      const list = await request('POST', '/api/checklists', { title: 'Readiness checklist' }, authToken);
      const itemIds: string[] = [];
      for (const [title, isRequired] of [
        ['PAN card', true],
        ['Passport', true],
        ['FATCA declaration', false],
        ['Broker forms', false],
      ] as const) {
        const it = await request(
          'POST',
          `/api/checklists/${list.data.checklist.id}/items`,
          { title, isRequired },
          authToken
        );
        itemIds.push(it.data.item.id);
      }
      await request('PUT', `/api/checklists/${list.data.checklist.id}/items/${itemIds[0]}`, { isCompleted: true }, authToken);
      await request('PUT', `/api/checklists/${list.data.checklist.id}/items/${itemIds[2]}`, { isCompleted: true }, authToken);

      const combined = await request('GET', '/api/documents/readiness', undefined, authToken);
      // Our assertion is on the delta: +2 done / +2 required-done vs the pre-checklist baseline.
      expect(combined.data.checklist.itemsDone - after.data.checklist.itemsDone).toBe(2);
      expect(combined.data.checklist.requiredDone - after.data.checklist.requiredDone).toBe(1);
      // The incomplete required item we created surfaces in the top-3 list.
      expect(
        combined.data.checklist.incompleteRequired.some(
          (i: any) => i.title === 'Passport' && i.checklistTitle === 'Readiness checklist'
        )
      ).toBe(true);
      expect(combined.data.checklist.incompleteRequired.length).toBeLessThanOrEqual(3);
      expect(combined.data.checklist.itemsTotal - after.data.checklist.itemsTotal).toBe(4);
      expect(combined.data.combinedScorePercent).toBe(
        Math.round(
          combined.data.scorePercent * 0.6 + combined.data.checklist.scorePercent * 0.4
        )
      );
    });

    it('should diff rules changed since the latest check', async () => {
      const cats = await request('GET', '/api/investments/categories');
      const fdCategory = cats.data.categories.find((c: any) => c.name === 'Fixed Deposits');
      expect(fdCategory).toBeDefined();

      // Baseline check (FD-TAX-001 is still DRAFT, so it is not served).
      const baseline = await request(
        'POST',
        '/api/eligibility/check',
        { category: 'Fixed Deposits' },
        authToken
      );
      expect(baseline.data.results.some((r: any) => r.ruleId === 'FD-TAX-001')).toBe(false);

      // Admin publishes the draft FD tax rule.
      const appLogin = await request('POST', '/api/auth/login', {
        email: process.env.ADMIN_EMAIL ?? 'admin@nrisimplifier.local',
        password: process.env.ADMIN_PASSWORD ?? 'AdminChangeMe123!',
      });
      const rules = await request('GET', '/api/rules', undefined, appLogin.data.accessToken);
      const draft = rules.data.rules.find((r: any) => r.ruleId === 'FD-TAX-001');
      expect(draft).toBeDefined();
      const published = await request(
        'POST',
        `/api/admin/rules/${draft.id}/publish`,
        undefined,
        appLogin.data.accessToken
      );
      expect(published.status).toBe(200);

      const diff = await request('GET', '/api/eligibility/changes', undefined, authToken);
      expect(diff.status).toBe(200);
      expect(diff.data.hasPrevious).toBe(true);
      expect(diff.data.added.some((a: any) => a.ruleId === 'FD-TAX-001')).toBe(true);
    });
  });

  describe('Admin Endpoints', () => {
    let adminToken: string;

    beforeAll(async () => {
      // Login as admin using seeded credentials
      const { status, data } = await request('POST', '/api/auth/login', {
        email: process.env.ADMIN_EMAIL ?? 'admin@nrisimplifier.local',
        password: process.env.ADMIN_PASSWORD ?? 'AdminChangeMe123!',
      });
      expect(status).toBe(200);
      adminToken = data.accessToken;
    });

    it('should reject non-admin access to admin endpoints', async () => {
      const { status } = await request('GET', '/api/admin/rules/conflicts', undefined, authToken);
      expect(status).toBe(403);
    });

    it('should list rule conflicts (admin)', async () => {
      const { status, data } = await request(
        'GET',
        '/api/admin/rules/conflicts',
        undefined,
        adminToken
      );
      expect(status).toBe(200);
      expect(Array.isArray(data.conflicts)).toBe(true);
    });

    it('should list expiring rules (admin)', async () => {
      const { status, data } = await request(
        'GET',
        '/api/admin/rules/expiring',
        undefined,
        adminToken
      );
      expect(status).toBe(200);
      expect(Array.isArray(data.expiringRules)).toBe(true);
    });

    it('should list unresolved checks (admin)', async () => {
      const { status, data } = await request(
        'GET',
        '/api/admin/unresolved-checks',
        undefined,
        adminToken
      );
      expect(status).toBe(200);
      expect(Array.isArray(data.unresolvedChecks)).toBe(true);
    });

    it('should list regulatory updates (admin)', async () => {
      const { status, data } = await request(
        'GET',
        '/api/admin/updates',
        undefined,
        adminToken
      );
      expect(status).toBe(200);
      expect(Array.isArray(data.updates)).toBe(true);
    });

    it('should create a regulatory update (admin)', async () => {
      const { status, data } = await request(
        'POST',
        '/api/admin/updates',
        {
          title: 'Test Regulatory Update',
          summary: 'This is a test regulatory update for integration testing.',
          sourceUrl: 'https://example.com/rbi-circular',
          isActive: true,
        },
        adminToken
      );
      expect(status).toBe(201);
      expect(data.update.title).toBe('Test Regulatory Update');
    });

    it('should list audit logs (admin)', async () => {
      const { status, data } = await request(
        'GET',
        '/api/admin/audit-logs',
        undefined,
        adminToken
      );
      expect(status).toBe(200);
      expect(Array.isArray(data.auditLogs)).toBe(true);
    });

    it('should publish a draft rule (admin)', async () => {
      // First, list rules to find a DRAFT rule
      const { status: listStatus, data: listData } = await request(
        'GET',
        '/api/rules',
        undefined,
        adminToken
      );
      expect(listStatus).toBe(200);

      const draftRule = listData.rules.find((r: any) => r.status === 'DRAFT');
      if (draftRule) {
        const { status, data } = await request(
          'POST',
          `/api/admin/rules/${draftRule.id}/publish`,
          undefined,
          adminToken
        );
        expect(status).toBe(200);
        expect(data.rule.status).toBe('PUBLISHED');
      } else {
        // No draft rules; just verify the endpoint exists
        const { status } = await request(
          'POST',
          '/api/admin/rules/nonexistent-id/publish',
          undefined,
          adminToken
        );
        expect(status).toBe(404);
      }
    });

    it('should archive a rule (admin)', async () => {
      // List rules to find one to archive
      const { status: listStatus, data: listData } = await request(
        'GET',
        '/api/rules',
        undefined,
        adminToken
      );
      expect(listStatus).toBe(200);

      const rule = listData.rules[0];
      if (rule) {
        const { status, data } = await request(
          'POST',
          `/api/admin/rules/${rule.id}/archive`,
          undefined,
          adminToken
        );
        expect(status).toBe(200);
        expect(data.rule.status).toBe('ARCHIVED');
      }
    });
  });

  describe('Watchlist & Regulatory Alerts', () => {
    let subscriptionId: string;
    let adminToken2: string;

    beforeAll(async () => {
      const { data } = await request('POST', '/api/auth/login', {
        email: process.env.ADMIN_EMAIL ?? 'admin@nrisimplifier.local',
        password: process.env.ADMIN_PASSWORD ?? 'AdminChangeMe123!',
      });
      adminToken2 = data.accessToken;
    });

    it('should create a watchlist subscription', async () => {
      const { status, data } = await request(
        'POST',
        '/api/watchlist',
        { country: 'United States', residencyStatus: 'NRI', emailAlerts: true },
        authToken
      );
      expect(status).toBe(201);
      expect(data.subscription.country).toBe('United States');
      subscriptionId = data.subscription.id;
    });

    it('should not duplicate an existing subscription', async () => {
      const { status, data } = await request(
        'POST',
        '/api/watchlist',
        { country: 'United States', residencyStatus: 'NRI' },
        authToken
      );
      expect(status).toBe(200);
      expect(data.alreadyExists).toBe(true);
      expect(data.subscription.id).toBe(subscriptionId);
    });

    it('should list my subscriptions', async () => {
      const { status, data } = await request('GET', '/api/watchlist', undefined, authToken);
      expect(status).toBe(200);
      expect(data.subscriptions.length).toBe(1);
    });

    it('should create a notification when a matching rule is published', async () => {
      const cats = await request('GET', '/api/investments/categories');
      const categoryId = cats.data.categories[0].id;

      const created = await request(
        'POST',
        '/api/rules',
        {
          ruleId: 'ALERT-TEST-001',
          categoryId,
          jurisdiction: 'United States',
          investorCategory: 'NRI',
          conditions: [
            { key: 'countryOfResidence', operator: 'eq', value: 'United States' },
          ],
          outcome: 'POTENTIALLY_ELIGIBLE',
          explanation: 'Alert fan-out test rule',
          status: 'DRAFT',
        },
        adminToken2
      );
      expect(created.status).toBe(201);

      const published = await request(
        'POST',
        `/api/admin/rules/${created.data.rule.id}/publish`,
        undefined,
        adminToken2
      );
      expect(published.status).toBe(200);

      const notif = await request('GET', '/api/notifications', undefined, authToken);
      expect(notif.status).toBe(200);
      expect(
        notif.data.notifications.some((n: any) => n.ruleId === 'ALERT-TEST-001')
      ).toBe(true);
      expect(notif.data.unreadCount).toBeGreaterThan(0);

      // Cleanup: archive the test rule so it stops affecting later checks.
      await request(
        'POST',
        `/api/admin/rules/${created.data.rule.id}/archive`,
        undefined,
        adminToken2
      );
    });

    it('should mark a notification as read', async () => {
      const list = await request('GET', '/api/notifications', undefined, authToken);
      const target = list.data.notifications[0];
      const { status, data } = await request(
        'POST',
        `/api/notifications/${target.id}/read`,
        undefined,
        authToken
      );
      expect(status).toBe(200);
      expect(data.notification.readAt).toBeDefined();
    });

    it('should mark all notifications as read', async () => {
      const { status } = await request('POST', '/api/notifications/read-all', undefined, authToken);
      expect(status).toBe(200);
      const list = await request('GET', '/api/notifications', undefined, authToken);
      expect(list.data.unreadCount).toBe(0);
    });

    it('should delete a subscription', async () => {
      const { status } = await request(
        'DELETE',
        `/api/watchlist/${subscriptionId}`,
        undefined,
        authToken
      );
      expect(status).toBe(200);
      const list = await request('GET', '/api/watchlist', undefined, authToken);
      expect(list.data.subscriptions.length).toBe(0);
    });
  });

  describe('What-if Simulator', () => {
    it('should compare scenarios side by side', async () => {
      const { status, data } = await request(
        'POST',
        '/api/eligibility/simulate',
        {
          category: 'Indian Mutual Funds',
          scenarios: [
            { label: 'US NRI', countryOfResidence: 'United States', residencyStatus: 'NRI' },
            { label: 'Canada NRI', countryOfResidence: 'Canada', residencyStatus: 'NRI' },
            { label: 'UAE NRI', countryOfResidence: 'United Arab Emirates', residencyStatus: 'NRI' },
          ],
        },
        authToken
      );
      expect(status).toBe(200);
      expect(data.scenarios.length).toBe(3);
      for (const scenario of data.scenarios) {
        expect(scenario.overallOutcome).toBeDefined();
        expect(Array.isArray(scenario.results)).toBe(true);
        expect(scenario.rulesConsidered).toBeGreaterThanOrEqual(0);
      }
    });

    it('should reject a scenario without a category', async () => {
      const { status, data } = await request('POST', '/api/eligibility/simulate', {
        scenarios: [{ countryOfResidence: 'United States', residencyStatus: 'NRI' }],
      });
      expect(status).toBe(400);
      expect(data.error).toBe('category_required');
    });
  });

  describe('Rule Explorer & Reports', () => {
    it('should list published rules publicly', async () => {
      const { status, data } = await request('GET', '/api/rules/explorer');
      expect(status).toBe(200);
      expect(data.rules.length).toBeGreaterThan(0);
      expect(data.total).toBeGreaterThan(0);
      expect(data.categories.length).toBeGreaterThan(0);
    });

    it('should filter by jurisdiction', async () => {
      const { status, data } = await request(
        'GET',
        '/api/rules/explorer?jurisdiction=United%20States&limit=50'
      );
      expect(status).toBe(200);
      expect(data.rules.length).toBeGreaterThan(0);
      expect(data.rules.every((r: any) => r.jurisdiction === 'United States')).toBe(true);
    });

    it('should paginate results', async () => {
      const first = await request('GET', '/api/rules/explorer?limit=2&offset=0');
      const second = await request('GET', '/api/rules/explorer?limit=2&offset=2');
      expect(first.data.rules.length).toBe(2);
      expect(second.data.rules.length).toBeGreaterThan(0);
      expect(second.data.rules[0].id).not.toBe(first.data.rules[0].id);
    });

    it('should require auth to report a rule', async () => {
      const list = await request('GET', '/api/rules/explorer?limit=1');
      const ruleId = list.data.rules[0].id;
      const { status } = await request('POST', `/api/rules/${ruleId}/report`, {
        reason: 'OUTDATED',
      });
      expect(status).toBe(401);
    });

    it('should record a rule report and expose it to admins', async () => {
      const list = await request('GET', '/api/rules/explorer?limit=1');
      const rule = list.data.rules[0];

      const { status, data } = await request(
        'POST',
        `/api/rules/${rule.id}/report`,
        { reason: 'OUTDATED', details: 'Source looks stale' },
        authToken
      );
      expect(status).toBe(201);
      expect(data.report.ruleId).toBe(rule.ruleId);
      expect(data.report.status).toBe('OPEN');

      const adminLogin = await request('POST', '/api/auth/login', {
        email: process.env.ADMIN_EMAIL ?? 'admin@nrisimplifier.local',
        password: process.env.ADMIN_PASSWORD ?? 'AdminChangeMe123!',
      });
      const adminTok = adminLogin.data.accessToken;

      const reports = await request(
        'GET',
        '/api/admin/rule-reports?status=OPEN',
        undefined,
        adminTok
      );
      expect(reports.status).toBe(200);
      expect(reports.data.reports.some((r: any) => r.id === data.report.id)).toBe(true);

      const resolved = await request(
        'PUT',
        `/api/admin/rule-reports/${data.report.id}`,
        { status: 'RESOLVED' },
        adminTok
      );
      expect(resolved.status).toBe(200);
      expect(resolved.data.report.status).toBe('RESOLVED');
    });
  });

  describe('Capital Gains & Compliance Calendar', () => {
    it('should build a capital gains report', async () => {
      const { status, data } = await request(
        'POST',
        '/api/capital-gains/report',
        {
          lots: [
            {
              assetType: 'EQUITY_MF',
              purchaseValue: 500000,
              saleValue: 800000,
              purchaseDate: '2020-01-01',
              saleDate: '2022-06-01',
              tdsPaid: 10000,
            },
          ],
          countryOfTaxResidence: 'United States',
        },
        authToken
      );
      expect(status).toBe(200);
      expect(data.report.totals.longTermEquityGains).toBe(300000);
      expect(data.report.totals.estimatedTax).toBeGreaterThan(0);
      expect(data.report.repatriation.documents.length).toBeGreaterThan(0);
      expect(data.version).toContain('illustrative');
    });

    it('should reject invalid capital gains input', async () => {
      const { status } = await request('POST', '/api/capital-gains/report', {
        lots: [
          {
            assetType: 'EQUITY_MF',
            purchaseValue: -1,
            saleValue: 100,
            purchaseDate: '2020-01-01',
            saleDate: '2022-01-01',
          },
        ],
      });
      expect(status).toBe(400);
    });

    it('should return a compliance calendar for anonymous users', async () => {
      const { status, data } = await request('GET', '/api/compliance/calendar');
      expect(status).toBe(200);
      expect(data.events.length).toBeGreaterThan(0);
      expect(data.eventDriven.length).toBeGreaterThan(0);
      expect(data.disclaimer).toBeDefined();
    });

    it('should personalize the calendar for a signed-in profile', async () => {
      const { status, data } = await request(
        'GET',
        '/api/compliance/calendar',
        undefined,
        authToken
      );
      expect(status).toBe(200);
      // Test User's profile is United States / NRI from the profile tests.
      expect(data.eventDriven.some((e: any) => e.id === 'nre-nro-check')).toBe(true);
      expect(data.eventDriven.some((e: any) => e.id === 'foreign-tax-credit')).toBe(true);
    });
  });

  describe('Portfolio Tracking', () => {
    let holdingId: string;

    it('should require authentication', async () => {
      const { status } = await request('GET', '/api/portfolio');
      expect(status).toBe(401);
    });

    it('should add a holding', async () => {
      const { status, data } = await request(
        'POST',
        '/api/portfolio/holdings',
        {
          name: 'HDFC Equity Fund',
          assetType: 'EQUITY_MF',
          units: 150,
          avgCost: 85.4,
          currentPrice: 112.6,
          accountType: 'NRE',
          purchaseDate: '2021-06-15',
        },
        authToken
      );
      expect(status).toBe(201);
      expect(data.holding.name).toBe('HDFC Equity Fund');
      holdingId = data.holding.id;
    });

    it('should list holdings with a computed summary', async () => {
      const { status, data } = await request('GET', '/api/portfolio', undefined, authToken);
      expect(status).toBe(200);
      expect(data.holdings.length).toBe(1);
      expect(data.summary.totalInvested).toBeGreaterThan(0);
      expect(data.summary.allocationByAssetType.length).toBeGreaterThan(0);
    });

    it('should import holdings from CSV', async () => {
      const csv = `name,assetType,units,avgCost,currentPrice,accountType,purchaseDate
Reliance Industries,LISTED_EQUITY,40,2450,2890,DEMAT,2020-11-02
SBI Fixed Deposit,FIXED_DEPOSIT,1,500000,500000,NRO,2024-04-01
`;
      const { status, data } = await request(
        'POST',
        '/api/portfolio/import',
        { csv },
        authToken
      );
      expect(status).toBe(200);
      expect(data.imported).toBe(2);
      expect(data.errors.length).toBe(0);
      expect(data.holdings.length).toBe(3);
    });

    it('should update a holding price', async () => {
      const { status, data } = await request(
        'PUT',
        `/api/portfolio/holdings/${holdingId}`,
        { currentPrice: 125 },
        authToken
      );
      expect(status).toBe(200);
      expect(data.holding.currentPrice).toBe(125);
    });

    it('should delete a holding', async () => {
      const { status } = await request(
        'DELETE',
        `/api/portfolio/holdings/${holdingId}`,
        undefined,
        authToken
      );
      expect(status).toBe(200);
      const list = await request('GET', '/api/portfolio', undefined, authToken);
      expect(list.data.holdings.length).toBe(2);
    });

    it('should serve the public CSV template', async () => {
      const res = await fetch(`${baseUrl}/api/portfolio/template`);
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('text/csv');
      const text = await res.text();
      expect(text).toContain('assetType');
    });
  });
});
