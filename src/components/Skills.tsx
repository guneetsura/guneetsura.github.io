'use client';

import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Bot, Layers, LayoutTemplate, Server } from 'lucide-react';
import { getSkills } from '@/lib/data-provider';
import { portfolioData } from '@/lib/data';
import { SkillGroup } from '@/lib/types';
import SectionHeader from './SectionHeader';

const ICONS: Record<string, React.ReactNode> = {
  Frontend: <LayoutTemplate size={18} aria-hidden="true" />,
  Backend: <Server size={18} aria-hidden="true" />,
  'Tools & Platforms': <Layers size={18} aria-hidden="true" />,
  'AI-Assisted Development': <Bot size={18} aria-hidden="true" />,
};

/**
 * Every category is visible at once in a crosshair matrix — recruiters scan
 * rather than click, so nothing important hides behind a tab.
 */
const Skills: React.FC = () => {
  const [skills, setSkills] = useState<SkillGroup[]>(portfolioData.skills);
  const reduced = Boolean(useReducedMotion());

  useEffect(() => { getSkills().then(setSkills).catch(() => {}); }, []);

  return (
    <section id="skills" aria-labelledby="skills-title" className="section">
      <SectionHeader episode="IV" label="Skills" title="What I work with" titleId="skills-title" />
      <div className="skills-matrix">
        {skills.map((group, index) => (
          <motion.div
            key={group.category}
            initial={{ opacity: 0, y: reduced ? 0 : 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: reduced ? 0.01 : 0.5, delay: reduced ? 0 : index * 0.06, ease: 'easeOut' }}
            className="skills-cell"
          >
            <h3 className="flex items-center gap-3 text-base font-medium text-[var(--text)]">
              <span className="icon-badge">{ICONS[group.category] ?? <Layers size={18} aria-hidden="true" />}</span>
              {group.category}
              <span className="ml-auto font-mono text-xs text-[var(--text-faint)]">{String(group.items.length).padStart(2, '0')}</span>
            </h3>
            <ul className="mt-5 flex flex-wrap gap-2" aria-label={`${group.category} skills`}>
              {group.items.map((item) => <li key={item} className="skill-chip">{item}</li>)}
            </ul>
          </motion.div>
        ))}
      </div>
    </section>
  );
};

export default Skills;
