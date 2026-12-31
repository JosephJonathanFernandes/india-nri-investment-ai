# india-nri-investment-ai

<div align="center">

![React](https://img.shields.io/badge/React-18.2-61DAFB?style=for-the-badge&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.3-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-20-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-4.18-000000?style=for-the-badge&logo=express&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-336791?style=for-the-badge&logo=postgresql&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?style=for-the-badge&logo=prisma&logoColor=white)
![OpenAI](https://img.shields.io/badge/OpenAI-GPT-4o-mini-74AA9C?style=for-the-badge&logo=openai&logoColor=white)

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)
[![Vitest](https://img.shields.io/badge/Testing-Vitest-2E9247?style=flat-square)](https://vitest.dev/)

</div>

---

## 🇮🇳 NRI Investment Simplifier

**AI-Powered FinTech Platform for Non-Resident Indians**

Helps NRIs understand which investments in India may be available to them based on their **country of residence**, **residency status (NRI/OCI)**, **investment goals**, and **repatriation requirements**. Complex Indian investment regulations (RBI, SEBI, FEMA, Income Tax) are simplified into clear, easy-to-understand guidance.

> ⚠️ **Educational guidance only** — not a substitute for professional legal, tax, or investment advice. Rules marked "ILLUSTRATIVE" are demonstration data and not current law.

---

## 📑 Table of Contents

- [Features](#-features)
- [Tech Stack](#-tech-stack)
- [Architecture](#-architecture)
- [Screenshots](#-screenshots)
- [Regulatory Safety](#-regulatory-safety)
- [Project Structure](#-project-structure)
- [Setup](#-setup)
- [Environment Variables](#-environment-variables)
- [Database](#-database)
- [Testing](#-testing)
- [API Reference](#-api-reference)
- [Admin Panel](#-admin-panel)
- [Deployment](#-deployment)
- [Contributing](#-contributing)
- [Security](#-security)
- [License](#-license)
- [Disclaimer](#-disclaimer)

---

## ✨ Features

| Feature | Description |
|---------|-------------|
| **Landing Page** | Hero section, feature cards, dashboard preview, how-it-works, FAQ, footer |
| **Multi-step Onboarding** | Country of residence, residency status (NRI/OCI), objectives, risk preference, amount range, repatriation preference, existing banking |
| **Personalized Dashboard** | Welcome message, profile summary, eligibility overview with Recharts donut & risk/liquidity charts, recent checks, saved investments, regulatory updates, quick actions |
| **Eligibility Checker** | Deterministic rules engine across 9 investment categories × 7 countries × NRI/OCI/Other statuses (57 versioned rules) |
| **Regulatory Time Machine** | Re-run any check/simulator scenario as of a past or future date: rule effective windows and drafts that take effect by then join the verdict (marked illustrative), with historical/projected mode badges |
| **Eligibility Passport** | Mint a signed, shareable verdict link (30-day JWT snapshot of outcome + rule versions) that anyone can verify publicly at `/passport/:token` — no account needed |
| **Remittance Cost Comparer** | Compare sending money to India across 4 channels by total cost (fees + FX markup vs illustrative mid-market rates), effective rate and amount received; reverse mode ("recipient receives INR X") solves each channel's required send amount with savings vs the priciest channel; signed users can mint a shareable quote link (30-day JWT snapshot, publicly verifiable at `/remittance/quote/:token`); versioned reference rates, clearly marked illustrative |
| **Rules-Changed Digest** | On the history page, diffs your latest check against a fresh evaluation — rules newly applicable, removed, or with changed outcomes/versions since that check |
| **Document Readiness Score** | Combined pre-flight score in the vault: document presence (PAN/passport/address proof/bank statement, expiring-soon counts half) weighted 60% + checklist completion (required items tracked separately) weighted 40% — shows both components and the top incomplete required items with a checklist deep link |
| **AI Regulatory Assistant** | RAG-enabled chat (OpenAI GPT-4o-mini with mock fallback), cites RBI/SEBI/Income Tax sources, separates eligibility from tax advice |
| **Document Checklist** | Conditional checklist generator (PAN, KYC, NRE/NRO, FATCA/CRS, etc.) with save progress |
| **Investment Comparison** | Side-by-side comparison table + Recharts risk & liquidity bar chart |
| **Tax & Repatriation Explainer** | Versioned illustrative estimates, clearly marked as non-definitive |
| **Settings & Profile** | Profile management, light/dark mode, logout |
| **Regulatory Watchlist & Alerts** | Follow rule changes by country + residency status; in-app notification bell with unread badge, optional email alerts via webhook |
| **What-if Scenario Simulator** | Compare up to 4 profiles (country / residency / repatriation) side by side against the same deterministic engine; highlights divergent outcomes |
| **Rule Explorer** | Public, filterable browser of published rules with sources, verification dates and versions; users can flag outdated rules into the admin review queue |
| **Verdict Explainability** | "Why this verdict?" panel showing the matched rule chain, conflicts between rules, and which inputs would sharpen the result |
| **Compliance Calendar** | Next 12 months of Indian tax/reporting deadlines personalized to your profile, event-driven obligations (15CA/15CB, TRC), .ics export and Google Calendar links |
| **Capital Gains & Repatriation Report** | Multi-lot STCG/LTCG classification with versioned illustrative rates, TDS netting, DTAA documents, repatriation checklist and PDF export |
| **Portfolio Tracker** | Broker CSV import with per-row error reporting, holdings CRUD, inline price updates, allocation by asset/account type, money-weighted return (XIRR) |
| **Goal Planner** | Target corpus + date → required monthly contribution, projected corpus and progress; horizon-based category suggestions with a live eligibility preview for your profile |
| **Family Profiles** | Separate eligibility profile per family member (spouse/parents/children) with one-click deep links into the scenario simulator |
| **Document Vault** | Upload PAN/passport/visa/bank documents (≤5 MB) with in-browser OCR (tesseract.js), server-side field extraction, expiry reminders, checklist mapping and download |
| **Advisor Workspace** | CAs/advisors (role `ADVISOR`) invite clients by email; after client acceptance they see an aggregated, read-only workspace (goals, holdings/XIRR, documents, readiness score, deadlines, recent checks) with notes and JSON report export. Demo advisor: `advisor@nrisimplifier.local` / `AdvisorChangeMe123!` |
| **PWA (offline)** | Installable app with service worker: static assets cache-first, API GETs network-first with offline fallback, offline banner; auth/write requests are never cached |
| **Hindi (हिन्दी) UI** | EN/हिं toggle persisted per device with browser-language detection; applied across navigation, landing, onboarding, dashboard, eligibility, simulator, assistant, checklist, comparison, tax, calendar, capital gains, portfolio, goals, family, vault, alerts, rule explorer, advisor, settings and auth — including server-generated content (eligibility summaries, all 59 rule explanations, category guidance, tax/capital-gains narratives, compliance calendar, goal suggestions) via `lang` on the API |
| **Email delivery** | SMTP (nodemailer) with webhook-relay fallback and log-only mode; used for watchlist rule-change alerts and welcome mail, never throws into request paths |
| **Admin Panel** | Rule management (add/edit/delete), source URLs, review status, unresolved cases, regulatory updates, user rule reports |
| **Security** | JWT access/refresh tokens (httpOnly cookies), bcrypt password hashing, ownership-based authorization, account lockout, CSRF tokens |
| **MFA & Sessions** | Optional TOTP authenticator login (RFC 6238, recovery codes), server-side sessions with revoke-all / per-device revocation, logout revokes the session |
| **Passkeys (WebAuthn)** | Passwordless fingerprint/face sign-in (@simplewebauthn/server): registration and authentication ceremonies, counter-regression (clone) detection, credential management in Settings; requires HTTPS or localhost |

---

## 🛠 Tech Stack

**Frontend**
- React 18 + TypeScript
- Vite
- Tailwind CSS
- shadcn/ui-style components
- Lucide React (icons)
- React Router DOM
- Recharts (charts)
- jsPDF (PDF export)

**Backend**
- Node.js + Express
- TypeScript
- Prisma ORM (PostgreSQL)
- JWT authentication
- bcryptjs (password hashing)
- Express Validator / Zod (validation)
- Helmet, CORS (security)

**AI & Data**
- OpenAI API (GPT-4o-mini) with deterministic mock fallback
- Versioned, source-cited eligibility rules (RBI, SEBI, Income Tax, etc.)

---

## 🏗 Architecture

```
nri-investment-simplifier/
├── server/                    # Backend (Express + TypeScript + Prisma)
│   ├── prisma/schema.prisma   # Database schema (14 models, versioned rules)
│   ├── src/
│   │   ├── index.ts           # Express app entry
│   │   ├── db.ts              # Prisma + in-memory store (no DB required)
│   │   ├── config.ts          # Configuration
│   │   ├── auth.ts            # JWT helpers
│   │   ├── services/
│   │   │   ├── eligibilityEngine.ts   # Deterministic rules engine
│   │   │   ├── aiAssistant.ts         # OpenAI + mock assistant (RAG)
│   │   │   └── taxEstimator.ts        # Versioned tax estimator
│   │   ├── middleware/        # auth, validation, rate limiting
│   │   ├── routes/            # 14 REST API routes
│   │   ├── seed.ts            # Demo seed data (57 rules, 10 sources)
│   │   └── tests/             # Vitest (8 tests, all passing)
│   └── package.json
├── web/                       # Frontend (React + Vite + TypeScript)
│   ├── src/
│   │   ├── pages/             # 17 route pages
│   │   ├── components/        # UI components, charts, layout
│   │   ├── context/           # Auth context
│   │   ├── lib/               # API & auth helpers
│   │   ├── App.tsx            # Router
│   │   └── index.css          # Tailwind styles
│   ├── tailwind.config.js
│   ├── vite.config.ts
│   └── package.json
├── .github/                   # CI/CD (optional)
├── .gitignore
├── LICENSE
└── README.md
```

---

## 🖼 Screenshots

> Add screenshots here under `docs/screenshots/` and reference them:

| Landing Page | Dashboard | Eligibility Checker |
|-------------|-----------|---------------------|
| `![Landing](./docs/screenshots/landing.png)` | `![Dashboard](./docs/screenshots/dashboard.png)` | `![Eligibility](./docs/screenshots/eligibility.png)` |

| AI Assistant | Comparison | Admin Panel |
|-------------|-----------|-------------|
| `![Assistant](./docs/screenshots/assistant.png)` | `![Comparison](./docs/screenshots/comparison.png)` | `![Admin](./docs/screenshots/admin.png)` |

---

## ⚖ Regulatory Safety

- **Versioned rules** — every rule carries `reviewStatus` (`VERIFIED`, `PENDING`, `OUTDATED`, `ILLUSTRATIVE`), source URLs, effective dates, and last-verified timestamps.
- **Demo rules marked ILLUSTRATIVE** — clearly labeled in the UI as "not current law." Administrators must replace with verified RBI/SEBI rules before production.
- **Conflict policy** — conflicting rules produce an `UNRESOLVED` result flagged for manual review, never arbitrarily selecting one.
- **AI guardrails** — the assistant never fabricates laws, URLs, or citations; states when verification is required; recommends consulting qualified professionals.
- **Tax estimates** — versioned illustrative references only, never a definitive liability.
- **Data access** — users can only access their own profiles, checks, checklists, and saved investments. Admin functions are restricted to authorized administrators.

---

## 📁 Project Structure (Key Models)

| Model | Purpose |
|-------|---------|
| `User` | Authentication & profile ownership |
| `UserProfile` | Onboarding data (country, residency, objectives, risk, banking) |
| `InvestmentCategory` | 9 Indian investment categories with metadata |
| `EligibilityRule` | Versioned regulatory rules with conditions & outcomes |
| `RegulatorySource` | Official source URLs (RBI, SEBI, ITD, etc.) |
| `EligibilityCheck` / `EligibilityResult` | Deterministic check results with rule references |
| `WatchlistSubscription` | Per-user country + residency follow list for regulatory alerts |
| `Notification` | In-app alerts (rule changes) with read state |
| `RuleReport` | User-flagged rules awaiting admin review |
| `Holding` | Portfolio holdings (units, cost, price, account type, purchase date) |
| `Session` | Server-side login sessions bound to tokens (revocable, tracks device/IP/last-seen) |
| `Goal` | Savings goals with target, contributions and assumed return (projection computed on read) |
| `FamilyProfile` | Managed eligibility profile for a family member (no credentials) |
| `Document` | Vault documents with file bytes, content hash, OCR text/fields and expiry |
| `AdvisorClient` / `AdvisorNote` | Advisor↔client links (PENDING → ACTIVE/REVOKED) and shared workspace notes |
| `WebAuthnCredential` | Passkeys: credential id, COSE public key, signature counter, transports |
| `Checklist` / `ChecklistItem` | Conditional document checklists |
| `SavedInvestment` | User-saved investment options |
| `RegulatoryUpdate` | Admin-published regulatory announcements |
| `ChatConversation` / `ChatMessage` | AI assistant chat history |
| `AuditLog` / `RuleVersionHistory` | Admin change tracking |

---

## 🚀 Setup

### Prerequisites
- Node.js v18+
- npm
- PostgreSQL (optional — in-memory store used if no database)

### 1. Clone the repository

```bash
git clone https://github.com/JosephJonathanFernandes/india-nri-investment-ai.git
cd india-nri-investment-ai
```

### 2. Backend setup

```bash
cd server
npm install

# Copy environment variables
cp ../.env.example .env
# Edit .env with your DATABASE_URL, JWT secrets, and OPENAI_API_KEY (optional)

# Generate Prisma client
npx prisma generate

# Run migrations (if using PostgreSQL)
npx prisma migrate deploy

# Seed demonstration data
npm run prisma:seed

# Start development server
npm run dev          # http://localhost:4000
```

### 3. Frontend setup

```bash
cd ../web
npm install
npm run dev          # http://localhost:5173
```

The frontend proxies `/api` requests to `http://localhost:4000`.

---

## ⚙ Environment Variables

Create `server/.env` from `.env.example`:

```env
PORT=4000
NODE_ENV=development
FRONTEND_URL=http://localhost:5173

# Database (PostgreSQL)
DATABASE_URL="postgresql://user:pass@localhost:5432/nri_investment_simplifier"

# JWT
JWT_ACCESS_SECRET=your-strong-access-secret
JWT_REFRESH_SECRET=your-strong-refresh-secret
JWT_ACCESS_EXPIRY=15m
JWT_REFRESH_EXPIRY=7d

# Cookies
COOKIE_SECURE=false
COOKIE_SAME_SITE=Lax

# OpenAI (optional — mock assistant used if omitted)
OPENAI_API_KEY=sk-...

# Rate limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=100

# Admin seed
ADMIN_EMAIL=admin@nrisimplifier.local
ADMIN_PASSWORD=AdminChangeMe123!
```

> ⚠️ Never commit real secrets. `.env.example` contains placeholder values only.

---

## 🗄 Database

The Prisma schema defines 20+ models with timestamps, indexes, relations, and rule versioning.

```bash
cd server
npx prisma generate
npx prisma migrate deploy
npx prisma db seed   # or: npx tsx src/seed.ts
```

**Demo admin credentials** (from `.env`):
- Email: `admin@nrisimplifier.local`
- Password: `AdminChangeMe123!`

---

## 🧪 Testing

```bash
cd server
npm test          # Vitest (184 backend tests: rules engine, services + API integration, all passing)
```

Tests cover:
- Country-specific restrictions
- Conflicting and missing regulatory data (incl. conflict detection and missing-input reporting)
- Repatriation conditions
- Illustrative vs verified rule flags
- API integration: auth, profile, eligibility, checklists, tax, admin, watchlist alerts, simulator, rule explorer and reports

---

## 📡 API Reference

| Endpoint | Method | Description | Auth |
|----------|--------|-------------|------|
| `/api/auth/register` | POST | Register user | Public |
| `/api/auth/login` | POST | Login (sets httpOnly cookies) | Public |
| `/api/auth/me` | GET | Current user + profile | Required |
| `/api/auth/mfa/verify` | POST | Exchange password challenge + TOTP/recovery code for a session | MFA token |
| `/api/auth/mfa/status` | GET | MFA enrollment status | Required |
| `/api/auth/mfa/setup` | POST | Start authenticator enrollment (secret + recovery codes) | Required |
| `/api/auth/mfa/enable` | POST | Confirm enrollment with a TOTP code | Required |
| `/api/auth/mfa/disable` | POST | Disable MFA (password + factor required) | Required |
| `/api/auth/sessions` | GET | Active sessions (marks current device) | Required |
| `/api/auth/sessions/:id` | DELETE | Revoke one session | Required (owner) |
| `/api/auth/sessions/revoke-all` | POST | Revoke all other sessions | Required |
| `/api/auth/passkeys/register/options` | POST | WebAuthn registration options | Required |
| `/api/auth/passkeys/register/verify` | POST | Verify + store a new passkey | Required |
| `/api/auth/passkeys` | GET/DELETE | List / delete my passkeys | Required |
| `/api/auth/passkeys/login/options` | POST | Authentication options (no account enumeration) | Public |
| `/api/auth/passkeys/login/verify` | POST | Verify assertion + issue session | Public |
| `/api/profile` | GET/PUT | User profile | Required (owner) |
| `/api/eligibility/check` | POST | Run eligibility check | Optional |
| `/api/eligibility/simulate` | POST | Compare up to 5 hypothetical profiles | Optional |
| `/api/eligibility/check` (`asOf`) | POST | Time-machine evaluation as of a date (not persisted) | Optional |
| `/api/eligibility/passport` | POST | Mint a signed shareable verdict snapshot | Required |
| `/api/eligibility/passport/:token` | GET | Publicly verify a passport snapshot | Public |
| `/api/eligibility/history` | GET | User's check history | Required |
| `/api/eligibility/changes` | GET | Rules added/removed/changed since your latest check | Required |
| `/api/remittance/compare` | POST | Compare remittance channels (`mode: send|receive`; receive solves send amounts for an INR target) (illustrative) | Optional |
| `/api/remittance/snapshot` | POST | Mint a signed shareable remittance quote snapshot | Required |
| `/api/remittance/snapshot/:token` | GET | Publicly verify a remittance quote snapshot | Public |
| `/api/remittance/currencies` | GET | Supported currencies | Public |
| `/api/documents/readiness` | GET | Combined pre-flight score (documents 60% + checklist 40%) incl. top incomplete required items | Required |
| `/api/investments/categories` | GET | List 9 investment categories | Optional |
| `/api/rules` | GET/POST/DELETE | Eligibility rules | Required / Admin |
| `/api/rules/explorer` | GET | Public published-rule browser (filters + pagination) | Public |
| `/api/rules/:id/report` | POST | Flag a rule as outdated/incorrect | Required |
| `/api/watchlist` | GET/POST/DELETE | Regulatory alert subscriptions | Required |
| `/api/notifications` | GET | In-app notifications + unread count | Required |
| `/api/notifications/:id/read` | POST | Mark one notification read | Required |
| `/api/notifications/read-all` | POST | Mark all notifications read | Required |
| `/api/sources` | GET | Regulatory sources | Required |
| `/api/assistant/chat` | POST | AI assistant chat | Optional |
| `/api/checklists` | GET/POST | User checklists | Required |
| `/api/checklists/:id/items` | POST/PUT/DELETE | Checklist items | Required |
| `/api/tax/estimate` | POST | Illustrative tax estimate | Optional |
| `/api/capital-gains/report` | POST | Multi-lot capital gains + repatriation report | Optional |
| `/api/compliance/calendar` | GET | Personalized compliance deadlines | Optional |
| `/api/portfolio` | GET | Holdings + computed summary (XIRR, allocation) | Required |
| `/api/portfolio/holdings` | POST | Add a holding | Required |
| `/api/portfolio/holdings/:id` | PUT/DELETE | Update price / delete holding | Required (owner) |
| `/api/portfolio/import` | POST | Import holdings from CSV text | Required |
| `/api/portfolio/template` | GET | CSV template download | Public |
| `/api/goals` | GET/POST | Goals with projection + eligibility preview | Required |
| `/api/goals/:id` | GET/PUT/DELETE | Goal detail / update / delete | Required (owner) |
| `/api/family` | GET/POST | Family eligibility profiles | Required |
| `/api/family/:id` | PUT/DELETE | Update / delete family profile | Required (owner) |
| `/api/documents` | GET/POST | Vault documents (base64 upload, OCR-field extraction) | Required |
| `/api/documents/:id` | GET/PUT/DELETE | Document detail / correction / delete | Required (owner) |
| `/api/documents/:id/ocr` | POST | Re-run extraction from client OCR text | Required (owner) |
| `/api/documents/:id/download` | GET | Download stored file bytes | Required (owner) |
| `/api/advisor/clients` | GET/POST | Advisor's clients / invite by email | Advisor |
| `/api/advisor/invites` | GET | Links where I am the client | Required |
| `/api/advisor/clients/:id/workspace` | GET | Aggregated client workspace (active links) | Advisor |
| `/api/advisor/clients/:id/report` | GET | Downloadable JSON client report | Advisor |
| `/api/advisor/clients/:id/accept` | POST | Client accepts an invite | Required (client) |
| `/api/advisor/clients/:id/revoke` | POST | Either party revokes a link | Required (party) |
| `/api/advisor/clients/:id/notes` | GET/POST | Shared advisor notes | Party / Advisor |
| `/api/admin/users/:id/role` | PUT | Grant USER/ADVISOR/ADMIN role (revokes sessions) | Admin |
| `/api/saved-investments` | GET/POST/DELETE | Saved investments | Required |
| `/api/admin/unresolved-checks` | GET | Unresolved cases | Admin |
| `/api/admin/rule-reports` | GET/PUT | Review user rule reports | Admin |
| `/api/admin/updates` | GET/POST | Regulatory updates | Admin |

---

## 👤 Admin Panel

Restricted to users with `role = "ADMIN"`.

- Add, edit, and delete eligibility rules
- Attach official source URLs and record effective dates
- Mark rules as `VERIFIED`, `PENDING`, `OUTDATED`, or `ILLUSTRATIVE`
- Review unresolved eligibility cases and rule conflicts
- Review user-submitted rule reports (resolve or dismiss)
- Publish regulatory updates (triggers watchlist alerts)

Demo admin: `admin@nrisimplifier.local` / `AdminChangeMe123!`

---

## 🚀 Deployment

### Backend (Render / Railway / Fly.io)
```bash
cd server
npm run build          # Compile TypeScript
npm start              # Run compiled build
```

### Frontend (Vercel / Netlify)
```bash
cd web
npm run build          # Production build to dist/
npm run preview        # Preview locally
```

Set `VITE_*` variables as needed and point the frontend `API_BASE` to your backend URL.

### Docker Compose (one-command full stack)
```bash
docker compose -f docker-compose.yml up --build
# Web (nginx, proxies /api to server): http://localhost:5173
# API: http://localhost:4000/api/health
# Demo admin (compose default): admin@nrisimplifier.local / DemoAdminChangeMe123!
# (override ADMIN_PASSWORD/JWT_* env vars for anything beyond local demo)
```
The server container runs `prisma migrate deploy`, seeds demo data, then starts the API. `docker-compose.override.yml` is the separate hot-reload dev setup.

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/your-feature`)
3. Commit your changes (`git commit -m "feat: add your feature"`)
4. Push to the branch (`git push origin feature/your-feature`)
5. Open a Pull Request

Please read [CONTRIBUTING.md](CONTRIBUTING.md) for details.

---

## 🔒 Security

- **Authentication:** JWT access/refresh tokens in httpOnly cookies, server-side revocable sessions, bcrypt password hashing, account lockout after repeated failures, CSRF protection, and per-IP rate limiting.
- **Second factors:** RFC 6238 TOTP MFA with recovery codes, plus WebAuthn passkeys with clone-detection counters.
- **Transport/API:** Helmet security headers (including a restrictive Content-Security-Policy), strict CORS to the configured frontend origin, Zod-validated inputs with consistent JSON errors.
- **Data protection:** GDPR-style export and account deletion, audit logging, masked document fields in advisor views, and no file bytes exposed to advisors.

> Reporting a vulnerability: please open a private security advisory on GitHub rather than a public issue.

---

## 📄 License

This project is licensed under the [MIT License](LICENSE).

---

## ⚠ Disclaimer

**NRI Investment Simplifier is for educational purposes only.**

- This platform does **not** provide investment, legal, or tax advice.
- Eligibility rules include demonstration ("ILLUSTRATIVE") data that is **not current law**.
- Verified rules carry official source URLs and verification dates — always confirm with an authorized financial institution (bank, SEBI-registered broker, or mutual fund distributor) before investing.
- Tax estimates are illustrative and versioned; they are **not** a definitive tax liability.
- Consult a qualified financial adviser, tax professional, or the relevant authority (RBI, SEBI, Income Tax Department of India, or your country of residence's tax authority) before making investment decisions.

---

<div align="center">

**Built with ❤️ for the NRI community**

[Joseph Jonathan Fernandes](https://github.com/JosephJonathanFernandes)

</div>
