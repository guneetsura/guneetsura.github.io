/**
 * Portfolio contact form backend (Google Apps Script Web App).
 *
 * Flow for each POST from https://guneetsura.github.io — anything rejected in
 * steps 1–5 is never stored or emailed:
 *   1. Honeypot: the hidden `website` field must be empty (bots fill it).
 *   2. Fill time: the form must have been open ≥ 3 s (`elapsedMs`).
 *   3. Field + content rules (mirrors src/lib/contact-validation.ts).
 *   4. Cloudflare Turnstile token verified with Siteverify (and never accepted twice).
 *   5. Duplicate + rate limits (CacheService, 6 h window): same email+message
 *      once; ≤ 3 requests per email; ≤ 30 requests per hour overall.
 *   6. Append the request to the private Google Sheet ("Resume requests" tab).
 *   7. Email a notification to NOTIFICATION_EMAIL (reply-to = the visitor).
 *      If the Sheet write fails, an urgent email still delivers the request.
 *
 * Error codes returned as {"ok": false, "error": …}: invalid_submission,
 * invalid_field (+ field, message), verification_failed, not_configured,
 * duplicate, rate_limited.
 *
 * Script Properties (Project Settings → Script Properties):
 *   TURNSTILE_SECRET_KEY  required — Cloudflare Turnstile secret key.
 *   NOTIFICATION_EMAIL    recommended — where notifications go (defaults to the deployer).
 *   SPREADSHEET_ID        optional — target Sheet; auto-created if neither bound nor set.
 *   TURNSTILE_HOSTNAMES   optional — comma-separated allowed hostnames
 *                         (default: guneetsura.github.io).
 *
 * After editing this file: Deploy → Manage deployments → Edit → New version.
 */

const HEADERS = ['Timestamp', 'Name', 'Reply email', 'Request type', 'Message', 'Status'];
const SPREADSHEET_ID_PROPERTY = 'SPREADSHEET_ID';

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
/** Must match TURNSTILE_ACTION in src/components/Turnstile.tsx. */
const TURNSTILE_ACTION = 'contact';
const DEFAULT_TURNSTILE_HOSTNAMES = 'guneetsura.github.io';

