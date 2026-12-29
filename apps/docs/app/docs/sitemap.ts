import { execFileSync } from 'node:child_process';
import type { MetadataRoute } from 'next';
import { origin } from '@/lib/shared';
import { source } from '@/lib/source';

export const dynamic = 'force-static';

/** Contributor pages stay reachable, but searchers do not need them. */
const LEFT_OUT = ['/docs/mobile-e2e'];

/** Date of the last commit that changed the file. Needs the full Git history at build time. */
const changed = (file: string) =>
  execFileSync('git', ['log', '-1', '--format=%cI', '--', file], { encoding: 'utf8' }).trim() || undefined;

/** /docs/sitemap.xml. The landing page owns /sitemap.xml on the same domain and names both in robots.txt. */
export default function sitemap(): MetadataRoute.Sitemap {
  return source
    .getPages()
    .filter((page) => !LEFT_OUT.includes(page.url))
    .map((page) => ({ url: origin + page.url, lastModified: changed(`content/docs/${page.path}`) }));
}
