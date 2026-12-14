# Contact form setup

The contact form has no third-party form service. It posts to a private **Google Apps Script Web App**
(`google-apps-script/Code.gs`), which is protected by **Cloudflare Turnstile** and server-side validation.
Every accepted request is:

1. **Checked** — honeypot, fill time, field/content rules, Turnstile, duplicate and rate limits (see
   [Spam protection](#spam-protection)). Anything rejected is never stored or emailed.
2. **Saved** to a private Google Sheet, tab **`Resume requests`**
   (columns: Timestamp · Name · Reply email · Request type · Message · Status).
3. **Emailed** to `NOTIFICATION_EMAIL` with the visitor's address as *reply-to*. If the Sheet write ever
   fails, an urgent `[STORAGE FAILED]` email still delivers the full request.

Guneet's email address never appears in the website, its source, or the endpoint URL.

```
Browser (Turnstile widget) ──POST form + cf-turnstile-response──▶ Apps Script /exec
                                                                   ├─▶ Cloudflare Siteverify
                                                                   ├─▶ Google Sheet "Resume requests"
                                                                   └─▶ Gmail notification
Browser ◀──────────── {"ok": true} | {"ok": false, "error": "<code>"} ───────────────────┘
```

## Spam protection

Checks run in this order in `doPost` (cheapest first; nothing is counted or stored until all pass):

| # | Check | Stops | Response |
|---|---|---|---|
| 1 | **Honeypot** — hidden `website` field must be empty | bots that fill every field | `{"ok":true}` (silently dropped, so bots don't adapt) |
| 2 | **Fill time** — form open ≥ 3 s (`elapsedMs`) | scripted instant posts | `invalid_submission` |
| 3 | **Field & content rules** (below) | junk, link spam, throwaway inboxes | `invalid_field` + `field` + `message` |
| 4 | **Cloudflare Turnstile** — Siteverify `success`, action `contact`, hostname allowlist; each token accepted once (hashed, 5 min) | bots, replayed/forged tokens | `verification_failed` (`not_configured` if the secret is missing) |
| 5 | **Duplicate** — same email + message within 6 h | double sends, copy-paste floods | `duplicate` |
| 6 | **Per-email limit** — max 3 accepted requests per email per 6 h | one person spamming | `rate_limited` |
| 7 | **Global limit** — max 30 accepted requests per hour | floods (protects the inbox/Gmail quota) | `rate_limited` |

**Field & content rules** (server: `validateSubmission` in `Code.gs`; client mirror for instant feedback:
`src/lib/contact-validation.ts` — keep both in sync):

- Name 2–80 characters, must contain letters, no links or `< > { } [ ]`.
- Email ≤ 254 characters, valid format, not a known disposable domain (mailinator, yopmail, 10minutemail, …).
- Request type must be one of: Resume request · Hiring conversation · Project discussion.
- Message 20–2000 characters, at most 2 links, no HTML/BBCode link markup, no 10+ repeated characters,
  at least 10 letters, not written entirely in capitals.

Limits use Apps Script `CacheService` (best effort, 6 h maximum TTL) with SHA-256-hashed keys, so no
personal data sits in the cache. Apps Script cannot see visitor IP addresses, so limits are per email and
global. The form also pauses for 60 s after a successful send (browser-side courtesy only). To tune a
limit, edit `LIMITS` in `Code.gs` (and `src/lib/contact-validation.ts` for field rules), then deploy a new
Apps Script version.

## Where each setting lives

| Setting | Where | Public? |
|---|---|---|
| `CONTACT_FORM_ENDPOINT` — Web App URL ending in `/exec` | GitHub → Settings → Secrets and variables → Actions → **Variables** (or Secrets) | Yes (it ships in the site's JS) |
| `TURNSTILE_SITE_KEY` — Turnstile site key | GitHub → Actions **Variables** → built in as `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Yes |
| `TURNSTILE_SECRET_KEY` — Turnstile secret | **Apps Script → Project Settings → Script Properties** (this is the copy that is used). A backup copy is in GitHub Actions **Secrets**; the build never reads it. | **No** |
| `NOTIFICATION_EMAIL` | Apps Script Script Properties | **No** |
| `SPREADSHEET_ID` (optional) | Apps Script Script Properties | No |
| `TURNSTILE_HOSTNAMES` (optional, default `guneetsura.github.io`) | Apps Script Script Properties | — |

The site is a static export, so GitHub only supplies **public** build-time values. Secrets that must stay
private are used only by Apps Script.

## Apps Script (one-time setup, and after every `Code.gs` change)

1. Open the Google Sheet that should hold requests → **Extensions → Apps Script** (binds the script to
   that Sheet). A standalone script also works: set `SPREADSHEET_ID`, or let the script auto-create a
   Sheet named "Portfolio Contact Requests" on first use and remember its ID.
2. Replace the script contents with `google-apps-script/Code.gs`.
3. **Project Settings → Script Properties**, add:
   - `TURNSTILE_SECRET_KEY` — the Turnstile secret (Cloudflare dashboard → Turnstile → widget → Settings,
     or the value in your local `.env.local`).
   - `NOTIFICATION_EMAIL` — your private inbox (falls back to the deploying account if missing).
4. Deploy: **Deploy → New deployment → Web app**, *Execute as*: **Me**, *Who has access*: **Anyone**.
   First deploy only: authorize the Sheets, Gmail (`MailApp`) and external-request (`UrlFetchApp`) scopes.
5. Copy the `/exec` URL into the GitHub variable `CONTACT_FORM_ENDPOINT` (first time only).

> **After editing `Code.gs`** you must publish a new version — **Deploy → Manage deployments → Edit (pencil)
> → Version: New version → Deploy**. Keeping the same deployment keeps the same `/exec` URL. Saving the
> file alone does **not** change what the live endpoint runs. Re-authorize if Google asks (the Turnstile
> check adds the external-request scope).

## Cloudflare Turnstile

- Widget: managed mode, action `contact`, domains must include `guneetsura.github.io`
  (add `localhost` only if you want the widget to render during local development).
- Frontend: `src/components/Turnstile.tsx` lazy-loads
  `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit` when the form nears the
  viewport, renders a dark `flexible` widget (`compact` when the form is narrower than 300px) and resets
  it after every submit — tokens are single-use.
- Backend: `verifyTurnstile()` in `Code.gs` fails closed — if `TURNSTILE_SECRET_KEY` is missing, all
  submissions return `not_configured` instead of being accepted unprotected.
- Local development: submissions from `localhost` are rejected by the hostname check (by design). Test
  the full flow on the live site.

## GitHub

`.github/workflows/deploy.yml` builds on every push to `main` with:

```yaml
NEXT_PUBLIC_CONTACT_FORM_ENDPOINT: ${{ secrets.CONTACT_FORM_ENDPOINT || vars.CONTACT_FORM_ENDPOINT }}
NEXT_PUBLIC_TURNSTILE_SITE_KEY: ${{ vars.TURNSTILE_SITE_KEY }}
```

Changing a variable takes effect on the next deploy (push to `main`, or **Actions → Deploy to GitHub
Pages → Run workflow**).

## Verify

- Open the `/exec` URL in a browser. Expected:
  `{"ok":true,"service":"portfolio-contact","sheetReady":true,"notificationEmailSet":true,"turnstileConfigured":true}`
  - `sheetReady: false` → script not bound to a Sheet and `SPREADSHEET_ID` invalid.
  - `turnstileConfigured: false` → add `TURNSTILE_SECRET_KEY`, then deploy a **new version**.
  - Missing `turnstileConfigured` key → the live deployment still runs the old code: deploy a new version.
- Submit the form on https://guneetsura.github.io → a row appears in **Resume requests** and the
  notification email arrives. Reply using the *Reply email* value.
- Spam check: a request with valid fields but no Turnstile token returns
  `{"ok":false,"error":"verification_failed"}` and adds no row:
  `curl -L -d "name=Test User&email=test@example.com&requestType=Resume request&message=Checking that spam protection rejects this&elapsedMs=5000" <exec URL>`

## Privacy

- The notification address and Turnstile secret live only in Apps Script Script Properties (plus the
  encrypted GitHub Actions secret backup). Never commit them; `.env*` files are git-ignored
  (see `.env.example` for variable names).
- Visitor emails are stored only in the private Sheet and sent only to the private inbox.
- The public site contains just the `/exec` URL and the Turnstile site key, both designed to be public.
