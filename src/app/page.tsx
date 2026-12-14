import Navbar from '@/components/Navbar';
import Hero from '@/components/Hero';
import About from '@/components/About';
import Experience from '@/components/Experience';
import Projects from '@/components/Projects';
import Skills from '@/components/Skills';
import Contact from '@/components/Contact';
import BackToTop from '@/components/BackToTop';
import Footer from '@/components/Footer';
import Starfield from '@/components/Starfield';
import { portfolioData } from '@/lib/data';

const siteUrl = 'https://guneetsura.github.io';

const personJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: portfolioData.profile.name,
  url: siteUrl,
  jobTitle: portfolioData.profile.title,
  description: portfolioData.profile.tagline,
  address: { '@type': 'PostalAddress', addressLocality: portfolioData.profile.location, addressCountry: 'IN' },
  sameAs: [portfolioData.profile.github, portfolioData.profile.linkedin],
  alumniOf: portfolioData.education.map((edu) => ({ '@type': 'CollegeOrUniversity', name: edu.institution })),
  award: portfolioData.awards.map((award) => `${award.title} (${award.issuer}, ${award.date})`),
  knowsAbout: ['React', 'Next.js', 'TypeScript', 'JavaScript', 'Tailwind CSS', 'PostgreSQL', 'Python'],
};

const websiteJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: 'Guneet Sura',
  url: siteUrl,
  description: 'Portfolio of Guneet Sura, a frontend-focused software engineer.',
};

export default function Home() {
  return (
    <>
      <a href="#main-content" className="skip-link">Skip to content</a>
      <Starfield />
      <Navbar />
      <main id="main-content" className="relative" tabIndex={-1}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }} />
      <Hero />
      <About />
      <Experience />
      <Projects />
      {/* Writing section is parked: to enable, render <Writing /> here (src/components/Writing.tsx)
          and add { name: 'Writing', href: '#writing' } to NAV_ITEMS in Navbar.tsx. */}
      <Skills />
      <Contact />
      </main>
      <Footer />
      <BackToTop />
    </>
  );
}
