'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

/**
 * Cloudflare Turnstile (spam protection) for the contact form.
 *
 * - Explicit rendering: the page stays open after a submit, so the widget is
 *   reset after every attempt (tokens are single-use).
 * - Lazy: Cloudflare's script is only requested when the form nears the
 *   viewport, so it never costs anything on first load.
 * - The token is verified server-side by the Google Apps Script backend
 *   (Siteverify + action + hostname checks); the browser never sees the secret.
 */

const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
/** Must match TURNSTILE_ACTION in google-apps-script/Code.gs. */
export const TURNSTILE_ACTION = 'contact';

type RenderOptions = {
  sitekey: string;
  action: string;
  theme: 'dark' | 'light' | 'auto';
  size: 'normal' | 'compact' | 'flexible';
  callback: (token: string) => void;
  'expired-callback': () => void;
  'error-callback': () => void;
};

type TurnstileApi = {
  render: (container: HTMLElement, options: RenderOptions) => string;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let scriptPromise: Promise<TurnstileApi> | null = null;

/** Injects Cloudflare's script once and resolves when `window.turnstile` is ready. */
function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('Turnstile unavailable')));
    script.onerror = () => {
      scriptPromise = null; // allow a retry on the next mount
      reject(new Error('Turnstile script failed to load'));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

export interface TurnstileHandle {
  /** Clears the current token and issues a fresh challenge (call after every submit). */
  reset: () => void;
}

interface TurnstileProps {
  siteKey: string;
  /** Receives a fresh token, or '' when it expires / errors / is reset. */
  onToken: (token: string) => void;
  /** Called when the script or widget fails to load (e.g. blocked by an extension). */
  onLoadError?: () => void;
  className?: string;
}

const Turnstile = forwardRef<TurnstileHandle, TurnstileProps>(({ siteKey, onToken, onLoadError, className }, ref) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  // Keep the latest callbacks without re-rendering the widget when they change.
  const onTokenRef = useRef(onToken);
  const onErrorRef = useRef(onLoadError);
  useEffect(() => {
    onTokenRef.current = onToken;
    onErrorRef.current = onLoadError;
  });

  useImperativeHandle(ref, () => ({
    reset: () => {
      onTokenRef.current('');
      if (widgetId.current && window.turnstile) window.turnstile.reset(widgetId.current);
    },
  }), []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let cancelled = false;

    const render = () => {
      loadTurnstile()
        .then((turnstile) => {
          if (cancelled || widgetId.current) return;
          widgetId.current = turnstile.render(container, {
            sitekey: siteKey,
            action: TURNSTILE_ACTION,
            theme: 'dark',
            // Normal/flexible widgets need ≥300px; very narrow phones get the compact layout.
            size: container.clientWidth < 300 ? 'compact' : 'flexible',
            callback: (token) => onTokenRef.current(token),
            'expired-callback': () => onTokenRef.current(''),
            'error-callback': () => onTokenRef.current(''),
          });
        })
        .catch(() => {
          if (!cancelled) onErrorRef.current?.();
        });
    };

    // Defer the third-party script until the form is close to the viewport.
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        render();
      }
    }, { rootMargin: '600px 0px' });
    observer.observe(container);

    return () => {
      cancelled = true;
      observer.disconnect();
      if (widgetId.current && window.turnstile) window.turnstile.remove(widgetId.current);
      widgetId.current = null;
    };
  }, [siteKey]);

  return <div ref={containerRef} className={className} />;
});

Turnstile.displayName = 'Turnstile';

export default Turnstile;
