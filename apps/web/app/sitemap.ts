import { execFileSync } from 'node:child_process';
import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

export const dynamic = 'force-static';

const PAGES = {
  '': 'app/page.tsx',
  '/pricing': 'app/pricing/page.tsx',
  '/privacy': 'app/privacy/page.tsx',
  '/terms': 'app/terms/page.tsx',
  '/support': 'app/support/page.tsx',
  '/delete-account': 'app/delete-account/page.tsx',
};

/** Date of the last commit that changed the file. Needs the full Git history at build time. */
const changed = (file: string) =>
  execFileSync('git', ['log', '-1', '--format=%cI', '--', file], { encoding: 'utf8' }).trim() || undefined;

export default function sitemap(): MetadataRoute.Sitemap {
  return Object.entries(PAGES).map(([path, file]) => ({ url: `${SITE_URL}${path}`, lastModified: changed(file) }));
}
