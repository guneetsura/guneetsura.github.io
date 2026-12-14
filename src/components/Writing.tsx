'use client';

import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { getWriting } from '@/lib/data-provider';
import { portfolioData } from '@/lib/data';
import { WritingItem } from '@/lib/types';
import SectionHeader from './SectionHeader';

const SUBSTACK_URL = 'https://guneetsura.substack.com';

/**
 * Writing section — currently parked (not rendered in page.tsx).
 * When enabling it, render it between Projects and Skills, add it to the
 * navbar, and renumber the `episode` props of the sections that follow.
 * Uses CSS `.reveal` so the content never depends on JavaScript to be visible.
 */
const Writing: React.FC = () => {
  const [writing, setWriting] = useState<WritingItem[]>(portfolioData.writing);

  useEffect(() => {
    getWriting().then(setWriting).catch(() => {});
  }, []);

  return (
    <section id="writing" aria-labelledby="writing-title" className="section">
      <SectionHeader episode="IV" label="Writing" title="Thoughts & perspectives" titleId="writing-title" />
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
        {writing.map((item) => (
          <article key={item.id} className="reveal card p-6 flex flex-col group h-full">
            <h3 className="text-xl font-medium text-[var(--text)] mb-3 group-hover:text-[var(--accent)] transition-colors line-clamp-2">
              {item.title}
            </h3>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed mb-6 flex-grow">{item.excerpt}</p>
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 min-h-11 text-sm text-[var(--accent)] hover:text-[var(--text)] transition-colors mt-auto w-fit"
            >
              Read article <ArrowRight size={14} aria-hidden="true" className="group-hover:translate-x-1 transition-transform" />
              <span className="sr-only"> {item.title} (opens in a new tab)</span>
            </a>
          </article>
        ))}
      </div>
      <div className="reveal flex justify-center">
        <a href={SUBSTACK_URL} target="_blank" rel="noopener noreferrer" className="btn-secondary">
          Read more on Substack <ArrowRight size={15} aria-hidden="true" />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      </div>
    </section>
  );
};

export default Writing;
