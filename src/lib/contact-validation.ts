/**
 * Contact form validation rules (client side).
 *
 * These give instant feedback only — the SAME rules are enforced again by the
 * Google Apps Script backend (google-apps-script/Code.gs → validateSubmission),
 * which is the real gate because browser checks can be bypassed.
 * Keep the two in sync when changing a limit.
 */

export const REQUEST_TYPES = ['Resume request', 'Hiring conversation', 'Project discussion'] as const;
export type RequestType = (typeof REQUEST_TYPES)[number];

export const LIMITS = {
  nameMin: 2,
  nameMax: 80,
  emailMax: 254,
  messageMin: 20,
  messageMax: 2000,
  maxLinks: 2,
  /** A human needs at least this long to fill the form (bots submit instantly). */
  minFillMs: 3000,
  /** Client-side pause after a successful send (the server also rate-limits). */
  cooldownMs: 60_000,
} as const;

/** Throwaway inbox providers commonly used for spam (also blocked server-side). */
export const DISPOSABLE_EMAIL_DOMAINS = [
  'mailinator.com', 'guerrillamail.com', 'guerrillamail.net', 'sharklasers.com', '10minutemail.com',
  'tempmail.com', 'temp-mail.org', 'yopmail.com', 'trashmail.com', 'getnada.com', 'dispostable.com',
  'maildrop.cc', 'throwawaymail.com', 'fakeinbox.com', 'mintemail.com', 'mohmal.com', 'emailondeck.com',
] as const;

const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
/** Global: used with .match() to count links. */
const URL_RE = /(https?:\/\/|www\.)\S+/gi;
/** Non-global twin for .test() (a /g regex keeps lastIndex state between calls). */
const HAS_URL_RE = /(https?:\/\/|www\.)\S+/i;
const MARKUP_RE = /<\s*\/?\s*[a-z][^>]*>|\[\s*\/?\s*(url|link|img)\b/i;

export type ContactField = 'name' | 'email' | 'message';

/** Returns a user-facing error message, or '' when the value is acceptable. */
export function validateContactField(field: ContactField, raw: string): string {
  const value = raw.trim();
  switch (field) {
    case 'name':
      if (!value) return 'Please enter your name';
      if (value.length < LIMITS.nameMin) return 'Please enter your full name';
      if (value.length > LIMITS.nameMax) return `Name must be under ${LIMITS.nameMax} characters`;
      if (!/\p{L}/u.test(value)) return 'Name should contain letters';
      if (HAS_URL_RE.test(value) || /[<>{}[\]]/.test(value)) return 'Name cannot contain links or symbols';
      return '';
    case 'email': {
      if (!value) return 'Please enter your email';
      if (value.length > LIMITS.emailMax || !EMAIL_RE.test(value)) return 'Enter a valid email address';
      const domain = value.split('@')[1].toLowerCase();
      if (DISPOSABLE_EMAIL_DOMAINS.some((d) => domain === d || domain.endsWith(`.${d}`))) {
        return 'Please use a permanent email address so Guneet can reply';
      }
      return '';
    }
    case 'message': {
      if (value.length < LIMITS.messageMin) return `Message should be at least ${LIMITS.messageMin} characters`;
      if (value.length > LIMITS.messageMax) return `Message must be under ${LIMITS.messageMax} characters`;
      if (MARKUP_RE.test(value)) return 'Please remove HTML or link markup';
      if ((value.match(URL_RE) ?? []).length > LIMITS.maxLinks) return `Please include at most ${LIMITS.maxLinks} links`;
      if (/(.)\1{9,}/.test(value)) return 'Message looks like repeated characters';
      const letters = value.replace(/[^\p{L}]/gu, '');
      if (letters.length < 10) return 'Please write a few words about your request';
      if (letters.length >= 20 && letters === letters.toUpperCase() && letters !== letters.toLowerCase()) {
        return 'Please avoid writing the whole message in capitals';
      }
      return '';
    }
  }
}

export const isRequestType = (value: string): value is RequestType =>
  (REQUEST_TYPES as readonly string[]).includes(value);
