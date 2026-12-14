/**
 * Portfolio contact form backend (Google Apps Script Web App).
 *
 * Flow for each POST from https://guneetsura.github.io:
 *   1. Verify the Cloudflare Turnstile token (spam protection) — rejected requests
 *      are never stored or emailed.
 *   2. Validate the fields.
 *   3. Append the request to the private Google Sheet ("Resume requests" tab).
 *   4. Email a notification to NOTIFICATION_EMAIL (reply-to = the visitor).
 *      If the Sheet write fails, an urgent email still delivers the request.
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

  // 1. Spam protection first: nothing is stored or emailed unless Turnstile passes.
  const verification = verifyTurnstile(payload['cf-turnstile-response']);
  if (!verification.ok) {
    console.warn('Turnstile rejected:', verification.reason);
    return jsonResponse({ ok: false, error: verification.reason === 'not_configured' ? 'not_configured' : 'verification_failed' });
  }

  const submission = {
    name: clean(payload.name),
    email: clean(payload.email),
    requestType: clean(payload.requestType || 'General inquiry'),
    message: clean(payload.message),
  };

  if (!submission.name || !submission.email || !submission.message || !submission.email.includes('@')) {
    return jsonResponse({ ok: false, error: 'Missing or invalid required fields.' });
  }

  const results = { sheetSaved: false, notified: false };

  try {
    getSubmissionSheet().appendRow([new Date(), submission.name, submission.email, submission.requestType, submission.message, 'New']);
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
    return jsonResponse({ ok: true, results });
  }
  return jsonResponse({ ok: false, error: 'Unable to save submission or send notification.', results });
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

function notifyOwner(submission, urgent) {
  const properties = PropertiesService.getScriptProperties();
  const recipient = properties.getProperty('NOTIFICATION_EMAIL') || Session.getEffectiveUser().getEmail();
  if (!recipient) return false;

  const body = [
    urgent ? '⚠️ URGENT: The form saved a request but could NOT write it to the spreadsheet.' : '',
    `Name: ${submission.name}`,
    `Reply email: ${submission.email}`,
    `Request type: ${submission.requestType}`,
    '',
    submission.message,
  ].filter(Boolean).join('\n');

  MailApp.sendEmail({
    to: recipient,
    subject: `${urgent ? '[STORAGE FAILED] ' : ''}${submission.requestType} from ${submission.name}`,
    replyTo: submission.email,
    body,
  });
  return true;
}

function clean(value) {
  return String(value || '').trim().slice(0, 5000);
}

function jsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(ContentService.MimeType.JSON);
}
