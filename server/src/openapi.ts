/**
 * OpenAPI specification for NRI Investment Simplifier API
 * This document describes all available API endpoints, request/response formats,
 * authentication requirements, and error responses.
 */

export const openapiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'NRI Investment Simplifier API',
    version: '1.0.0',
    description:
      'AI-powered FinTech platform that helps Non-Resident Indians (NRIs) understand ' +
      'which investments in India may be available to them based on their country of residence, ' +
      'residency status, investment goals, and repatriation requirements.',
    contact: {
      name: 'NRI Investment Simplifier Team',
      email: 'support@nrisimplifier.local',
    },
    license: {
      name: 'MIT',
      url: 'https://opensource.org/licenses/MIT',
    },
  },
  servers: [
    {
      url: 'http://localhost:4000',
      description: 'Development server',
    },
    {
      url: 'https://api.nrisimplifier.local',
      description: 'Production server',
    },
  ],
  tags: [
    { name: 'Authentication', description: 'User authentication and account management' },
    { name: 'Profile', description: 'User profile management' },
    { name: 'Eligibility', description: 'Investment eligibility checks' },
    { name: 'Investments', description: 'Investment categories and information' },
    { name: 'Rules', description: 'Regulatory eligibility rules management (Admin)' },
    { name: 'Sources', description: 'Regulatory sources' },
    { name: 'Assistant', description: 'AI regulatory assistant chat' },
    { name: 'Checklist', description: 'Document checklist management' },
    { name: 'Tax', description: 'Tax and repatriation estimation' },
    { name: 'Saved Investments', description: 'User saved investment options' },
    { name: 'Admin', description: 'Administrator-only operations' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'JWT access token obtained from /api/auth/login',
      },
      csrfToken: {
        type: 'apiKey',
        in: 'header',
        name: 'X-XSRF-TOKEN',
        description: 'CSRF token obtained from /api/auth/csrf-token cookie',
      },
      cookieAuth: {
        type: 'apiKey',
        in: 'cookie',
        name: 'access_token',
        description: 'JWT access token stored in httpOnly cookie',
      },
    },
    schemas: {
      User: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid', description: 'Unique user identifier' },
          email: { type: 'string', format: 'email', description: 'User email address' },
          name: { type: 'string', description: 'User full name' },
          role: { type: 'string', enum: ['USER', 'ADMIN'], description: 'User role' },
          emailVerified: { type: 'boolean', description: 'Whether email is verified' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      UserProfile: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          userId: { type: 'string', format: 'uuid' },
          countryOfResidence: { type: 'string' },
          residencyStatus: { type: 'string', enum: ['NRI', 'OCI', 'Other / unsure'] },
          investmentObjectives: { type: 'array', items: { type: 'string' } },
          riskPreference: { type: 'string', enum: ['Conservative', 'Moderate', 'Aggressive'] },
          investmentAmountRange: { type: 'string' },
          repatriationPreference: { type: 'string' },
          existingBanking: { type: 'array', items: { type: 'string' } },
          completedOnboarding: { type: 'boolean' },
        },
      },
      InvestmentCategory: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          name: { type: 'string' },
          slug: { type: 'string' },
          description: { type: 'string' },
          riskLevel: { type: 'string' },
          liquidity: { type: 'string' },
          repatriation: { type: 'string' },
          taxComplexity: { type: 'string' },
          accountRequirements: { type: 'string' },
          officialSources: { type: 'array', items: { type: 'string' } },
          isActive: { type: 'boolean' },
        },
      },
      EligibilityCheck: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          categoryId: { type: 'string', format: 'uuid' },
          countryOfResidence: { type: 'string' },
          residencyStatus: { type: 'string' },
          investmentAmount: { type: 'string' },
          repatriationPreference: { type: 'string' },
          overallOutcome: { type: 'string' },
          summary: { type: 'string' },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      EligibilityResult: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          category: { type: 'string' },
          outcome: { type: 'string' },
          label: { type: 'string' },
          explanation: { type: 'string' },
          conditions: { type: 'string' },
          exceptions: { type: 'string' },
          accountType: { type: 'string' },
          documentation: { type: 'string' },
          repatriation: { type: 'string' },
          taxConsiderations: { type: 'string' },
          sourceUrl: { type: 'string' },
          sourceName: { type: 'string' },
          reviewStatus: { type: 'string' },
          version: { type: 'integer' },
          isIllustrative: { type: 'boolean' },
        },
      },
      ErrorResponse: {
        type: 'object',
        properties: {
          error: { type: 'string' },
          message: { type: 'string' },
          issues: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                path: { type: 'string' },
                message: { type: 'string' },
              },
            },
          },
        },
      },
    },
  },
  paths: {
    '/api/auth/register': {
      post: {
        tags: ['Authentication'],
        summary: 'Register a new user',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'email', 'password'],
                properties: {
                  name: { type: 'string', description: 'Full name' },
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string', minLength: 8, description: 'Password' },
                },
              },
            },
          },
        },
        responses: {
          201: {
            description: 'User registered successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    user: { $ref: '#/components/schemas/User' },
                    accessToken: { type: 'string' },
                  },
                },
              },
            },
          },
          400: { $ref: '#/components/schemas/ErrorResponse' },
          409: { $ref: '#/components/schemas/ErrorResponse' },
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Authentication'],
        summary: 'User login',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Login successful',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    user: { $ref: '#/components/schemas/User' },
                    accessToken: { type: 'string' },
                  },
                },
              },
            },
          },
          401: { $ref: '#/components/schemas/ErrorResponse' },
          423: { description: 'Account locked' },
        },
      },
    },
    '/api/auth/logout': {
      post: {
        tags: ['Authentication'],
        summary: 'User logout',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'Logged out successfully',
          },
        },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Authentication'],
        summary: 'Get current user profile',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'User profile',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    user: { $ref: '#/components/schemas/User' },
                    profile: { $ref: '#/components/schemas/UserProfile' },
                    onboardingCompleted: { type: 'boolean' },
                  },
                },
              },
            },
          },
          401: { $ref: '#/components/schemas/ErrorResponse' },
        },
      },
    },
    '/api/auth/account/export': {
      get: {
        tags: ['Authentication'],
        summary: 'Export user data (GDPR)',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'User data export',
          },
        },
      },
    },
    '/api/auth/account': {
      delete: {
        tags: ['Authentication'],
        summary: 'Delete account (GDPR right to erasure)',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'Account deleted',
          },
        },
      },
    },
    '/api/profile': {
      get: {
        tags: ['Profile'],
        summary: 'Get user profile',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'User profile',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    user: { $ref: '#/components/schemas/User' },
                    profile: { $ref: '#/components/schemas/UserProfile' },
                  },
                },
              },
            },
          },
          401: { $ref: '#/components/schemas/ErrorResponse' },
        },
      },
      put: {
        tags: ['Profile'],
        summary: 'Update user profile',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  countryOfResidence: { type: 'string' },
                  residencyStatus: { type: 'string' },
                  investmentObjectives: { type: 'array', items: { type: 'string' } },
                  riskPreference: { type: 'string' },
                  investmentAmountRange: { type: 'string' },
                  repatriationPreference: { type: 'string' },
                  existingBanking: { type: 'array', items: { type: 'string' } },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Profile updated' },
          400: { $ref: '#/components/schemas/ErrorResponse' },
          401: { $ref: '#/components/schemas/ErrorResponse' },
        },
      },
    },
    '/api/eligibility/check': {
      post: {
        tags: ['Eligibility'],
        summary: 'Run eligibility check',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  category: { type: 'string' },
                  investmentAmount: { type: 'string' },
                  repatriationPreference: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Eligibility check result',
          },
        },
      },
    },
    '/api/eligibility/history': {
      get: {
        tags: ['Eligibility'],
        summary: 'Get eligibility check history',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'Eligibility check history',
          },
        },
      },
    },
    '/api/investments/categories': {
      get: {
        tags: ['Investments'],
        summary: 'List investment categories',
        security: [],
        responses: {
          200: {
            description: 'Investment categories',
          },
        },
      },
    },
    '/api/rules': {
      get: {
        tags: ['Rules'],
        summary: 'List eligibility rules',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'Eligibility rules',
          },
        },
      },
      post: {
        tags: ['Rules'],
        summary: 'Create eligibility rule (Admin)',
        security: [{ bearerAuth: [] }],
        responses: {
          201: { description: 'Rule created' },
          403: { description: 'Admin required' },
        },
      },
    },
    '/api/assistant/chat': {
      post: {
        tags: ['Assistant'],
        summary: 'Chat with AI assistant',
        security: [],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['message'],
                properties: {
                  message: { type: 'string' },
                  conversationId: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Assistant response',
          },
        },
      },
    },
    '/api/checklists': {
      get: {
        tags: ['Checklist'],
        summary: 'List checklists',
        security: [{ bearerAuth: [] }],
      },
      post: {
        tags: ['Checklist'],
        summary: 'Create checklist',
        security: [{ bearerAuth: [] }],
      },
    },
    '/api/tax/estimate': {
      post: {
        tags: ['Tax'],
        summary: 'Estimate tax',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  investmentType: { type: 'string' },
                  investmentAmount: { type: 'number' },
                  purchaseValue: { type: 'number' },
                  saleValue: { type: 'number' },
                  holdingPeriodYears: { type: 'number' },
                  countryOfTaxResidence: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Tax estimate',
          },
        },
      },
    },
    '/api/saved-investments': {
      get: {
        tags: ['Saved Investments'],
        summary: 'List saved investments',
        security: [{ bearerAuth: [] }],
      },
      post: {
        tags: ['Saved Investments'],
        summary: 'Save investment',
        security: [{ bearerAuth: [] }],
      },
    },
    '/api/eligibility/simulate': {
      post: {
        tags: ['Eligibility'],
        summary: 'Compare up to five hypothetical profiles with the deterministic engine',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  category: { type: 'string' },
                  scenarios: {
                    type: 'array',
                    maxItems: 5,
                    items: {
                      type: 'object',
                      properties: {
                        label: { type: 'string' },
                        countryOfResidence: { type: 'string' },
                        residencyStatus: { type: 'string' },
                        category: { type: 'string' },
                        repatriationPreference: { type: 'string' },
                        investmentAmount: { type: 'string' },
                        existingBanking: { type: 'array', items: { type: 'string' } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Per-scenario outcomes, rule chain, conflicts, missing inputs' },
          400: { $ref: '#/components/schemas/ErrorResponse' },
        },
      },
    },
    '/api/rules/explorer': {
      get: {
        tags: ['Rules'],
        summary: 'Public published-rule browser (search, filters, pagination)',
        parameters: [
          { name: 'q', in: 'query', schema: { type: 'string' } },
          { name: 'jurisdiction', in: 'query', schema: { type: 'string' } },
          { name: 'categoryId', in: 'query', schema: { type: 'string' } },
          { name: 'limit', in: 'query', schema: { type: 'integer', maximum: 50 } },
          { name: 'offset', in: 'query', schema: { type: 'integer' } },
        ],
        responses: {
          200: { description: 'Paginated published rules with category metadata' },
        },
      },
    },
    '/api/rules/{id}/report': {
      post: {
        tags: ['Rules'],
        summary: 'Flag a rule as outdated or incorrect',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['reason'],
                properties: {
                  reason: {
                    type: 'string',
                    enum: ['OUTDATED', 'INCORRECT', 'SOURCE_UNAVAILABLE', 'OTHER'],
                  },
                  details: { type: 'string', maxLength: 2000 },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Report queued for admin review' },
          401: { $ref: '#/components/schemas/ErrorResponse' },
          404: { $ref: '#/components/schemas/ErrorResponse' },
        },
      },
    },
    '/api/watchlist': {
      get: {
        tags: ['Watchlist'],
        summary: 'List my regulatory-alert subscriptions',
        security: [{ bearerAuth: [] }],
      },
      post: {
        tags: ['Watchlist'],
        summary: 'Follow a country + residency profile for rule-change alerts',
        security: [{ bearerAuth: [] }],
      },
      delete: {
        tags: ['Watchlist'],
        summary: 'Remove a subscription (path: /api/watchlist/{id})',
        security: [{ bearerAuth: [] }],
      },
    },
    '/api/notifications': {
      get: {
        tags: ['Notifications'],
        summary: 'List my notifications and unread count',
        security: [{ bearerAuth: [] }],
      },
    },
    '/api/notifications/{id}/read': {
      post: {
        tags: ['Notifications'],
        summary: 'Mark one notification as read',
        security: [{ bearerAuth: [] }],
      },
    },
    '/api/notifications/read-all': {
      post: {
        tags: ['Notifications'],
        summary: 'Mark all notifications as read',
        security: [{ bearerAuth: [] }],
      },
    },
    '/api/admin/rule-reports': {
      get: {
        tags: ['Admin'],
        summary: 'List user-submitted rule reports',
        security: [{ bearerAuth: [] }],
      },
      put: {
        tags: ['Admin'],
        summary: 'Resolve or dismiss a report (path: /api/admin/rule-reports/{id})',
        security: [{ bearerAuth: [] }],
      },
    },
    '/api/capital-gains/report': {
      post: {
        tags: ['Tax'],
        summary: 'Multi-lot capital gains classification with illustrative tax and repatriation checklist',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['lots'],
                properties: {
                  lots: {
                    type: 'array',
                    maxItems: 50,
                    items: {
                      type: 'object',
                      required: [
                        'assetType',
                        'purchaseValue',
                        'saleValue',
                        'purchaseDate',
                        'saleDate',
                      ],
                      properties: {
                        label: { type: 'string' },
                        assetType: {
                          type: 'string',
                          enum: [
                            'EQUITY_MF',
                            'LISTED_EQUITY',
                            'DEBT_MF',
                            'PROPERTY',
                            'FIXED_DEPOSIT',
                            'OTHER',
                          ],
                        },
                        purchaseValue: { type: 'number' },
                        saleValue: { type: 'number' },
                        purchaseDate: { type: 'string', format: 'date' },
                        saleDate: { type: 'string', format: 'date' },
                        expenses: { type: 'number' },
                        tdsPaid: { type: 'number' },
                      },
                    },
                  },
                  countryOfTaxResidence: { type: 'string' },
                  financialYear: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Report with per-lot results, totals, DTAA and repatriation sections' },
          400: { $ref: '#/components/schemas/ErrorResponse' },
        },
      },
    },
    '/api/compliance/calendar': {
      get: {
        tags: ['Tax'],
        summary: 'Next 12 months of Indian tax/reporting deadlines plus event-driven obligations',
        parameters: [
          { name: 'residencyStatus', in: 'query', schema: { type: 'string' } },
          { name: 'countryOfResidence', in: 'query', schema: { type: 'string' } },
        ],
        responses: {
          200: { description: 'Dated events (sorted) and event-driven checklist' },
        },
      },
    },
    '/api/portfolio': {
      get: {
        tags: ['Portfolio'],
        summary: 'List holdings with allocation and XIRR summary',
        security: [{ bearerAuth: [] }],
      },
    },
    '/api/portfolio/holdings': {
      post: {
        tags: ['Portfolio'],
        summary: 'Add a holding',
        security: [{ bearerAuth: [] }],
      },
    },
    '/api/portfolio/holdings/{id}': {
      put: {
        tags: ['Portfolio'],
        summary: 'Update a holding (e.g. current price)',
        security: [{ bearerAuth: [] }],
      },
      delete: {
        tags: ['Portfolio'],
        summary: 'Delete a holding',
        security: [{ bearerAuth: [] }],
      },
    },
    '/api/portfolio/import': {
      post: {
        tags: ['Portfolio'],
        summary: 'Import holdings from CSV text (per-row errors reported)',
        security: [{ bearerAuth: [] }],
      },
    },
    '/api/portfolio/template': {
      get: {
        tags: ['Portfolio'],
        summary: 'Download the CSV import template',
      },
    },
    '/api/auth/mfa/verify': {
      post: {
        tags: ['Authentication'],
        summary: 'Exchange MFA challenge token + TOTP/recovery code for a session',
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['mfaToken'], properties: { mfaToken: { type: 'string' }, code: { type: 'string' }, recoveryCode: { type: 'string' } } } } } },
        responses: { 200: { description: 'Session issued' }, 401: { $ref: '#/components/schemas/ErrorResponse' } },
      },
    },
    '/api/auth/mfa/status': { get: { tags: ['Authentication'], summary: 'MFA enrollment status and recovery codes remaining', security: [{ bearerAuth: [] }] } },
    '/api/auth/mfa/setup': { post: { tags: ['Authentication'], summary: 'Start authenticator enrollment (returns secret, otpauth URL, recovery codes)', security: [{ bearerAuth: [] }] } },
    '/api/auth/mfa/enable': { post: { tags: ['Authentication'], summary: 'Confirm enrollment with a TOTP code', security: [{ bearerAuth: [] }] } },
    '/api/auth/mfa/disable': { post: { tags: ['Authentication'], summary: 'Disable MFA (password + factor required; other sessions revoked)', security: [{ bearerAuth: [] }] } },
    '/api/auth/sessions': { get: { tags: ['Authentication'], summary: 'Active sessions for the current user', security: [{ bearerAuth: [] }] } },
    '/api/auth/sessions/{id}': { delete: { tags: ['Authentication'], summary: 'Revoke one session', security: [{ bearerAuth: [] }] } },
    '/api/auth/sessions/revoke-all': { post: { tags: ['Authentication'], summary: 'Revoke all sessions except the current one', security: [{ bearerAuth: [] }] } },
    '/api/goals': {
      get: { tags: ['Goals'], summary: 'List goals with projections and eligibility previews', security: [{ bearerAuth: [] }] },
      post: { tags: ['Goals'], summary: 'Create a goal', security: [{ bearerAuth: [] }] },
    },
    '/api/goals/{id}': {
      get: { tags: ['Goals'], summary: 'Goal detail with projection', security: [{ bearerAuth: [] }] },
      put: { tags: ['Goals'], summary: 'Update a goal', security: [{ bearerAuth: [] }] },
      delete: { tags: ['Goals'], summary: 'Delete a goal', security: [{ bearerAuth: [] }] },
    },
    '/api/family': {
      get: { tags: ['Family'], summary: 'List family eligibility profiles', security: [{ bearerAuth: [] }] },
      post: { tags: ['Family'], summary: 'Add a family profile', security: [{ bearerAuth: [] }] },
    },
    '/api/family/{id}': {
      put: { tags: ['Family'], summary: 'Update a family profile', security: [{ bearerAuth: [] }] },
      delete: { tags: ['Family'], summary: 'Delete a family profile', security: [{ bearerAuth: [] }] },
    },
    '/api/documents': {
      get: { tags: ['Documents'], summary: 'List vault documents (content excluded, expiry status included)', security: [{ bearerAuth: [] }] },
      post: { tags: ['Documents'], summary: 'Upload a document (base64, max 5 MB) and extract fields from OCR text', security: [{ bearerAuth: [] }] },
    },
    '/api/documents/{id}': {
      get: { tags: ['Documents'], summary: 'Document detail with extracted fields', security: [{ bearerAuth: [] }] },
      put: { tags: ['Documents'], summary: 'Correct metadata / extracted fields', security: [{ bearerAuth: [] }] },
      delete: { tags: ['Documents'], summary: 'Delete a document', security: [{ bearerAuth: [] }] },
    },
    '/api/documents/{id}/ocr': { post: { tags: ['Documents'], summary: 'Re-run field extraction from client-supplied OCR text', security: [{ bearerAuth: [] }] } },
    '/api/documents/{id}/download': { get: { tags: ['Documents'], summary: 'Download stored file bytes', security: [{ bearerAuth: [] }] } },
    '/api/documents/readiness': { get: { tags: ['Documents'], summary: 'Combined pre-flight score: core KYC document types (expiring-soon counts half) 60% + checklist completion 40%', security: [{ bearerAuth: [] }] } },
    '/api/eligibility/changes': { get: { tags: ['Eligibility'], summary: 'Rules added/removed/changed since the latest check (diff vs fresh evaluation)', security: [{ bearerAuth: [] }] } },
    '/api/remittance/compare': { post: { tags: ['Remittance'], summary: 'Compare remittance channels by total cost vs illustrative mid-market rates; mode=receive solves send amounts for an INR target (optional auth)' } },
    '/api/remittance/currencies': { get: { tags: ['Remittance'], summary: 'Supported currencies for remittance comparison' } },
    '/api/remittance/snapshot': { post: { tags: ['Remittance'], summary: 'Mint a signed shareable remittance quote snapshot (30 days)', security: [{ bearerAuth: [] }] } },
    '/api/remittance/snapshot/{token}': { get: { tags: ['Remittance'], summary: 'Publicly verify a remittance quote snapshot' } },
    '/api/advisor/clients': {
      get: { tags: ['Advisor'], summary: 'List my clients', security: [{ bearerAuth: [] }] },
      post: { tags: ['Advisor'], summary: 'Invite a client by email', security: [{ bearerAuth: [] }] },
    },
    '/api/advisor/invites': { get: { tags: ['Advisor'], summary: 'Links where I am the client', security: [{ bearerAuth: [] }] } },
    '/api/advisor/clients/{id}/workspace': { get: { tags: ['Advisor'], summary: 'Aggregated client workspace (active links only)', security: [{ bearerAuth: [] }] } },
    '/api/advisor/clients/{id}/report': { get: { tags: ['Advisor'], summary: 'Downloadable JSON client report', security: [{ bearerAuth: [] }] } },
    '/api/advisor/clients/{id}/accept': { post: { tags: ['Advisor'], summary: 'Client accepts an invite', security: [{ bearerAuth: [] }] } },
    '/api/advisor/clients/{id}/revoke': { post: { tags: ['Advisor'], summary: 'Either party revokes a link', security: [{ bearerAuth: [] }] } },
    '/api/advisor/clients/{id}/notes': {
      get: { tags: ['Advisor'], summary: 'List notes on an active link', security: [{ bearerAuth: [] }] },
      post: { tags: ['Advisor'], summary: 'Add a note (advisor)', security: [{ bearerAuth: [] }] },
    },
    '/api/admin/users/{id}/role': { put: { tags: ['Admin'], summary: 'Grant USER/ADVISOR/ADMIN role (revokes sessions)', security: [{ bearerAuth: [] }] } },
    '/api/auth/passkeys/register/options': { post: { tags: ['Authentication'], summary: 'WebAuthn registration options', security: [{ bearerAuth: [] }] } },
    '/api/auth/passkeys/register/verify': { post: { tags: ['Authentication'], summary: 'Verify + store a new passkey', security: [{ bearerAuth: [] }] } },
    '/api/auth/passkeys': {
      get: { tags: ['Authentication'], summary: 'List my passkeys', security: [{ bearerAuth: [] }] },
      delete: { tags: ['Authentication'], summary: 'Delete a passkey (path: /api/auth/passkeys/{id})', security: [{ bearerAuth: [] }] },
    },
    '/api/auth/passkeys/login/options': { post: { tags: ['Authentication'], summary: 'Authentication options (no account enumeration)' } },
    '/api/auth/passkeys/login/verify': { post: { tags: ['Authentication'], summary: 'Verify assertion and issue a session' } },
  },
};
