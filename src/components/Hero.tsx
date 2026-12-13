'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, useScroll, useSpring, useTransform, useReducedMotion } from 'framer-motion';
import { ArrowDown, ArrowRight } from 'lucide-react';
import { getProfile } from '@/lib/data-provider';
import { portfolioData } from '@/lib/data';
import { Profile } from '@/lib/types';

const Github: React.FC<{ size?: number }> = ({ size = 20 }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" /><path d="M9 18c-4.51 2-5-2-7-2" /></svg>;
const Linkedin: React.FC<{ size?: number }> = ({ size = 20 }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" /><rect width="4" height="12" x="2" y="9" /><circle cx="4" cy="4" r="2" /></svg>;

const fadeUp = {
  hidden: { opacity: 0, y: 22 },
  visible: (custom: { delay: number; reduced: boolean }) => ({
    opacity: 1,
    y: 0,
    transition: { duration: custom.reduced ? 0.01 : 0.7, delay: custom.reduced ? 0 : custom.delay, ease: 'easeOut' as const },
  }),
};

/* Original delta-wing starfighter (top-down, facing right). Hand-drawn for this site —
   not based on any franchise ship design. */
const Starfighter: React.FC = () => (
  <svg className="flash-runner" viewBox="0 0 220 140" aria-hidden="true">
    <defs>
      <linearGradient id="sf-hull" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#F4F1E8" /><stop offset="0.5" stopColor="#C9C6BD" /><stop offset="1" stopColor="#7E7B74" />
      </linearGradient>
      <linearGradient id="sf-wing" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#8C8980" /><stop offset="1" stopColor="#D9D6CC" />
      </linearGradient>
      <radialGradient id="sf-exhaust" cx="1" cy="0.5" r="1">
        <stop offset="0" stopColor="#FFF6DA" /><stop offset="0.35" stopColor="var(--accent)" /><stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="sf-canopy" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="var(--accent-2)" /><stop offset="1" stopColor="#0B0C10" />
      </linearGradient>
    </defs>

    {/* Engine plumes (flicker in CSS) */}
    <g className="sf-exhaust">
      <ellipse cx="22" cy="58" rx="22" ry="5" fill="url(#sf-exhaust)" />
      <ellipse cx="22" cy="82" rx="22" ry="5" fill="url(#sf-exhaust)" />
    </g>

    {/* Delta wings with amber markings */}
    <path d="M128 60 L80 14 L62 14 L70 58 Z" fill="url(#sf-wing)" />
    <path d="M128 80 L80 126 L62 126 L70 82 Z" fill="url(#sf-wing)" />
    <path d="M78 20 L68 20 L71 34 L90 34 Z" fill="var(--accent)" opacity="0.9" />
    <path d="M78 120 L68 120 L71 106 L90 106 Z" fill="var(--accent)" opacity="0.9" />
    <path d="M62 14 L96 14 L100 17 L64 18 Z" fill="#B6B3AA" />
    <path d="M62 126 L96 126 L100 123 L64 122 Z" fill="#B6B3AA" />

    {/* Twin engines */}
    <rect x="38" y="52" width="34" height="12" rx="3" fill="#9E9B92" />
    <rect x="38" y="76" width="34" height="12" rx="3" fill="#9E9B92" />
    <rect x="38" y="54" width="5" height="8" rx="1" fill="var(--accent)" />
    <rect x="38" y="78" width="5" height="8" rx="1" fill="var(--accent)" />

    {/* Fuselage, panel lines, nose stripe */}
    <path d="M206 70 C190 64 168 59 150 58 L70 56 C60 56 54 60 54 70 C54 80 60 84 70 84 L150 82 C168 81 190 76 206 70 Z" fill="url(#sf-hull)" />
    <path d="M70 70 L190 70" stroke="rgba(11,12,16,0.25)" strokeWidth="1" />
    <path d="M96 57 L96 83 M118 58 L118 82" stroke="rgba(11,12,16,0.22)" strokeWidth="1" />
    <path d="M170 64 L196 69" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />

    {/* Canopy */}
    <path d="M134 70 C134 63 142 61 154 62 C164 63 170 66 170 70 C170 74 164 77 154 78 C142 79 134 77 134 70 Z" fill="url(#sf-canopy)" />
    <path d="M142 66 C148 64 156 64 162 66" stroke="rgba(255,255,255,0.6)" strokeWidth="1.2" fill="none" strokeLinecap="round" />
  </svg>
);

const stats: { label: string; value: string }[] = [
  { label: 'Internships', value: String(portfolioData.experiences.length) },
  { label: 'Production apps shipped', value: '3+' },
  { label: 'KAVACH 2023', value: 'National winner' },
  { label: 'B.Tech CGPA', value: '8.97' },
];

const Hero: React.FC = () => {
  const [profile, setProfile] = useState<Profile>(portfolioData.profile);
  const reducedMotion = useReducedMotion();
  const reduced = Boolean(reducedMotion);

  const heroRef = useRef<HTMLElement>(null);

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });

  const springProgress = useSpring(scrollYProgress, { stiffness: 260, damping: 28, mass: 0.4 });
  const activeProgress = reduced ? scrollYProgress : springProgress;
  // As you scroll, the fighter drifts off: up, to the right, smaller and fainter.
  const driftX = useTransform(activeProgress, [0, 1], ['0vw', '38vw']);
  const driftY = useTransform(activeProgress, [0, 1], ['0vh', '-28vh']);
  const driftScale = useTransform(activeProgress, [0, 1], [1, 0.45]);
  const driftRotate = useTransform(activeProgress, [0, 1], [0, -14]);
  const driftOpacity = useTransform(activeProgress, [0, 0.7, 1], [1, 0.6, 0]);

  useEffect(() => { getProfile().then(setProfile).catch(() => {}); }, []);

  const reveal = (delay: number) => ({ delay, reduced });

  return <section id="home" ref={heroRef} aria-label="Introduction" className="hero-shell relative min-h-[100svh] flex items-start lg:items-center overflow-hidden">
    {/* Electrical ignition + running speedster composition */}
    <div className="flash-stage" aria-hidden="true">
      {!reduced && (
        <svg className="hero-lightning" viewBox="0 0 60 160">
          <motion.path
            d="M30 0 L18 52 L29 50 L15 104 L27 99 L13 160"
            fill="none"
            stroke="var(--accent)"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity="0.45"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: [0, 0.9, 0.4, 0] }}
            transition={{ duration: 1.3, times: [0, 0.18, 0.45, 1], ease: 'easeInOut' }}
          />
          <motion.path
            d="M30 0 L18 52 L29 50 L15 104 L27 99 L13 160"
            fill="none"
            stroke="var(--text)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: [0, 1, 0.5, 0] }}
            transition={{ duration: 1.3, times: [0, 0.18, 0.45, 1], ease: 'easeInOut' }}
          />
        </svg>
      )}

      <motion.div className="flash-scroll" style={{ x: driftX, y: driftY }}>
        <motion.div
          className="flash-run"
          initial={{ x: reduced ? '0vw' : '-48vw' }}
          animate={{ x: reduced ? '0vw' : '0vw' }}
          transition={{ duration: reduced ? 0 : 1.15, delay: reduced ? 0 : 0.42, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="flash-figure">
            <motion.div className="flash-drift" style={{ scale: driftScale, rotate: driftRotate, opacity: driftOpacity }}>
            <span className="flash-trail" />
            <motion.div
              className="flash-pulse"
              animate={reduced ? { y: 0, rotate: 0 } : { y: [0, -8, 0, 6, 0], rotate: [0, -1.5, 0, 1, 0] }}
              transition={{ duration: 6, repeat: reduced ? 0 : Infinity, ease: 'easeInOut' }}
            >
              <Starfighter />
            </motion.div>
            </motion.div>
          </div>
        </motion.div>
      </motion.div>
    </div>

    {!reduced && <div className="hero-ignition" aria-hidden="true" />}

    <div className="hero-grid relative z-10 w-full grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 section !pt-28 !pb-44 sm:!pb-48 lg:!py-0">
      <div className="hero-content max-w-xl">
        <motion.p custom={reveal(0)} initial="hidden" animate="visible" variants={fadeUp} className="status-pill">
          <span className="status-pill__dot" aria-hidden="true" />
          <span className="font-signal text-[11px] tracking-[0.18em] uppercase">{profile.status ?? 'Available for work'}</span>
        </motion.p>
        <motion.h1 custom={reveal(0.1)} initial="hidden" animate="visible" variants={fadeUp} className="hero-name">{profile.name}</motion.h1>
        <motion.p custom={reveal(0.2)} initial="hidden" animate="visible" variants={fadeUp} className="mt-3 text-xl sm:text-2xl text-[var(--text-muted)]">{profile.title}</motion.p>
        <motion.p custom={reveal(0.3)} initial="hidden" animate="visible" variants={fadeUp} className="mt-5 text-base sm:text-lg text-[var(--text-muted)] leading-relaxed max-w-lg">{profile.tagline}</motion.p>
        <motion.div custom={reveal(0.4)} initial="hidden" animate="visible" variants={fadeUp} className="mt-8 flex flex-wrap items-center gap-3">
          <a href="#projects" className="btn-primary">View my work <ArrowRight size={16} aria-hidden="true" /></a>
          <a href="#contact" className="btn-secondary">Get in touch</a>
          <span className="flex items-center gap-1 ml-1">
            <a href={profile.github} target="_blank" rel="noopener noreferrer" className="icon-link" aria-label="GitHub (opens in a new tab)"><Github size={20} /></a>
            <a href={profile.linkedin} target="_blank" rel="noopener noreferrer" className="icon-link" aria-label="LinkedIn (opens in a new tab)"><Linkedin size={20} /></a>
          </span>
        </motion.div>
        <motion.dl custom={reveal(0.5)} initial="hidden" animate="visible" variants={fadeUp} className="hero-stats">
          {stats.map((stat) => (
            <div key={stat.label} className="hero-stat">
              <dt className="hero-stat__label">{stat.label}</dt>
              <dd className="hero-stat__value">{stat.value}</dd>
            </div>
          ))}
        </motion.dl>
      </div>
      <div className="hero-visual" aria-hidden="true">
        <div className="hud-frame hero-hud">
          <span className="hero-hud__readout hero-hud__readout--tl">VELOCITY · MACH 3.2</span>
          <span className="hero-hud__readout hero-hud__readout--br">SECTOR · MUMBAI, IN</span>
        </div>
      </div>
    </div>
    <motion.a href="#about" initial={{ opacity: 0, y: reducedMotion ? 0 : 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reducedMotion ? 0 : 1.1, duration: reducedMotion ? 0.01 : 0.6 }} className="hero-scroll-cue hidden lg:flex absolute bottom-8 left-1/2 -translate-x-1/2 text-[var(--text-faint)] hover:text-[var(--text)] transition-colors" aria-label="Scroll to About">
      <span className="font-signal text-[10px] tracking-[0.2em]" aria-hidden="true">ENGAGE HYPERDRIVE</span><ArrowDown size={18} aria-hidden="true" className={reducedMotion ? '' : 'animate-bounce'} />
    </motion.a>
    <div className="hero-bridge" aria-hidden="true" />
  </section>;
};

export default Hero;
