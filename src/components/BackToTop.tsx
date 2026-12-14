'use client';

import { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';

/**
 * Floating "back to top" button: appears after ~70% of a viewport of scroll,
 * 44px touch target, offset by the safe-area insets (notch / home indicator).
 */
const BackToTop: React.FC = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => setVisible(window.scrollY > window.innerHeight * 0.7);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };

  return <button type="button" onClick={scrollToTop} aria-label="Back to top" title="Back to top" style={{ bottom: 'calc(1.25rem + env(safe-area-inset-bottom, 0px))', right: 'calc(1.25rem + env(safe-area-inset-right, 0px))' }} className={`fixed z-40 card inline-flex h-11 w-11 items-center justify-center text-[var(--accent)] shadow-lg shadow-black/20 transition-all duration-300 hover:-translate-y-1 hover:border-[var(--accent)] ${visible ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0'}`}>
    <ArrowUp size={18} aria-hidden="true" />
  </button>;
};

export default BackToTop;
