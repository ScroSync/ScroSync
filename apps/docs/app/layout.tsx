import { Manrope } from 'next/font/google';
import { RootProvider } from 'fumadocs-ui/provider/next';
import StaticSearchDialog from '@/components/search';
import { origin } from '@/lib/shared';
import './global.css';

const manrope = Manrope({ subsets: ['latin'], variable: '--font-manrope' });

export const metadata = {
  metadataBase: new URL(origin),
  title: {
    default: 'ScroSync Docs',
    template: '%s · ScroSync Docs',
  },
  description: 'Guides for ScroSync: connect streaming services, link Plex, Jellyfin, Emby, Stremio and Trakt, or run your own server.',
};

export default function Layout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={manrope.variable} suppressHydrationWarning>
      <body className="flex min-h-screen flex-col antialiased">
        <RootProvider theme={{ defaultTheme: 'dark' }} search={{ SearchDialog: StaticSearchDialog }}>{children}</RootProvider>
      </body>
    </html>
  );
}
