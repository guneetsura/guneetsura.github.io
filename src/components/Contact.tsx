'use client';

import { useCallback, useEffect, useRef, useState, ChangeEvent, FormEvent } from 'react';
import { AlertTriangle, ArrowUpRight, Check, ChevronDown, Feather, MapPin, Send, X, Zap } from 'lucide-react';
import SectionHeader from './SectionHeader';
import { getProfile } from '@/lib/data-provider';
import { portfolioData } from '@/lib/data';
import { Profile, ContactFormData, SubmitStatus } from '@/lib/types';
import { lockScroll } from '@/lib/scroll-lock';
import { LIMITS, REQUEST_TYPES, validateContactField, ContactField } from '@/lib/contact-validation';
import Turnstile, { TurnstileHandle } from './Turnstile';

const GithubIcon = () => <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" /><path d="M9 18c-4.51 2-5-2-7-2" /></svg>;
const LinkedinIcon = () => <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" /><rect width="4" height="12" x="2" y="9" /><circle cx="4" cy="4" r="2" /></svg>;

const EMPTY_FORM: ContactFormData = { name: '', email: '', subject: '', message: '' };
/** Public Turnstile site key (build-time). The secret lives only in the Apps Script backend. */
const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

/** Why a submission failed — drives the dialog copy. Mirrors the backend's `error` codes. */
type FailureReason = 'verification' | 'rate_limited' | 'duplicate' | 'invalid' | 'other';
/** Length of the submit animation (.flash-swoosh in globals.css), so a fast reply never cuts it short. */
const SWOOSH_MS = 900;
/** Original lightning bolt, left to right. The backward kinks are what make it read as lightning. */
const BOLT_PATH = 'M10 52 L352 78 L300 34 L694 86 L640 40 L990 68';
/** localStorage key for the post-send cooldown. */
const LAST_SENT_KEY = 'contact:lastSentAt';

type FieldName = ContactField;
type FieldErrors = Partial<Record<FieldName, string>>;
type FieldTouched = Partial<Record<FieldName, boolean>>;

/** Rules live in src/lib/contact-validation.ts and are re-checked by the Apps Script backend. */
const validateField = validateContactField;

const FAILURE_COPY: Record<FailureReason, { title: string; text: string }> = {
  verification: { title: 'Verification failed', text: "We couldn't confirm you're human. Your message is still in the form — wait for the check to finish, then send again." },
  rate_limited: { title: 'Too many requests', text: "Guneet has received several requests from you recently. He'll get back to you — or message him on LinkedIn." },
  duplicate: { title: 'Already received', text: 'This exact request was already sent. No need to send it again — Guneet will reply soon.' },
  invalid: { title: 'Please check the form', text: 'Some details didn\u2019t pass validation. Fix the highlighted field and send again.' },
  other: { title: 'Something went wrong', text: "The request didn't go through. Your message is still in the form — try again, or message Guneet on LinkedIn." },
};

