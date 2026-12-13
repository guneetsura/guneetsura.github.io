'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, Briefcase, CornerDownLeft, FolderGit2, Home, MessageSquare, Search, Sparkles, User, Wrench, Zap } from 'lucide-react';
import { portfolioData } from '@/lib/data';

import { COMMAND_PALETTE_OPEN_EVENT as OPEN_EVENT, HYPERSPACE_EVENT } from '@/lib/events';

/** Open the palette from anywhere (navbar button, footer hint). */
export const openCommandPalette = () => window.dispatchEvent(new Event(OPEN_EVENT));

interface Command {
  id: string;
  label: string;
  group: 'Navigate' | 'Links' | 'Fun';
  icon: React.ReactNode;
  keywords?: string;
  run: () => void;
}

const scrollToId = (id: string) => {
  const el = document.getElementById(id);
  if (!el) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  history.replaceState(null, '', `#${id}`);
};

const openExternal = (url: string) => window.open(url, '_blank', 'noopener,noreferrer');

/**
 * ⌘K / Ctrl+K command palette: an accessible combobox + listbox dialog for
 * keyboard-first navigation, external links, and a hyperspace jump.
 */
const CommandPalette: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const reduced = Boolean(useReducedMotion());

  const commands = useMemo<Command[]>(() => [
    { id: 'home', label: 'Home', group: 'Navigate', icon: <Home size={16} />, keywords: 'top hero start', run: () => scrollToId('home') },
    { id: 'about', label: 'About', group: 'Navigate', icon: <User size={16} />, keywords: 'bio education award now', run: () => scrollToId('about') },
    { id: 'experience', label: 'Experience', group: 'Navigate', icon: <Briefcase size={16} />, keywords: 'work jobs internships timeline', run: () => scrollToId('experience') },
    { id: 'projects', label: 'Projects', group: 'Navigate', icon: <FolderGit2 size={16} />, keywords: 'portfolio work case studies', run: () => scrollToId('projects') },
    { id: 'skills', label: 'Skills', group: 'Navigate', icon: <Wrench size={16} />, keywords: 'stack tech tools', run: () => scrollToId('skills') },
    { id: 'contact', label: 'Contact / request resume', group: 'Navigate', icon: <MessageSquare size={16} />, keywords: 'hire resume message form', run: () => scrollToId('contact') },
    { id: 'github', label: 'Open GitHub', group: 'Links', icon: <ArrowUpRight size={16} />, keywords: 'code source', run: () => openExternal(portfolioData.profile.github) },
    { id: 'linkedin', label: 'Open LinkedIn', group: 'Links', icon: <ArrowUpRight size={16} />, keywords: 'profile connect', run: () => openExternal(portfolioData.profile.linkedin) },
    { id: 'substack', label: 'Open Substack', group: 'Links', icon: <ArrowUpRight size={16} />, keywords: 'writing essays poetry photography', run: () => openExternal('https://guneetsura.substack.com') },
    ...portfolioData.projects
      .filter((p) => p.live && p.live !== '#')
      .map<Command>((p) => ({ id: `project-${p.id}`, label: `Visit ${p.title}`, group: 'Links', icon: <ArrowUpRight size={16} />, keywords: p.technologies.join(' '), run: () => openExternal(p.live as string) })),
    { id: 'hyperspace', label: 'Jump to lightspeed', group: 'Fun', icon: <Zap size={16} />, keywords: 'flash speed force hyperspace warp star wars', run: () => window.dispatchEvent(new Event(HYPERSPACE_EVENT)) },
  ], []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter((c) => `${c.label} ${c.keywords ?? ''} ${c.group}`.toLowerCase().includes(q));
  }, [commands, query]);

  const close = useCallback(() => {
    setOpen(false);
    setQuery('');
    setActiveIndex(0);
    returnFocus.current?.focus();
  }, []);

  const run = useCallback((command: Command | undefined) => {
    if (!command) return;
    close();
    // Let the dialog unmount (and focus return) before navigating.
    requestAnimationFrame(() => command.run());
  }, [close]);

  useEffect(() => {
    const onOpen = () => {
      returnFocus.current = document.activeElement as HTMLElement | null;
      setOpen(true);
    };
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (open) close();
        else onOpen();
      }
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener(OPEN_EVENT, onOpen);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, close]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  const onInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        setActiveIndex((i) => (filtered.length ? (i + 1) % filtered.length : 0));
        break;
      case 'ArrowUp':
        event.preventDefault();
        setActiveIndex((i) => (filtered.length ? (i - 1 + filtered.length) % filtered.length : 0));
        break;
      case 'Enter':
        event.preventDefault();
        run(filtered[activeIndex]);
        break;
      case 'Escape':
        event.preventDefault();
        close();
        break;
      case 'Tab':
        // Single focusable control: keep focus trapped inside the dialog.
        event.preventDefault();
        break;
    }
  };

  let lastGroup = '';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="palette-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0.01 : 0.15 }}
          onMouseDown={close}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            className="palette hud-frame"
            initial={{ opacity: 0, y: reduced ? 0 : -12, scale: reduced ? 1 : 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: reduced ? 0 : -8, scale: reduced ? 1 : 0.98 }}
            transition={{ duration: reduced ? 0.01 : 0.18, ease: 'easeOut' }}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="palette__search">
              <Search size={16} aria-hidden="true" className="text-[var(--text-faint)]" />
              <input
                ref={inputRef}
                role="combobox"
                aria-expanded="true"
                aria-controls="palette-list"
                aria-activedescendant={filtered[activeIndex] ? `palette-${filtered[activeIndex].id}` : undefined}
                aria-autocomplete="list"
                aria-label="Search commands"
                placeholder="Where to, pilot?"
                value={query}
                onChange={(event) => { setQuery(event.target.value); setActiveIndex(0); }}
                onKeyDown={onInputKeyDown}
                className="palette__input"
                spellCheck={false}
                autoComplete="off"
              />
              <kbd className="palette__esc">Esc</kbd>
            </div>
            <ul id="palette-list" ref={listRef} role="listbox" aria-label="Commands" className="palette__list">
              {filtered.length === 0 && (
                <li className="palette__empty" role="option" aria-selected="false" aria-disabled="true">
                  <Sparkles size={16} aria-hidden="true" /> No matches in this galaxy.
                </li>
              )}
              {filtered.map((command, index) => {
                const showGroup = command.group !== lastGroup;
                lastGroup = command.group;
                const active = index === activeIndex;
                return (
                  <li key={command.id} role="presentation">
                    {showGroup && <p className="palette__group" aria-hidden="true">{command.group}</p>}
                    <div
                      id={`palette-${command.id}`}
                      data-index={index}
                      role="option"
                      aria-selected={active}
                      className={`palette__item ${active ? 'is-active' : ''}`}
                      onMouseMove={() => setActiveIndex(index)}
                      onClick={() => run(command)}
                    >
                      <span className="palette__icon" aria-hidden="true">{command.icon}</span>
                      <span className="flex-1">{command.label}</span>
                      {active && <CornerDownLeft size={14} aria-hidden="true" className="text-[var(--text-faint)]" />}
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="palette__footer" aria-hidden="true">
              <span><kbd>↑</kbd><kbd>↓</kbd> move</span>
              <span><kbd>↵</kbd> select</span>
              <span><kbd>Esc</kbd> close</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default CommandPalette;
