import type { Metadata } from 'next';
import { Manrope } from 'next/font/google';
import { SITE_URL } from '@/lib/site';
import './globals.css';

const manrope = Manrope({
  subsets: ['latin'],
  variable: '--font-manrope',
});

const title = 'ScroSync: Netflix, Plex and Trakt watch history in one app';
const description =
  'ScroSync is an open source app that keeps your Netflix, Prime Video, JioHotstar and YouTube history in one library, in sync with Plex, Jellyfin and Trakt.';

export const metadata: Metadata = {
  metadataBase: SITE_URL ? new URL(SITE_URL) : undefined,
  title: { default: title, template: '%s | ScroSync' },
  description,
  // './' is the address of each page. Without a title here, every page shares its own title and description.
  alternates: { canonical: './' },
  openGraph: { type: 'website', siteName: 'ScroSync', url: './' },
  twitter: { card: 'summary_large_image' },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={manrope.variable}>
      <body className="min-h-screen bg-bg font-sans text-text antialiased">{children}</body>
    </html>
  );
}
