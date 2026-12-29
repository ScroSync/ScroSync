import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

export const dynamic = 'force-static';

export default function robots(): MetadataRoute.Robots {
  // The docs are a second build on the same domain, with their own sitemap (apps/docs/app/docs/sitemap.ts).
  return { rules: { userAgent: '*', allow: '/' }, sitemap: [`${SITE_URL}/sitemap.xml`, `${SITE_URL}/docs/sitemap.xml`] };
}
