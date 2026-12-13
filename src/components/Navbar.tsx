'use client';

import { useEffect, useRef, useState } from 'react';
import { Command, Menu, X } from 'lucide-react';
import GSMark from './GSMark';
import CommandPalette, { openCommandPalette } from './CommandPalette';

const NAV_ITEMS = [
  { name: 'About', href: '#about' },
  { name: 'Experience', href: '#experience' },
  { name: 'Projects', href: '#projects' },
  // { name: 'Writing', href: '#writing' },
  { name: 'Skills', href: '#skills' },
];

const SECTION_IDS = ['home', ...NAV_ITEMS.map((item) => item.href.slice(1)), 'contact'];

const Navbar: React.FC = () => {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('home');
  const [progress, setProgress] = useState(0);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      setScrolled(window.scrollY > 24);
      const height = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(height > 0 ? window.scrollY / height : 0);

      // Scrollspy: the last section whose top has crossed 30% of the viewport.
      const triggerLine = window.innerHeight * 0.3;
      let current = 'home';
      for (const id of SECTION_IDS) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= triggerLine) current = id;
      }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 10) {
        current = SECTION_IDS[SECTION_IDS.length - 1];
      }
      setActiveSection(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  const closeMenu = () => setMobileOpen(false);

  return (
    <>
      <header className={`site-nav ${scrolled || mobileOpen ? 'is-scrolled' : ''}`}>
        <div className="saber-progress" aria-hidden="true">
          <div className="saber-progress__blade" style={{ transform: `scaleX(${progress})` }} />
        </div>
        <nav aria-label="Primary" className="max-w-5xl mx-auto px-6 sm:px-8">
          <div className="flex items-center justify-between h-16">
            <a href="#home" onClick={closeMenu} className="flex items-center gap-3 font-display text-lg tracking-tight text-[var(--text)]">
              <GSMark className="h-8 w-8" /><span>Guneet Sura</span>
            </a>
            <div className="hidden md:flex items-center gap-6">
              <ol className="flex items-center gap-6">
                {NAV_ITEMS.map((item, i) => {
                  const isActive = activeSection === item.href.slice(1);
                  return (
                    <li key={item.name}>
                      <a href={item.href} aria-current={isActive ? 'location' : undefined} className={`nav-link ${isActive ? 'is-active' : ''}`}>
                        <span className="nav-link__num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                        {item.name}
                      </a>
                    </li>
                  );
                })}
              </ol>
              <button type="button" onClick={openCommandPalette} className="palette-trigger" aria-label="Open command palette (Ctrl or Command + K)">
                <Command size={14} aria-hidden="true" /><span aria-hidden="true">K</span>
              </button>
              <a href="#contact" aria-current={activeSection === 'contact' ? 'location' : undefined} className="btn-primary !py-2">Contact</a>
            </div>
            <div className="flex items-center gap-1 md:hidden">
              <button type="button" onClick={openCommandPalette} className="icon-link" aria-label="Open command palette">
                <Command size={18} aria-hidden="true" />
              </button>
              <button
                ref={menuButtonRef}
                type="button"
                onClick={() => setMobileOpen((v) => !v)}
                className="icon-link"
                aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
                aria-expanded={mobileOpen}
                aria-controls="mobile-menu"
              >
                {mobileOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
              </button>
            </div>
          </div>
        </nav>
        {mobileOpen && (
          <div id="mobile-menu" className="md:hidden border-t border-[var(--border)]">
            <ol className="px-6 py-4 space-y-1">
              {NAV_ITEMS.map((item, i) => (
                <li key={item.name}>
                  <a href={item.href} onClick={closeMenu} aria-current={activeSection === item.href.slice(1) ? 'location' : undefined} className={`nav-link nav-link--mobile ${activeSection === item.href.slice(1) ? 'is-active' : ''}`}>
                    <span className="nav-link__num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>{item.name}
                  </a>
                </li>
              ))}
              <li><a href="#contact" onClick={closeMenu} className="btn-primary w-full mt-3">Contact</a></li>
            </ol>
          </div>
        )}
      </header>
      <CommandPalette />
    </>
  );
};

export default Navbar;
