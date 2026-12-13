'use client';

import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, Trophy } from 'lucide-react';
import { getProjects } from '@/lib/data-provider';
import { portfolioData } from '@/lib/data';
import { ProjectItem } from '@/lib/types';
import SectionHeader from './SectionHeader';

const Github: React.FC<{ size?: number }> = ({ size = 20 }) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" /><path d="M9 18c-4.51 2-5-2-7-2" /></svg>;

const hasLink = (url?: string): url is string => Boolean(url && url !== '#');

/** Tracks the pointer inside a card and exposes it as CSS vars for the spotlight glow. */
const trackPointer = (event: React.PointerEvent<HTMLElement>) => {
  if (event.pointerType !== 'mouse') return;
  const rect = event.currentTarget.getBoundingClientRect();
  event.currentTarget.style.setProperty('--mx', `${event.clientX - rect.left}px`);
  event.currentTarget.style.setProperty('--my', `${event.clientY - rect.top}px`);
};

const ProjectCard: React.FC<{ project: ProjectItem; index: number; lead: boolean }> = ({ project, index, lead }) => {
  const reduced = Boolean(useReducedMotion());
  const primaryUrl = hasLink(project.live) ? project.live : hasLink(project.github) ? project.github : undefined;
  const titleId = `project-${project.id}-title`;

  return (
    <motion.article
      aria-labelledby={titleId}
      initial={{ opacity: 0, y: reduced ? 0 : 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: reduced ? 0.01 : 0.55, delay: reduced ? 0 : (index % 2) * 0.06, ease: 'easeOut' }}
      onPointerMove={trackPointer}
      className={`project-card group ${lead ? 'project-card--lead lg:col-span-2' : ''}`}
    >
      <div className={lead ? 'lg:grid lg:grid-cols-[1.3fr_1fr] lg:gap-10' : ''}>
        <div className="flex flex-col">
          <div className="flex items-center justify-between gap-3 mb-4">
            <span className="project-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
            {project.award ? (
              <span className="badge badge--accent"><Trophy size={13} aria-hidden="true" />{project.award}</span>
            ) : project.context ? (
              <span className="badge">{project.context}</span>
            ) : null}
          </div>
          <h3 id={titleId} className={`font-display font-medium text-[var(--text)] ${lead ? 'text-2xl sm:text-3xl' : 'text-xl'}`}>
            {primaryUrl ? (
              <a href={primaryUrl} target="_blank" rel="noopener noreferrer" className="project-card__link">
                {project.title}
                <ArrowUpRight size={lead ? 22 : 18} aria-hidden="true" className="project-card__arrow" />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ) : project.title}
          </h3>
          <p className="mt-3 text-sm sm:text-[0.95rem] text-[var(--text-muted)] leading-relaxed">{project.description}</p>
        </div>

        <div className={`flex flex-col ${lead ? 'mt-6 lg:mt-0 lg:justify-end' : 'mt-5 flex-grow justify-end'}`}>
          <ul className="flex flex-wrap gap-2" aria-label="Technologies">
            {project.technologies.map((tech) => <li key={tech} className="chip">{tech}</li>)}
          </ul>
          {(hasLink(project.github) || hasLink(project.live)) && (
            <div className="relative z-10 flex gap-5 mt-5 pt-4 border-t border-[var(--border)]">
              {hasLink(project.live) && (
                <a href={project.live} target="_blank" rel="noopener noreferrer" className="text-link">
                  Live site <ArrowUpRight size={15} aria-hidden="true" /><span className="sr-only"> for {project.title} (opens in a new tab)</span>
                </a>
              )}
              {hasLink(project.github) && (
                <a href={project.github} target="_blank" rel="noopener noreferrer" className="text-link">
                  <Github size={15} /> Source<span className="sr-only"> for {project.title} (opens in a new tab)</span>
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </motion.article>
  );
};

const Projects: React.FC = () => {
  const [projects, setProjects] = useState<ProjectItem[]>(portfolioData.projects);
  useEffect(() => { getProjects().then(setProjects).catch(() => {}); }, []);

  return (
    <section id="projects" aria-labelledby="projects-title" className="section">
      <SectionHeader
        episode="III"
        label="Projects"
        title="Built for the real world"
        titleId="projects-title"
        intro="Production client work, a national hackathon win, and dashboards built to stay fast under real data."
      />
      <div className="grid lg:grid-cols-2 gap-5">
        {projects.map((project, index) => (
          <ProjectCard key={project.id} project={project} index={index} lead={index === 0} />
        ))}
      </div>
      <p className="mt-10">
        <a href="https://github.com/guneetsura" target="_blank" rel="noopener noreferrer" className="text-link">
          <Github size={16} /> More on GitHub <ArrowUpRight size={15} aria-hidden="true" /><span className="sr-only">(opens in a new tab)</span>
        </a>
      </p>
    </section>
  );
};

export default Projects;
