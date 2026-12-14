import type { MetadataRoute } from 'next';

/** Web app manifest: name, colours and icons for "Add to Home Screen" and browser UI. */
export const dynamic = 'force-static';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Guneet Sura — Frontend Software Engineer',
    short_name: 'Guneet Sura',
    description: 'Portfolio of Guneet Sura, a frontend-focused software engineer.',
    start_url: '/',
    display: 'browser',
    background_color: '#07080C',
    theme_color: '#07080C',
    icons: [
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' },
      { src: '/apple-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  };
}
