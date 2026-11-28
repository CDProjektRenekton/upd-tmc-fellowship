import type { Metadata, Viewport } from 'next';
import { Cormorant_Garamond, Great_Vibes, Montserrat } from 'next/font/google';
import { EVENT } from '@/lib/config';
import './globals.css';

// Display: a high-contrast Garamond for headings and numerals. Body: Montserrat, the geometric sans
// of the pubmat's date and audience lines. Accent: a formal script for small flourishes (the big
// "fellowship" is the pubmat's own lettering, drawn as vector art).
const display = Cormorant_Garamond({ subsets: ['latin', 'latin-ext'], weight: ['400', '500', '600', '700'], style: ['normal', 'italic'], variable: '--font-display', display: 'swap' });
const body = Montserrat({ subsets: ['latin', 'latin-ext'], weight: ['300', '400', '500', '600', '700', '800'], style: ['normal', 'italic'], variable: '--font-body', display: 'swap' });
const script = Great_Vibes({ subsets: ['latin'], weight: '400', variable: '--font-script', display: 'swap' });

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000');

const description = `${EVENT.tagline} RSVP for the ${EVENT.name} — ${EVENT.weekday}, ${EVENT.dateLong}, ${EVENT.time}. For students, alumni, faculty and staff.`;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: `RSVP · ${EVENT.name} 2026`,
  description,
  icons: { icon: '/icon-192.png', apple: '/apple-icon.png' },
  openGraph: {
    title: `You're invited: ${EVENT.name}`,
    description,
    images: [{ url: '/og.jpg', width: 1200, height: 630, alt: `${EVENT.name} — come together, catch up, and come home` }],
  },
  twitter: { card: 'summary_large_image', images: ['/og.jpg'] },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#2a040b',
  colorScheme: 'dark',
};

// Hide the opening curtain before the first paint for anyone who has already seen it this visit,
// or who prefers less motion (the Splash component makes the same decision once it loads).
const splashGate = `try{if(sessionStorage.getItem('tmc-fellowship-splash')==='1'||matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('no-splash')}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${script.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: splashGate }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
