import type { Metadata } from 'next';
import { SiteFooter, SiteHeader } from '@/components/site';
import { TextLink } from '@/components/ui';
import { DOCS_URL } from '@/lib/site';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-[760px] px-5 py-24 sm:px-8 sm:py-36">
        <h1 className="text-4xl font-extrabold tracking-tight sm:text-6xl">Page not found</h1>
        <p className="mt-6 text-lg leading-8 text-muted">
          Go to the <TextLink href="/">home page</TextLink>, the <TextLink href={DOCS_URL}>docs</TextLink> or{' '}
          <TextLink href="/pricing">pricing</TextLink>.
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
