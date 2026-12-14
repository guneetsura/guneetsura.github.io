---
name: frontend-engineering
description: Engineering workflow for Guneet's Next.js 16 static-export portfolio — architecture rules, data-provider pattern, verification and shipping. Use for any code change, refactor, content update or deploy in this repo.
---

# Frontend engineering workflow

## Before coding
1. Read `AGENTS.md` and, for Next.js APIs, the docs in `node_modules/next/dist/docs/` — Next 16 differs from older versions.
2. Check `package.json` for actual versions (React 19, Tailwind v4, Framer Motion, lucide-react).
3. Identify the one component/section the task touches; stay in scope.

## Architecture rules
- App Router with `output: "export"` (GitHub Pages): no server actions, route handlers with dynamic data, `next/image` optimisation, cookies/headers, or ISR.
- Content comes from `src/lib/data.ts` through `src/lib/data-provider.ts` getters (Firestore fallback). New content types: add a type in `types.ts`, static data in `data.ts`, and a `getX()` with the same fallback pattern.
- Resume updates: edit `data.ts` only, keep wording faithful to the resume, never mark a past job as current. Profile status lives in `profile.status` / `statusDetail`.
- Contact form posts to the Google Apps Script endpoint (`NEXT_PUBLIC_CONTACT_FORM_ENDPOINT`) with a Cloudflare Turnstile token (`cf-turnstile-response`, action `contact`); Apps Script runs the spam checks (honeypot, fill time, field rules, Turnstile, duplicate/rate limits), saves to the Google Sheet and emails. Field rules exist twice — `src/lib/contact-validation.ts` (UX) and `validateSubmission` in `Code.gs` (the real gate) — keep them in sync. Never replace it with a fake handler, never call Siteverify from the browser, and reset the widget after each submit (tokens are single-use). Setup: `docs/contact-form-setup.md`.
- Cross-component communication: window custom events named in `src/lib/events.ts` — no global state library.
- Components: typed function components, `'use client'` only where needed, one section per file, shared UI in small components (`SectionHeader`).
- Styling: Tailwind utilities for layout; reusable visual patterns as named classes in `globals.css` using existing tokens.

## Privacy gate
Never add Guneet's email or phone number to source, data, metadata or JSON-LD. After building, run:
```bash
grep -rniE "@gmail|mailto:|tel:|\+91|[0-9]{5}[- ]?[0-9]{5}" out/ --include=*.html --include=*.txt --include=*.js | head
```
It must print nothing relevant.

## Verify
```bash
npm run lint
npm run build          # needs network access to Google Fonts (next/font)
npx serve out          # then screenshot desktop + mobile, tab through, check console
```
Both lint and build must pass with zero TypeScript errors.

## Ship
- Branch from `main`, keep commits scoped, open a PR describing what was verified (lint, build, screenshots, privacy grep). `main` auto-deploys to GitHub Pages.
- Don't commit `.next/`, `out/`, `node_modules/`, or `.env*` (only `.env.example`, which holds variable names, never values).
