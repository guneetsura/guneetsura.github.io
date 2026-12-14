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
 * saber-style divider that ignites (scaleX, transform-only) as it scrolls into view.
 * Motion is CSS-only (`.reveal`, `.saber-divider` view timelines), so headings
 * are visible in the static HTML even if JavaScript never runs.
 */
const SectionHeader: React.FC<SectionHeaderProps> = ({ episode, label, title, intro, titleId }) => {
  return (
    <header className="reveal mb-12 sm:mb-16">
      <p className="episode-kicker">
        <span className="episode-kicker__ep">Episode {episode}</span>
        <span aria-hidden="true" className="episode-kicker__sep" />
        <span>{label}</span>
      </p>
      <h2 id={titleId} className="section-title">{title}</h2>
      <div aria-hidden="true" className="saber-divider" />
      {intro && <p className="section-intro">{intro}</p>}
    </header>
  );
};

export default SectionHeader;
