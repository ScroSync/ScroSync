import { source } from '@/lib/source';
import {
  DocsBody,
  DocsDescription,
  DocsPage,
  DocsTitle,
  MarkdownCopyButton,
  ViewOptionsPopover,
} from 'fumadocs-ui/layouts/notebook/page';
import { notFound } from 'next/navigation';
import { DocsHome } from '@/components/home';
import { JsonLd } from '@/components/json-ld';
import { getMDXComponents } from '@/components/mdx';
import type { Metadata } from 'next';
import { createRelativeLink } from 'fumadocs-ui/mdx';
import { appName, docsRoute, getPageImageUrl, gitConfig, origin } from '@/lib/shared';

export default async function Page(props: PageProps<'/docs/[[...slug]]'>) {
  const params = await props.params;
  const page = source.getPage(params.slug);
  if (!page) notFound();

  if (!params.slug) {
    return (
      <DocsPage toc={[]} full footer={{ enabled: false }}>
        <DocsHome title={page.data.title} />
      </DocsPage>
    );
  }

  const { body: MDX, toc } = await page.data.load();
  const markdownUrl = `${page.url}.md`;

  return (
    <DocsPage toc={toc} full={page.data.full}>
      <JsonLd
        data={{
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: appName, item: origin + docsRoute },
            { '@type': 'ListItem', position: 2, name: page.data.title, item: origin + page.url },
          ],
        }}
      />
      <DocsTitle>{page.data.title}</DocsTitle>
      <DocsDescription className="mb-0">{page.data.description}</DocsDescription>
      <div className="flex flex-row gap-2 items-center border-b pb-6">
        <MarkdownCopyButton markdownUrl={markdownUrl} />
        <ViewOptionsPopover
          markdownUrl={markdownUrl}
          githubUrl={`https://github.com/${gitConfig.user}/${gitConfig.repo}/blob/${gitConfig.branch}/apps/docs/content/docs/${encodeURI(page.path)}`}
        />
      </div>
      <DocsBody>
        <MDX
          components={getMDXComponents({
            // this allows you to link to other pages with relative file paths
            a: createRelativeLink(source, page),
          })}
        />
      </DocsBody>
    </DocsPage>
  );
}

export async function generateStaticParams() {
  return source.generateParams();
}

export async function generateMetadata(props: PageProps<'/docs/[[...slug]]'>): Promise<Metadata> {
  const params = await props.params;
  const page = source.getPage(params.slug);
  if (!page) notFound();

  return {
    title: params.slug ? page.data.title : { absolute: page.data.title }, // the start page is already named after the site
    description: page.data.description,
    alternates: { canonical: page.url },
    openGraph: {
      type: 'website',
      siteName: 'ScroSync',
      url: page.url,
      images: { url: getPageImageUrl(page).url, width: 1200, height: 630, alt: page.data.title },
    },
  };
}
