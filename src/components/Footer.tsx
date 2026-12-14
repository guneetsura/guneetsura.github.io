'use client';

import { portfolioData } from '@/lib/data';
import GSMark from './GSMark';
import { openCommandPalette } from './CommandPalette';

const LINKS = [
  { label: 'GitHub', href: portfolioData.profile.github },
  { label: 'LinkedIn', href: portfolioData.profile.linkedin },
  { label: 'Substack', href: 'https://guneetsura.substack.com' },
];

/** Minimal footer social bar with a terminal-style path line (no email or phone, by design). */
const Footer: React.FC = () => (
  <footer className="relative border-t border-[var(--border)] bg-[color-mix(in_srgb,var(--bg)_92%,transparent)]">
    {/* Extra bottom padding on small screens keeps the fixed Back-to-top button clear of footer links. */}
    <div className="max-w-5xl mx-auto px-6 sm:px-8 pt-10 pb-[calc(5rem+env(safe-area-inset-bottom,0px))] sm:pb-10 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <a href="#home" className="inline-flex items-center gap-3 min-h-11 text-[var(--text)] font-display">
          <GSMark className="h-7 w-7" /> Guneet Sura
        </a>
        <p className="terminal-path mt-3">
          <span className="text-[var(--accent)]">~/guneetsura</span>
          <span className="text-[var(--text-faint)]">/hyperspace $</span>{' '}
          <span className="text-[var(--text-muted)]">built at lightspeed with Next.js, Tailwind &amp; Framer Motion</span>
          <span className="terminal-caret" aria-hidden="true" />
        </p>
      </div>
      <div className="flex flex-col gap-3 sm:items-end">
        <ul className="flex flex-wrap gap-x-5">
          {LINKS.map((link) => (
            <li key={link.label}>
              <a href={link.href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center min-h-11 text-sm text-[var(--text-muted)] hover:text-[var(--text)]"><span className="link-underline !text-inherit">
                {link.label}</span><span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ul>
        <button type="button" onClick={openCommandPalette} className="kbd-hint">
          Press <kbd>Ctrl</kbd>/<kbd>⌘</kbd> <kbd>K</kbd> to navigate
        </button>
        <p className="text-xs text-[var(--text-faint)]">© {new Date().getFullYear()} Guneet Sura</p>
      </div>
    </div>
  </footer>
);

export default Footer;