/** Keep in sync with src/lib/contact-validation.ts (the client mirror). */
const REQUEST_TYPES = ['Resume request', 'Hiring conversation', 'Project discussion'];
const LIMITS = {
  nameMin: 2, nameMax: 80, emailMax: 254, messageMin: 20, messageMax: 2000, maxLinks: 2,
  minFillMs: 3000,
  windowSeconds: 6 * 60 * 60,  // CacheService maximum TTL
  perEmail: 3,                 // accepted requests per email per window
  perHour: 30,                 // accepted requests per hour, all senders (protects the inbox)
};
const DISPOSABLE_EMAIL_DOMAINS = [
  'mailinator.com', 'guerrillamail.com', 'guerrillamail.net', 'sharklasers.com', '10minutemail.com',
  'tempmail.com', 'temp-mail.org', 'yopmail.com', 'trashmail.com', 'getnada.com', 'dispostable.com',
  'maildrop.cc', 'throwawaymail.com', 'fakeinbox.com', 'mintemail.com', 'mohmal.com', 'emailondeck.com',
];
const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
const URL_RE = /(https?:\/\/|www\.)\S+/gi;
const HAS_URL_RE = /(https?:\/\/|www\.)\S+/i;
const MARKUP_RE = /<\s*\/?\s*[a-z][^>]*>|\[\s*\/?\s*(url|link|img)\b/i;

function doGet() {
  const diagnostics = {
    ok: true,
    service: 'portfolio-contact',
    sheetReady: getSubmissionSheet() !== null,
    notificationEmailSet: Boolean(PropertiesService.getScriptProperties().getProperty('NOTIFICATION_EMAIL')),
    turnstileConfigured: Boolean(PropertiesService.getScriptProperties().getProperty('TURNSTILE_SECRET_KEY')),
  };
  return jsonResponse(diagnostics);
}

function doPost(event) {
  const payload = parsePayload(event);

  // 1. Honeypot. Answer "ok" so bots don't learn to skip it — but store/send nothing.
  if (clean(payload.website)) {
    console.warn('Honeypot filled; dropped.');
    return jsonResponse({ ok: true });
  }

  // 2. Filled faster than a person could type.
  const elapsed = Number(payload.elapsedMs);
  if (!isFinite(elapsed) || elapsed < LIMITS.minFillMs) {
    return jsonResponse({ ok: false, error: 'invalid_submission' });
  }

  const submission = {
    name: clean(payload.name),
    email: clean(payload.email).toLowerCase(),
    requestType: clean(payload.requestType),
    message: clean(payload.message),
  };

  // 3. Field + content rules.
  const invalid = validateSubmission(submission);
  if (invalid) return jsonResponse({ ok: false, error: 'invalid_field', field: invalid.field, message: invalid.message });

  // 4. Turnstile (after the cheap checks, before anything is counted or stored).
  const verification = verifyTurnstile(payload['cf-turnstile-response']);
  if (!verification.ok) {
    console.warn('Turnstile rejected:', verification.reason);
    return jsonResponse({ ok: false, error: verification.reason === 'not_configured' ? 'not_configured' : 'verification_failed' });
  }

  // 5. Duplicates and rate limits (only verified humans reach this point).
  const limited = checkRateLimits(submission);
  if (limited) return jsonResponse({ ok: false, error: limited });

  const results = { sheetSaved: false, notified: false };

  try {
    const sheet = getSubmissionSheet();
    sheet.appendRow([new Date(), submission.name, submission.email, submission.requestType, submission.message, 'New']);
    // For the notification email only — never added to `results` (that goes back to the browser).
    submission.sheetUrl = `${sheet.getParent().getUrl()}#gid=${sheet.getSheetId()}`;
    submission.rowNumber = sheet.getLastRow();
    results.sheetSaved = true;
  } catch (error) {
    console.error('Sheet save failed:', error);
    results.sheetError = String(error);
  }

  try {
    results.notified = notifyOwner(submission);
  } catch (error) {
    console.error('Notification failed:', error);
  }

  // If the sheet save failed, email the submission to the owner so no data is lost.
  if (!results.sheetSaved) {
    try {
      notifyOwner(submission, true);
      results.notified = true;
    } catch (error) {
      console.error('Emergency notification failed:', error);
    }
  }

  if (results.sheetSaved || results.notified) {
    recordAccepted(submission);
    return jsonResponse({ ok: true, results });
  }
  return jsonResponse({ ok: false, error: 'Unable to save submission or send notification.', results });
}

/**
 * Server-side field rules (the client mirror only gives instant feedback).
 * Returns null when valid, otherwise { field, message } for the first problem.
 */
function validateSubmission(submission) {
  const name = submission.name;
  if (name.length < LIMITS.nameMin || name.length > LIMITS.nameMax) return { field: 'name', message: 'Please enter your full name' };
  if (!/\p{L}/u.test(name)) return { field: 'name', message: 'Name should contain letters' };
  if (HAS_URL_RE.test(name) || /[<>{}[\]]/.test(name)) return { field: 'name', message: 'Name cannot contain links or symbols' };

  const email = submission.email;
  if (email.length > LIMITS.emailMax || !EMAIL_RE.test(email)) return { field: 'email', message: 'Enter a valid email address' };
  const domain = email.split('@')[1];
  if (DISPOSABLE_EMAIL_DOMAINS.some((d) => domain === d || domain.endsWith('.' + d))) {
    return { field: 'email', message: 'Please use a permanent email address so Guneet can reply' };
  }

  if (REQUEST_TYPES.indexOf(submission.requestType) === -1) return { field: 'message', message: 'Unknown request type' };

  const message = submission.message;
  if (message.length < LIMITS.messageMin || message.length > LIMITS.messageMax) {
    return { field: 'message', message: `Message should be ${LIMITS.messageMin}–${LIMITS.messageMax} characters` };
  }
  if (MARKUP_RE.test(message)) return { field: 'message', message: 'Please remove HTML or link markup' };
  if ((message.match(URL_RE) || []).length > LIMITS.maxLinks) return { field: 'message', message: `Please include at most ${LIMITS.maxLinks} links` };
  if (/(.)\1{9,}/.test(message)) return { field: 'message', message: 'Message looks like repeated characters' };
  const letters = message.replace(/[^\p{L}]/gu, '');
  if (letters.length < 10) return { field: 'message', message: 'Please write a few words about your request' };
  if (letters.length >= 20 && letters === letters.toUpperCase() && letters !== letters.toLowerCase()) {
    return { field: 'message', message: 'Please avoid writing the whole message in capitals' };
  }
  return null;
}

/** Returns 'duplicate' | 'rate_limited' | null. Counters use CacheService (best effort, 6 h max TTL). */
function checkRateLimits(submission) {
  const cache = CacheService.getScriptCache();
  if (cache.get(duplicateKey(submission))) return 'duplicate';
  if (Number(cache.get(emailKey(submission)) || 0) >= LIMITS.perEmail) return 'rate_limited';
  if (Number(cache.get(hourKey()) || 0) >= LIMITS.perHour) return 'rate_limited';
  return null;
}

/** Counts an accepted request toward the limits. */
function recordAccepted(submission) {
  try {
    const cache = CacheService.getScriptCache();
    cache.put(duplicateKey(submission), '1', LIMITS.windowSeconds);
    cache.put(emailKey(submission), String(Number(cache.get(emailKey(submission)) || 0) + 1), LIMITS.windowSeconds);
    cache.put(hourKey(), String(Number(cache.get(hourKey()) || 0) + 1), 60 * 60);
  } catch (error) {
    console.error('Rate-limit bookkeeping failed:', error);
  }
}

function duplicateKey(submission) {
  return 'dup:' + digest(submission.email + '|' + submission.message.toLowerCase().replace(/\s+/g, ' '));
}
function emailKey(submission) {
  return 'email:' + digest(submission.email);
}
function hourKey() {
  return 'hour:' + Math.floor(Date.now() / 3600000);
}
/** Short SHA-256 hash so cache keys never contain personal data (and stay < 250 chars). */
function digest(value) {
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value)).slice(0, 43);
}

