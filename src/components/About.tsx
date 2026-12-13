'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Code2, ExternalLink, Feather, Flame, GraduationCap, Trophy } from 'lucide-react';
import { getAwards, getEducation, getProfile } from '@/lib/data-provider';
import { portfolioData } from '@/lib/data';
import { Award, Education, Profile } from '@/lib/types';
import SectionHeader from './SectionHeader';

const SUBSTACK_URL = 'https://guneetsura.substack.com';

type Mode = 'engineer' | 'creator';
const MODES: { id: Mode; label: string; icon: React.ReactNode }[] = [
  { id: 'engineer', label: 'Engineer mode', icon: <Code2 size={15} aria-hidden="true" /> },
  { id: 'creator', label: 'Creator mode', icon: <Feather size={15} aria-hidden="true" /> },
];

/** Accessible two-tab switch (roving tabindex, arrow keys), styled as a HUD toggle. */
const ModeToggle: React.FC<{ mode: Mode; onChange: (mode: Mode) => void }> = ({ mode, onChange }) => {
  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const index = MODES.findIndex((m) => m.id === mode);
    const nextIndex =
      event.key === 'Home' ? 0 : event.key === 'End' ? MODES.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + MODES.length) % MODES.length;
    onChange(MODES[nextIndex].id);
    document.getElementById(`about-tab-${MODES[nextIndex].id}`)?.focus();
  };

  return (
    <div role="tablist" aria-label="About mode" className="mode-toggle" onKeyDown={onKeyDown}>
      {MODES.map((m) => {
        const selected = m.id === mode;
        return (
          <button
            key={m.id}
            id={`about-tab-${m.id}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={`about-panel-${m.id}`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(m.id)}
            className={`mode-toggle__btn ${selected ? 'is-active' : ''}`}
          >
            {selected && <motion.span layoutId="mode-pill" className="mode-toggle__pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
            <span className="relative flex items-center gap-2">{m.icon}{m.label}</span>
          </button>
        );
      })}
    </div>
  );
};

const About: React.FC = () => {
  const [mode, setMode] = useState<Mode>('engineer');
  const [profile, setProfile] = useState<Profile>(portfolioData.profile);
  const [education, setEducation] = useState<Education[]>(portfolioData.education);
  const [awards, setAwards] = useState<Award[]>(portfolioData.awards);
  const reduced = Boolean(useReducedMotion());

  useEffect(() => {
    getProfile().then(setProfile).catch(() => {});
    getEducation().then(setEducation).catch(() => {});
    getAwards().then(setAwards).catch(() => {});
  }, []);

  const reveal = (delay = 0) => ({
    initial: { opacity: 0, y: reduced ? 0 : 16 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.25 },
    transition: { duration: reduced ? 0.01 : 0.6, delay: reduced ? 0 : delay, ease: 'easeOut' as const },
  });

  return (
    <section id="about" aria-labelledby="about-title" className="section">
      <SectionHeader episode="I" label="About" title="A little more context" titleId="about-title" />

      <div className="grid lg:grid-cols-5 gap-10 lg:gap-14">
        <motion.div {...reveal()} className="lg:col-span-3">
          <ModeToggle mode={mode} onChange={setMode} />
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={mode}
              id={`about-panel-${mode}`}
              role="tabpanel"
              aria-labelledby={`about-tab-${mode}`}
              tabIndex={0}
              initial={{ opacity: 0, y: reduced ? 0 : 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: reduced ? 0 : -8 }}
              transition={{ duration: reduced ? 0.01 : 0.25 }}
              className="mt-6 space-y-5 text-[var(--text-muted)] leading-relaxed text-[1.0625rem] rounded-lg"
            >
              {mode === 'engineer' ? (
                <>
                  <p>
                    I&apos;m a frontend-focused engineer who enjoys the part of the job where a product
                    starts <em className="text-[var(--text)] not-italic">feeling</em> good to use — the loading states, the
                    transitions, the small details most people won&apos;t consciously notice but will feel.
                  </p>
                  <p>
                    Most recently at <span className="text-[var(--text)]">Ad2connect</span>, I shipped
                    client sites and a production HRMS end to end — from a Next.js frontend down to Python services syncing
                    biometric attendance on Oracle Cloud. Before that, I won a national hackathon (KAVACH 2023) building a
                    dark web threat-intelligence platform.
                  </p>
                  <p>
                    These days I&apos;m cooking on my own — building, shipping and sharpening the craft, with an eye
                    out for the right team to build with next.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    Off the clock I write and take photographs. My Substack is where short personal essays, poetry and
                    photography end up — the same instinct for clarity I bring to interfaces, pointed somewhere else.
                  </p>
                  <p>
                    The rest of the time I&apos;m deep in a car spec sheet, catching up on Star Wars, or rewatching Flash
                    episodes for the tenth time. An obsession with speed translates surprisingly well into caring about
                    page load times.
                  </p>
                  <a href={SUBSTACK_URL} target="_blank" rel="noopener noreferrer" className="btn-secondary w-fit">
                    Read on Substack <ExternalLink size={15} aria-hidden="true" />
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </motion.div>

        <div className="lg:col-span-2 grid gap-4 content-start">
          {profile.statusDetail && (
            <motion.div {...reveal(0.05)} className="card hud-frame p-5 now-card">
              <div className="flex items-start gap-3">
                <span className="icon-badge" aria-hidden="true"><Flame size={16} /></span>
                <div>
                  <p className="card-kicker">Now</p>
                  <p className="text-sm text-[var(--text)] font-medium mt-1">{profile.status}</p>
                  <p className="text-sm text-[var(--text-muted)] mt-1 leading-relaxed">{profile.statusDetail}</p>
                </div>
              </div>
            </motion.div>
          )}

          {education.map((edu, i) => (
            <motion.div key={edu.institution} {...reveal(0.1 + i * 0.05)} className="card p-5">
              <div className="flex items-start gap-3">
                <span className="icon-badge" aria-hidden="true"><GraduationCap size={16} /></span>
                <div>
                  <p className="card-kicker">Education</p>
                  <p className="text-sm text-[var(--text)] font-medium mt-1">{edu.institution}</p>
                  <p className="text-sm text-[var(--text-muted)] mt-1">{edu.degree}</p>
                  <p className="text-xs text-[var(--text-faint)] mt-2 font-mono">
                    {edu.period}{edu.detail ? ` · ${edu.detail}` : ''}
                  </p>
                </div>
              </div>
            </motion.div>
          ))}

          {awards.map((award, i) => (
            <motion.div key={award.title} {...reveal(0.15 + i * 0.05)} className="card p-5">
              <div className="flex items-start gap-3">
                <span className="icon-badge" aria-hidden="true"><Trophy size={16} /></span>
                <div>
                  <p className="card-kicker">Award</p>
                  <p className="text-sm text-[var(--text)] font-medium mt-1">{award.title}</p>
                  <p className="text-sm text-[var(--text-muted)] mt-1">{award.issuer}</p>
                  <p className="text-xs text-[var(--text-faint)] mt-2 font-mono">
                    {award.date}{award.detail ? ` · ${award.detail}` : ''}
                  </p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default About;