const Contact: React.FC = () => {
  const [profile, setProfile] = useState<Profile>(portfolioData.profile);
  const [formData, setFormData] = useState<ContactFormData>(EMPTY_FORM);
  const [requestType, setRequestType] = useState('Resume request');
  const [status, setStatus] = useState<SubmitStatus>('idle');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [touched, setTouched] = useState<FieldTouched>({});
  const [swooshing, setSwooshing] = useState(false);
  const [failure, setFailure] = useState<FailureReason>('other');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [captchaError, setCaptchaError] = useState('');
  const [formNotice, setFormNotice] = useState('');
  /** Honeypot: hidden from people, often auto-filled by bots. Must stay empty. */
  const [website, setWebsite] = useState('');
  /** When the form became available — submissions faster than LIMITS.minFillMs look automated. */
  const startedAt = useRef(0);
  useEffect(() => { startedAt.current = Date.now(); }, []);
  const endpoint = process.env.NEXT_PUBLIC_CONTACT_FORM_ENDPOINT;
  const turnstileRef = useRef<TurnstileHandle>(null);

  const dialogRef = useRef<HTMLDivElement>(null);
  const submitRef = useRef<HTMLButtonElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);

  const modalOpen = status === 'success' || status === 'error';

  useEffect(() => {
    getProfile().then(setProfile).catch(() => {});
  }, []);

  // Contact goes through the form and public profiles only — never expose an email address or phone number.
  const channels = [
    { label: 'LinkedIn', hint: 'Fastest way to reach me', href: profile.linkedin, icon: <LinkedinIcon /> },
    { label: 'GitHub', hint: 'Code, experiments and side projects', href: profile.github, icon: <GithubIcon /> },
    { label: 'Substack', hint: 'Essays, poetry and photography', href: 'https://guneetsura.substack.com', icon: <Feather size={16} aria-hidden="true" /> },
  ];

  const isFieldValid = (field: FieldName): boolean =>
    Boolean(touched[field] && !errors[field] && formData[field].trim());

  const handleChange = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const name = event.target.name as FieldName;
    const value = event.target.value;
    setFormData((previous) => ({ ...previous, [name]: value }));
    if (touched[name]) {
      setErrors((previous) => {
        const message = validateField(name, value);
        const next = { ...previous };
        if (message) next[name] = message;
        else delete next[name];
        return next;
      });
    }
  };

  const handleBlur = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const name = event.target.name as FieldName;
    setTouched((previous) => ({ ...previous, [name]: true }));
    setErrors((previous) => {
      const message = validateField(name, event.target.value);
      const next = { ...previous };
      if (message) next[name] = message;
      else delete next[name];
      return next;
    });
  };

  const closeModal = useCallback(() => {
    setStatus('idle');
    setSwooshing(false);
    previouslyFocused.current?.focus();
  }, []);

  useEffect(() => {
    if (!modalOpen) return;
    previouslyFocused.current = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeModal();
    };
    document.addEventListener('keydown', onKey);
    const unlock = lockScroll();
    return () => {
      document.removeEventListener('keydown', onKey);
      unlock();
    };
  }, [modalOpen, closeModal]);

  const submit = useCallback(async () => {
    const nextErrors: FieldErrors = {};
    (['name', 'email', 'message'] as FieldName[]).forEach((field) => {
      const message = validateField(field, formData[field]);
      if (message) nextErrors[field] = message;
    });

    setErrors(nextErrors);
    setTouched({ name: true, email: true, message: true });

    const firstInvalid = (['name', 'email', 'message'] as FieldName[]).find((field) => nextErrors[field]);
    setFormNotice('');
    if (firstInvalid) {
      document.querySelector<HTMLElement>(`[name="${firstInvalid}"]`)?.focus();
      return;
    }

    if (!endpoint) {
      setFailure('other');
      setStatus('error');
      return;
    }

    // Gentle client-side cooldown after a successful send (the backend enforces real limits).
    const lastSent = Number(window.localStorage.getItem(LAST_SENT_KEY) || 0);
    if (Date.now() - lastSent < LIMITS.cooldownMs) {
      setFormNotice('Your last request just went through — please wait a minute before sending another.');
      return;
    }

    if (TURNSTILE_SITE_KEY && !turnstileToken) {
      setCaptchaError('Please complete the verification below before sending.');
      return;
    }
    setCaptchaError('');

    setStatus('submitting');
    setSwooshing(true);
    const started = Date.now();

    try {
      const body = new URLSearchParams({
        name: formData.name,
        email: formData.email,
        subject: requestType,
        requestType,
        message: formData.message,
        website, // honeypot
        elapsedMs: String(Date.now() - startedAt.current),
      });
      if (turnstileToken) body.set('cf-turnstile-response', turnstileToken);

      // A "simple" CORS request (form-encoded POST, no custom headers): Apps Script
      // answers with Access-Control-Allow-Origin: *, so the real result is readable.
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: body.toString(),
      });
      const result = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string; field?: FieldName; message?: string }
        | null;

      const remaining = Math.max(0, SWOOSH_MS - (Date.now() - started));
      await new Promise((resolve) => setTimeout(resolve, remaining));
      setSwooshing(false);

      if (result?.ok) {
        window.localStorage.setItem(LAST_SENT_KEY, String(Date.now()));
        setStatus('success');
        setFormData(EMPTY_FORM);
        setErrors({});
        setTouched({});
      } else {
        // Keep the visitor's input so they can retry.
        const code = result?.error;
        if (code === 'invalid_field' && result?.field) {
          // The backend's message for a field the client let through: show it inline.
          setErrors((previous) => ({ ...previous, [result.field as FieldName]: result.message || 'Please check this field' }));
        }
        setFailure(
          code === 'verification_failed' ? 'verification'
            : code === 'rate_limited' ? 'rate_limited'
              : code === 'duplicate' ? 'duplicate'
                : code === 'invalid_field' || code === 'invalid_submission' ? 'invalid'
                  : 'other',
        );
        setStatus('error');
      }
    } catch {
      setSwooshing(false);
      setFailure('other');
      setStatus('error');
    } finally {
      // Turnstile tokens are single-use: always fetch a fresh one for the next attempt.
      turnstileRef.current?.reset();
    }
  }, [endpoint, formData, requestType, turnstileToken, website]);

  /** Close the error dialog and return to the form; the widget re-verifies automatically. */
  const retry = () => {
    closeModal();
    requestAnimationFrame(() => submitRef.current?.focus());
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submit();
  };

  return (
    <section id="contact" aria-labelledby="contact-title" className="section">
      <SectionHeader
        episode="V"
        label="Contact"
        title="Start a conversation"
        titleId="contact-title"
        intro="Hiring for a frontend or full-stack role? Request my resume or share the context — I usually reply within a couple of days."
      />

      {swooshing && (
        <div className="flash-swoosh" aria-hidden="true">
          <div className="flash-swoosh-glow" />
          <svg className="flash-swoosh-bolt" viewBox="0 0 1000 120">
            <defs>
              {/* Transparent at both ends, so the bolt tapers off instead of stopping dead. */}
              <linearGradient id="submit-bolt" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1000" y2="0">
                <stop offset="0" stopColor="var(--accent)" stopOpacity="0" />
                <stop offset="0.25" stopColor="var(--accent)" />
                <stop offset="0.55" stopColor="#FFF3C4" />
                <stop offset="0.8" stopColor="var(--accent)" />
                <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path className="flash-swoosh-halo" d={BOLT_PATH} pathLength={1} />
            <path d={BOLT_PATH} pathLength={1} />
          </svg>
        </div>
      )}

      <div className="grid md:grid-cols-5 gap-10 md:gap-12">
        <div className="reveal md:col-span-2 min-w-0">
          <ul className="space-y-3">
            {channels.map((channel) => (
              <li key={channel.label}>
                <a href={channel.href} target="_blank" rel="noopener noreferrer" className="channel-card group">
                  <span className="icon-badge">{channel.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-[var(--text)]">{channel.label}</span>
                    <span className="block text-xs text-[var(--text-faint)] truncate">{channel.hint}</span>
                  </span>
                  <ArrowUpRight size={16} aria-hidden="true" className="text-[var(--text-faint)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--accent)]" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-6 flex items-center gap-2 text-xs text-[var(--text-faint)] font-mono">
            <MapPin size={13} aria-hidden="true" /> Based in {profile.location} · open to remote &amp; on-site
          </p>
        </div>

        <form onSubmit={handleSubmit} className="reveal md:col-span-3 min-w-0 space-y-4 card hud-frame p-5 sm:p-7" noValidate aria-label="Contact form">
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block text-xs text-[var(--text-faint)]">Name
              <span className="relative block mt-2">
                <input name="name" type="text" required value={formData.name} onChange={handleChange} onBlur={handleBlur} aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'name-error' : undefined} className={`form-field ${errors.name ? 'form-field-error' : ''}`} placeholder="Your name" autoComplete="name" maxLength={LIMITS.nameMax} />
                {isFieldValid('name') && <Check size={15} aria-hidden="true" className="field-valid-icon" />}
              </span>
              {errors.name && (
                <p id="name-error" role="alert" className="field-error">
                  <AlertTriangle size={12} aria-hidden="true" /> {errors.name}
                </p>
              )}
            </label>
            <label className="block text-xs text-[var(--text-faint)]">Reply email
              <span className="relative block mt-2">
                <input name="email" type="email" required value={formData.email} onChange={handleChange} onBlur={handleBlur} spellCheck={false} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'email-error' : undefined} className={`form-field ${errors.email ? 'form-field-error' : ''}`} placeholder="you@example.com" autoComplete="email" maxLength={LIMITS.emailMax} />
                {isFieldValid('email') && <Check size={15} aria-hidden="true" className="field-valid-icon" />}
              </span>
              {errors.email && (
                <p id="email-error" role="alert" className="field-error">
                  <AlertTriangle size={12} aria-hidden="true" /> {errors.email}
                </p>
              )}
            </label>
          </div>
          <label className="block text-xs text-[var(--text-faint)]">Request type
            <span className="relative mt-2 block">
              <select value={requestType} onChange={(event) => setRequestType(event.target.value)} className="form-field appearance-none cursor-pointer pr-10">
                {REQUEST_TYPES.map((type) => <option key={type}>{type}</option>)}
              </select>
              <ChevronDown size={16} aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] transition-transform duration-200" />
            </span>
          </label>
          <label className="block text-xs text-[var(--text-faint)]">Message
            <span className="relative block mt-2">
              <textarea name="message" required rows={5} maxLength={LIMITS.messageMax} value={formData.message} onChange={handleChange} onBlur={handleBlur} aria-invalid={Boolean(errors.message)} aria-describedby={errors.message ? 'message-error message-count' : 'message-count'} className={`form-field resize-none ${errors.message ? 'form-field-error' : ''}`} placeholder="A little context helps me reply well" />
              {isFieldValid('message') && <Check size={15} aria-hidden="true" className="field-valid-icon field-valid-icon--textarea" />}
            </span>
            <span className="flex items-start justify-between gap-3">
              {errors.message ? (
                <span id="message-error" role="alert" className="field-error">
                  <AlertTriangle size={12} aria-hidden="true" /> {errors.message}
                </span>
              ) : <span />}
              <span id="message-count" className="mt-[0.4rem] shrink-0 font-mono text-[0.7rem] text-[var(--text-faint)]">
                {formData.message.trim().length}/{LIMITS.messageMax}
              </span>
            </span>
          </label>
          {/* Honeypot: invisible to people and assistive tech; bots that fill every field get rejected server-side. */}
          <div className="honeypot" aria-hidden="true">
            <label>Website
              <input type="text" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} />
            </label>
          </div>
          <input type="hidden" name="subject" value={requestType} />
          {TURNSTILE_SITE_KEY && (
            <div className="turnstile-wrap">
              <Turnstile
                ref={turnstileRef}
                siteKey={TURNSTILE_SITE_KEY}
                className="turnstile-slot"
                onToken={(token) => {
                  setTurnstileToken(token);
                  if (token) setCaptchaError('');
                }}
                onLoadError={() => setCaptchaError('Verification could not load. Disable content blockers for this site, or message Guneet on LinkedIn.')}
              />
              {captchaError && (
                <p id="captcha-error" role="alert" className="field-error">
                  <AlertTriangle size={12} aria-hidden="true" /> {captchaError}
                </p>
              )}
            </div>
          )}
          {formNotice && (
            <p role="status" className="field-error !text-[var(--text-muted)]">
              <AlertTriangle size={12} aria-hidden="true" /> {formNotice}
            </p>
          )}
          <button ref={submitRef} type="submit" disabled={status === 'submitting'} className="btn-primary disabled:opacity-60 disabled:cursor-not-allowed">
            <Send size={16} /> {status === 'submitting' ? 'Sending…' : 'Send request'}
          </button>
        </form>
      </div>

      {modalOpen && (
        <div className="modal-backdrop" onMouseDown={closeModal}>
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="contact-dialog-title"
            tabIndex={-1}
            onMouseDown={(event) => event.stopPropagation()}
            className={`modal ${status === 'success' ? 'modal--success' : 'modal--error'}`}
          >
            <div className="modal-speedlines" aria-hidden="true" />
            <button type="button" onClick={closeModal} aria-label="Close dialog" className="modal-close">
              <X size={16} aria-hidden="true" />
            </button>
            <div className="modal-lightning" aria-hidden="true">
              <Zap size={44} />
            </div>
            <p className="modal-eyebrow">{status === 'success' ? 'Signal locked' : 'Signal lost'}</p>
            <h3 id="contact-dialog-title" className="modal-title">
              {status === 'success' ? 'Request received!' : FAILURE_COPY[failure].title}
            </h3>
            <p className="modal-text">
              {status === 'success'
                ? "Guneet will reply soon. Expect a response within a couple of days."
                : FAILURE_COPY[failure].text}
            </p>
            <div className="modal-actions">
              {status === 'error' && failure !== 'duplicate' && failure !== 'rate_limited' && (
                <button type="button" onClick={retry} className="btn-primary">
                  <Send size={15} /> Try again
                </button>
              )}
              <button type="button" onClick={closeModal} className={status === 'success' ? 'btn-primary' : 'btn-secondary'}>
                {status === 'success' ? 'Done' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

    </section>
  );
};

export default Contact;