/**
 * Redeems a Turnstile token with Cloudflare Siteverify (tokens are single-use).
 * Passes only if success === true, the action matches and the hostname is allowed.
 * Fails closed when the secret is missing so the form is never silently unprotected.
 */
function verifyTurnstile(token) {
  const properties = PropertiesService.getScriptProperties();
  const secret = properties.getProperty('TURNSTILE_SECRET_KEY');
  if (!secret) return { ok: false, reason: 'not_configured' };
  if (typeof token !== 'string' || !token || token.length > 2048) return { ok: false, reason: 'missing_token' };

  // Single-use guard: Siteverify was observed accepting a replayed token, so remember every
  // redeemed token (hashed) for its 5-minute lifetime and refuse reuse ourselves.
  const cache = CacheService.getScriptCache();
  const tokenKey = 'tok:' + digest(token);
  if (cache.get(tokenKey)) return { ok: false, reason: 'token_reused' };
  cache.put(tokenKey, '1', 300);

  let data;
  try {
    const response = UrlFetchApp.fetch(SITEVERIFY_URL, {
      method: 'post',
      payload: { secret: secret, response: token },
      muteHttpExceptions: true,
    });
    if (response.getResponseCode() !== 200) return { ok: false, reason: `siteverify_http_${response.getResponseCode()}` };
    data = JSON.parse(response.getContentText());
  } catch (error) {
    return { ok: false, reason: `siteverify_error: ${error}` };
  }

  if (data.success !== true) return { ok: false, reason: (data['error-codes'] || []).join(',') || 'not_successful' };
  if (data.action !== TURNSTILE_ACTION) return { ok: false, reason: `unexpected_action:${data.action}` };

  const allowed = (properties.getProperty('TURNSTILE_HOSTNAMES') || DEFAULT_TURNSTILE_HOSTNAMES)
    .split(',')
    .map((host) => host.trim())
    .filter(Boolean);
  if (allowed.indexOf(data.hostname) === -1) return { ok: false, reason: `unexpected_hostname:${data.hostname}` };

  return { ok: true };
}

