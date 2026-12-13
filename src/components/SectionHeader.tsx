'use client';

import { motion, useReducedMotion } from 'framer-motion';

interface SectionHeaderProps {
  /** Roman-numeral episode number, e.g. "I". */
  episode: string;
  /** Short section label, e.g. "About". */
  label: string;
  title: string;
  /** Optional supporting line under the title. */
  intro?: string;
  /** id applied to the <h2>, so the section can reference it with aria-labelledby. */
  titleId: string;
}

/**
 * Shared section opener: an "Episode" kicker, the section title, and a
 * saber-style divider that ignites (scaleX, transform-only) when scrolled into view.
 */
const SectionHeader: React.FC<SectionHeaderProps> = ({ episode, label, title, intro, titleId }) => {
  const reduced = Boolean(useReducedMotion());

  return (
    <motion.header
      className="mb-12 sm:mb-16"
      initial={{ opacity: 0, y: reduced ? 0 : 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.4 }}
      transition={{ duration: reduced ? 0.01 : 0.6, ease: 'easeOut' }}
    >
      <p className="episode-kicker">
        <span className="episode-kicker__ep">Episode {episode}</span>
        <span aria-hidden="true" className="episode-kicker__sep" />
        <span>{label}</span>
      </p>
      <h2 id={titleId} className="section-title">{title}</h2>
      <motion.div
        aria-hidden="true"
        className="saber-divider"
        initial={{ scaleX: reduced ? 1 : 0 }}
        whileInView={{ scaleX: 1 }}
        viewport={{ once: true, amount: 1 }}
        transition={{ duration: reduced ? 0.01 : 0.7, delay: reduced ? 0 : 0.15, ease: [0.22, 1, 0.36, 1] }}
      />
      {intro && <p className="section-intro">{intro}</p>}
    </motion.header>
  );
};

export default SectionHeader;
