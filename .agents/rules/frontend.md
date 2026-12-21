---
trigger: glob
globs:
  - web/src/**
description: Frontend conventions — i18n parity, routing/navigation wiring, and page patterns for the React/Vite app.
---

# Frontend rules

Settled rules for `web/` work — full feature procedure is in the `add-feature-end-to-end` skill.

- **i18n parity is test-enforced:** every user-facing string goes through `t('...')` (`useLanguage`) with keys added to BOTH `en` and `hi` in `web/src/lib/i18n.ts`; `web/src/lib/i18n.test.tsx` fails on EN/HI key mismatch. EN is the default/fallback.
- **New pages need three wirings:** component in `web/src/pages/` (default export), route in `web/src/App.tsx`, entry in `SECONDARY_LINKS` in `web/src/components/layout/Navbar.tsx` (Tools dropdown + mobile menu).
- **Patterns:** shadcn/ui components, lucide-react icons, Recharts where charts exist, `api` client from `web/src/lib/api.ts`, navy/white/emerald Tailwind palette, light/dark via existing classes. Show API failures in an error banner, never fail silently (best-effort panels may swallow).
- **Tests:** page tests live beside pages (`web/src/pages/<Page>.test.tsx`), mocking `@/lib/api` and `@/context/AuthContext`; `LanguageContext` defaults to EN without a provider, so direct renders work.
- **Never** compute eligibility verdicts in the frontend — display server results (`outcome`, labels, explainability) as returned. Never persist auth tokens client-side beyond the existing cookie flow.