function parsePayload(event) {
  if (event.postData && event.postData.type === 'application/json') {
    return JSON.parse(event.postData.contents || '{}');
  }
  return event.parameter || {};
}

function getSubmissionSheet() {
  const properties = PropertiesService.getScriptProperties();
  const configuredId = properties.getProperty(SPREADSHEET_ID_PROPERTY);

  let spreadsheet = null;
  if (configuredId) {
    try {
      spreadsheet = SpreadsheetApp.openById(configuredId);
    } catch (error) {
      console.error(`SPREADSHEET_ID "${configuredId}" is not valid:`, error);
    }
  }
  if (!spreadsheet) spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) {
    // Standalone script with no bound sheet: create one and remember it so all
    // future submissions (and diagnostics) reuse the same spreadsheet.
    spreadsheet = SpreadsheetApp.create('Portfolio Contact Requests');
    properties.setProperty(SPREADSHEET_ID_PROPERTY, spreadsheet.getId());
  }

  let sheet = spreadsheet.getSheetByName('Resume requests');
  if (!sheet) sheet = spreadsheet.insertSheet('Resume requests');
  if (sheet.getLastRow() === 0) sheet.appendRow(HEADERS);
  return sheet;
}

/**
 * Emails the owner a formatted notification (HTML + plain-text fallback).
 * Reply-to is the visitor, so replying in Gmail answers them directly.
 * `urgent` = the Sheet write failed, so this email is the only copy of the request.
 */
function notifyOwner(submission, urgent) {
  const properties = PropertiesService.getScriptProperties();
  const recipient = properties.getProperty('NOTIFICATION_EMAIL') || Session.getEffectiveUser().getEmail();
  if (!recipient) return false;

  const received = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "EEE, d MMM yyyy 'at' h:mm a z");

  const body = [
    urgent ? 'URGENT: this request could NOT be saved to the spreadsheet. This email is the only copy.' : '',
    `New ${submission.requestType.toLowerCase()} from your portfolio`,
    '',
    `Name:         ${submission.name}`,
    `Reply email:  ${submission.email}`,
    `Request type: ${submission.requestType}`,
    `Received:     ${received}`,
    '',
    'Message:',
    submission.message,
    '',
    submission.sheetUrl ? `Sheet: ${submission.sheetUrl}` : '',
    'Reply to this email to answer them directly.',
  ].filter((line, i, all) => line !== '' || (i > 0 && all[i - 1] !== '')).join('\n').trim();

  MailApp.sendEmail({
    to: recipient,
    subject: `${urgent ? '⚠️ [NOT SAVED] ' : '📬 '}${submission.requestType} — ${submission.name}`,
    replyTo: submission.email,
    name: 'Portfolio Contact',
    body: body,
    htmlBody: buildNotificationHtml(submission, received, urgent),
  });
  return true;
}

/**
 * HTML notification. Email clients ignore most CSS, so this uses tables and
 * inline styles only. Every visitor-supplied value is HTML-escaped.
 */
