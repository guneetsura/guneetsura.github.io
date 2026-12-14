import { Bitcount_Prop_Single, Ubuntu } from 'next/font/google';
import './globals.css';
import type { Metadata, Viewport } from 'next';

const siteUrl = 'https://guneetsura.github.io';
const ubuntu = Ubuntu({ subsets: ['latin'], variable: '--font-ubuntu', weight: ['400', '500', '700'], display: 'swap' });
// Self-hosted at build time: no render-blocking third-party stylesheet in <head>.
const bitcount = Bitcount_Prop_Single({ subsets: ['latin'], variable: '--font-signal', weight: '400', display: 'swap', preload: false, adjustFontFallback: false });

// viewport-fit=cover: the fixed header, back-to-top button and footer pad themselves with env(safe-area-inset-*).
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#07080C',
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Guneet Sura | Frontend Software Engineer',
    template: '%s | Guneet Sura',
  },
  description:
    'Portfolio of Guneet Sura, a frontend-focused software engineer building production web applications with React, Next.js, TypeScript, and modern web technologies.',
  keywords: ['Guneet Sura', 'Frontend Software Engineer', 'React Developer', 'Next.js Developer', 'TypeScript Engineer', 'Mumbai Software Engineer', 'Web Developer Portfolio'],
  authors: [{ name: 'Guneet Sura', url: siteUrl }],
  creator: 'Guneet Sura',
  publisher: 'Guneet Sura',
  alternates: { canonical: siteUrl },
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: siteUrl,
    siteName: 'Guneet Sura',
    title: 'Guneet Sura | Frontend Software Engineer',
    description: 'Production web applications, interfaces, and engineering work by Guneet Sura.',
  },
  // og:image / twitter:image come from app/opengraph-image.tsx (generated at build).
  twitter: {
    card: 'summary_large_image',
    title: 'Guneet Sura | Frontend Software Engineer',
    description: 'Production web applications, interfaces, and engineering work by Guneet Sura.',
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${ubuntu.variable} ${bitcount.variable}`}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
