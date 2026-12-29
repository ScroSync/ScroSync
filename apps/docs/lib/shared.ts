import { createGetUrl } from 'fumadocs-core/source';

export const appName = 'ScroSync Docs';
/** The public origin, for absolute links. */
export const origin = (process.env.NEXT_PUBLIC_DOCS_ORIGIN || 'http://localhost:3000').replace(/\/+$/, '');
export const docsRoute = '/docs';
export const docsImageRoute = '/og/docs';

export const gitConfig = {
  user: 'scrosync',
  repo: 'scrosync',
  branch: 'main',
};

const getImageUrl = createGetUrl(docsImageRoute);

export function getPageImageUrl(page: { slugs: string[]; locale?: string }) {
  const segments = [...page.slugs, 'image.png'];

  return { segments, url: getImageUrl(segments, page.locale) };
}