function buildNotificationHtml(submission, received, urgent) {
  const name = escapeHtml(submission.name);
  const email = escapeHtml(submission.email);
  const type = escapeHtml(submission.requestType);
  const firstName = escapeHtml(submission.name.split(/\s+/)[0]);
  const message = escapeHtml(submission.message).replace(/\r?\n/g, '<br>');
  const preview = escapeHtml(submission.message.replace(/\s+/g, ' ').slice(0, 110));
  const replyHref = `mailto:${encodeURIComponent(submission.email)}?subject=${encodeURIComponent(`Re: ${submission.requestType}`)}`;

  const font = "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;";
  const mono = "font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;";
  const label = `${mono}font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#7A8090;padding:0 0 4px;`;
  const value = `${font}font-size:15px;color:#14151A;padding:0 0 16px;`;

  const banner = urgent
    ? `<tr><td style="background:#FDECEA;border-left:4px solid #E5706A;padding:14px 24px;${font}font-size:14px;color:#8A2C26;">
         <strong>Not saved to the spreadsheet.</strong> This email is the only copy of the request — please add it manually.
       </td></tr>`
    : '';

  const sheetLink = submission.sheetUrl
    ? `<a href="${escapeHtml(submission.sheetUrl)}" style="${font}font-size:13px;color:#8A6420;text-decoration:underline;">Open in Sheet${submission.rowNumber ? ` (row ${submission.rowNumber})` : ''}</a>`
    : '';

  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
<body style="margin:0;padding:0;background:#F2F2F5;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${preview}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F2F2F5;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFFFF;border-radius:14px;overflow:hidden;border:1px solid #E4E4EA;">
        <tr><td style="background:#07080C;padding:20px 24px;">
          <div style="${mono}font-size:11px;letter-spacing:0.22em;text-transform:uppercase;color:#E2A945;">Incoming transmission</div>
          <div style="${font}font-size:20px;font-weight:700;color:#EDEDF0;padding-top:6px;">New contact request</div>
        </td></tr>
        <tr><td style="height:3px;line-height:3px;font-size:0;background:#E2A945;background-image:linear-gradient(90deg,#FFF6DA,#E2A945 40%,#07080C);">&nbsp;</td></tr>
        ${banner}
        <tr><td style="padding:24px 24px 4px;">
          <span style="display:inline-block;${font}font-size:12px;font-weight:600;color:#6B4A10;background:#FBF1DD;border:1px solid #EBCB8B;border-radius:999px;padding:4px 12px;">${type}</span>
        </td></tr>
        <tr><td style="padding:16px 24px 0;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            <tr><td style="${label}">From</td></tr>
            <tr><td style="${value}font-weight:600;font-size:17px;">${name}</td></tr>
            <tr><td style="${label}">Reply email</td></tr>
            <tr><td style="${value}"><a href="mailto:${email}" style="color:#14151A;text-decoration:none;">${email}</a></td></tr>
            <tr><td style="${label}">Received</td></tr>
            <tr><td style="${value}">${escapeHtml(received)}</td></tr>
            <tr><td style="${label}">Message</td></tr>
            <tr><td style="padding:4px 0 8px;">
              <div style="${font}font-size:15px;line-height:1.6;color:#22232A;background:#FAFAFB;border:1px solid #ECECF1;border-left:3px solid #E2A945;border-radius:8px;padding:14px 16px;">${message}</div>
            </td></tr>
          </table>
        </td></tr>
        <tr><td style="padding:16px 24px 24px;">
          <table role="presentation" cellpadding="0" cellspacing="0"><tr>
            <td style="background:#E2A945;border-radius:8px;">
              <a href="${replyHref}" style="display:inline-block;${font}font-size:15px;font-weight:600;color:#14100A;text-decoration:none;padding:12px 20px;">Reply to ${firstName} &rarr;</a>
            </td>
            <td style="padding-left:16px;">${sheetLink}</td>
          </tr></table>
        </td></tr>
        <tr><td style="border-top:1px solid #ECECF1;padding:14px 24px;${font}font-size:12px;line-height:1.5;color:#8A8F9C;">
          Sent by the contact form on <a href="https://guneetsura.github.io" style="color:#8A8F9C;">guneetsura.github.io</a> &middot;
          verified by Cloudflare Turnstile &middot; replying to this email answers ${firstName} directly.
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function clean(value) {
  return String(value || '').trim().slice(0, 5000);
}

function jsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(ContentService.MimeType.JSON);
}
