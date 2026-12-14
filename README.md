# Guneet Sura — Portfolio

Live site: **[https://guneetsura.github.io](https://guneetsura.github.io)**

Portfolio of [Guneet Sura](https://github.com/guneetsura), a frontend-focused software engineer building production web applications with React, Next.js, and TypeScript.

## Stack

- **Next.js 16** (App Router, static export for GitHub Pages)
- **React 19** + **TypeScript** (strict)
- **Tailwind CSS v4** (CSS-first config in `src/app/globals.css`; there is no `tailwind.config`)
- **Framer Motion** for scroll-linked effects only (hero drift, experience timeline, mode toggle)
- **lucide-react** icons; fonts self-hosted via `next/font` (Ubuntu + Bitcount Prop Single)
- **GitHub Pages** via GitHub Actions

## Project structure

```
src/
  app/          layout (fonts, viewport, metadata), page, globals.css (tokens + all custom classes)
  components/   one component per section + shared pieces (SectionHeader, Starfield, CommandPalette,
                Turnstile — lazy Cloudflare widget for the contact form)
  lib/          data.ts (content) · data-provider.ts (static ⇄ Firestore switch) · firebase.ts (lazy)
                events.ts (window events) · scroll-lock.ts (shared overlay scroll lock) · types.ts
google-apps-script/   Contact form backend: Turnstile check → Google Sheet → email (docs/contact-form-setup.md)
.agents/skills/       Design system, UI/UX checklist and engineering workflow for contributors/agents
```

## Performance & resilience rules

- **Content never depends on JavaScript to be visible.** Entrance motion is pure CSS:
  `.reveal-load` (hero, plays on first paint) and `.reveal` (sections, scroll-driven via
  `animation-timeline: view()` where supported, otherwise simply shown). Don't use Framer Motion
  `initial={{ opacity: 0 }}` / `whileInView` for content — it ships `opacity:0` in the static HTML.
- **Firebase is lazy.** `data-provider.ts` dynamically imports the SDK only when
  `NEXT_PUBLIC_USE_FIREBASE=true`, so the default build never downloads Firestore.
- **Starfield** (single fixed canvas) re-seeds only when the viewport width changes, ignores
  mobile address-bar height changes, caps DPR (1.5 on phones) and draws fewer stars on
  small/low-power devices.
- **No backdrop blur on phones** (it re-blurs the animated canvas every frame); blur is enabled
  only at `min-width: 768px` with a hover-capable pointer.
- **LCP:** the hero name and tagline use `.reveal-load--lcp` (slide only, never `opacity:0`),
  so the largest paint isn't delayed by the entrance animation.
- **SEO/sharing:** `app/opengraph-image.png` (+ `.alt.txt`) feeds `og:image`/`twitter:image`
  (`summary_large_image`), `app/apple-icon.png` the iOS icon, `app/manifest.ts` the web manifest,
  plus `robots.ts`, `sitemap.ts` and Person/WebSite JSON-LD in `page.tsx`. Static `.png` files are
  used (not generated `opengraph-image.tsx`) because GitHub Pages serves extensionless files as
  `application/octet-stream`.
- Mobile: form fields are 16px (no iOS focus zoom), tap targets ≥ 44px, safe-area insets are
  handled (`viewport-fit=cover`).

## Getting Started

```bash
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view it locally.

Build and lint:

```bash
npm run lint
npm run build
```

## Deploy

`main` auto-deploys to GitHub Pages via `.github/workflows/deploy.yml`. The workflow builds a static export to `out/`, uploads it, and verifies the live site responds after deploy.

## Contact form

Submissions are handled by a private **Google Apps Script** Web App (`google-apps-script/Code.gs`).
Each request must pass server-side spam checks — honeypot, minimum fill time, field/content rules,
**Cloudflare Turnstile**, duplicate and rate limits — before it is **saved to a private Google Sheet**
(`Resume requests` tab) and **emailed** to Guneet's private inbox (reply-to = visitor). The form mirrors
the field rules (`src/lib/contact-validation.ts`) for instant feedback.
No email address is ever exposed on the site. Setup, keys and verification steps:
[docs/contact-form-setup.md](docs/contact-form-setup.md).

## Environment variables

See [`.env.example`](.env.example). Only public, build-time values are used by the site:

| Variable | Used for | Set in CI from |
|---|---|---|
| `NEXT_PUBLIC_CONTACT_FORM_ENDPOINT` | Apps Script `/exec` URL | repo variable/secret `CONTACT_FORM_ENDPOINT` |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (or `TURNSTILE_SITE_KEY` locally) | Turnstile widget | repo variable `TURNSTILE_SITE_KEY` |
| `NEXT_PUBLIC_USE_FIREBASE` + `NEXT_PUBLIC_FIREBASE_*` | optional Firestore content | not set (static data) |

`TURNSTILE_SECRET_KEY` is **not** read by the build; it is used by Apps Script (Script Properties).
