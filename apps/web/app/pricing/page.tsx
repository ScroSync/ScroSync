import type { Metadata } from 'next';
import { Icon } from '@/components/icon';
import { JsonLd } from '@/components/json-ld';
import { PriceList } from '@/components/prices';
import { SiteFooter, SiteHeader } from '@/components/site';
import { ButtonLink, Faq, TextLink } from '@/components/ui';
import { PRICES, SELF_HOST_DOCS_URL, SITE_URL, SPONSORS_URL, TRIAL_URL } from '@/lib/site';

export const metadata: Metadata = {
  title: `Pricing: ${PRICES.monthly.usd} a month, or self-host free`,
  description: `ScroSync Hosted is free for 7 days, no card. Then ${PRICES.monthly.usd} (${PRICES.monthly.inr}) a month, ${PRICES.annual.usd} (${PRICES.annual.inr}) a year or ${PRICES.lifetime.usd} (${PRICES.lifetime.inr}) once. Self-hosting is free, with every feature.`,
  alternates: { canonical: '/pricing' },
};

const offer = (name: string, price: { usd: string }, billingDuration?: string) => ({
  '@type': 'Offer',
  name,
  price: price.usd.slice(1),
  priceCurrency: 'USD',
  availability: 'https://schema.org/InStock',
  url: `${SITE_URL}/pricing`,
  ...(billingDuration ? { priceSpecification: { '@type': 'UnitPriceSpecification', price: price.usd.slice(1), priceCurrency: 'USD', billingDuration } } : {}),
});

// US dollars only: Google wants one address per currency in product markup.
const PRODUCT = {
  '@type': 'Product',
  '@id': `${SITE_URL}/pricing#product`,
  name: 'ScroSync Hosted',
  description: 'Hosted watch history sync. 7 days free without a card, then monthly, yearly or one payment.',
  image: `${SITE_URL}/opengraph-image.png`,
  brand: { '@type': 'Brand', name: 'ScroSync' },
  offers: [offer('Monthly', PRICES.monthly, 'P1M'), offer('Yearly', PRICES.annual, 'P1Y'), offer('Lifetime', PRICES.lifetime)],
};

const INCLUDED = [
  'Six streaming services: Netflix, Prime Video, JioHotstar, Apple TV+, Crunchyroll, YouTube',
  'Plex, Jellyfin, Emby, Kodi and mpv',
  'Trakt and the Stremio addon',
  'SIMKL, with a free API app from your own account there',
  'One library on iPhone, Android and the web',
  'Calendar, lists, stats and ratings',
  'Hybrid and Strict E2EE privacy modes',
  'Import and export',
];

const FAQ = [
  {
    q: 'When does the trial start?',
    a: 'When you create your account. It lasts 7 days and needs no card. There is no free hosted plan after it.',
  },
  {
    q: 'What happens if I do not choose a plan?',
    a: 'Sync and connections stop. Your library stays on your device. You can still export it, choose a plan later or delete your account.',
  },
  {
    q: 'How do I cancel?',
    a: 'Open You, then Hosted plan, in the app if you paid on the web, or your App Store or Google Play subscriptions if you paid on a phone. Access continues until the end of the period you paid for.',
  },
  {
    q: 'Can I get a refund?',
    a: 'Web payments are not refunded, unless the law where you live says otherwise. Apple and Google decide refunds for purchases made on a phone.',
  },
  {
    q: 'Can I pay on my phone?',
    a: 'Yes. The iPhone and Android apps offer monthly and lifetime. The app shows the price for your country. The yearly plan is sold on the web only.',
  },
  {
    q: 'What does “for life” mean?',
    a: 'One payment, no renewal. Your account keeps hosted access for as long as we run ScroSync Hosted.',
  },
];

export default function Pricing() {
  return (
    <>
      <JsonLd data={PRODUCT} />
      <SiteHeader />
      <main>
        <section className="mx-auto max-w-[1240px] px-5 pt-16 pb-20 sm:px-8 sm:pt-24 lg:pb-28">
          <h1 className="max-w-[14ch] text-[2.75rem] leading-[1.05] font-extrabold tracking-[-0.035em] text-balance sm:text-7xl">
            One plan. Three ways to pay.
          </h1>
          <div className="mt-14 grid gap-x-20 gap-y-16 lg:grid-cols-[1.35fr_1fr]">
            <div>
              <h2 className="text-3xl font-extrabold tracking-tight">Hosted</h2>
              <p className="mt-3 mb-8 max-w-[52ch] text-lg leading-8 text-muted">
                We run the server, the database and the updates. You sign in and watch.
              </p>
              <PriceList />
              <div className="mt-8 flex flex-col gap-x-6 gap-y-4 sm:flex-row sm:items-center">
                <ButtonLink href={TRIAL_URL}>Start free trial</ButtonLink>
                <p className="text-base text-muted">7 days free, no card.</p>
              </div>
            </div>
            <div className="lg:border-l lg:border-border lg:pl-16">
              <h2 className="text-3xl font-extrabold tracking-tight">Self-hosted</h2>
              <p className="mt-3 text-lg leading-8 text-muted">
                The same app and server on your own machine. No feature is held back.
              </p>
              <p className="mt-8 text-6xl font-extrabold tracking-tight">$0</p>
              <div className="mt-8">
                <ButtonLink href={SELF_HOST_DOCS_URL} variant="outline">
                  Read the self-hosting guide
                </ButtonLink>
              </div>
              {SPONSORS_URL ? (
                <p className="mt-6 text-base leading-7 text-muted">
                  Like it? <TextLink href={SPONSORS_URL}>Sponsor the project on GitHub</TextLink>.
                </p>
              ) : null}
            </div>
          </div>
        </section>
        <section className="border-y border-white/8 bg-[#131316]">
          <div className="mx-auto grid max-w-[1240px] gap-x-20 gap-y-8 px-5 py-16 sm:px-8 lg:grid-cols-[1fr_1.9fr] lg:py-20">
            <h2 className="text-3xl font-extrabold tracking-tight">Both include</h2>
            <ul className="space-y-3.5 text-lg leading-7 text-[#c9c9cf]">
              {INCLUDED.map((x) => (
                <li key={x} className="flex gap-3.5">
                  <Icon name="check" strokeWidth={2.6} className="mt-1 text-accent" />
                  {x}
                </li>
              ))}
            </ul>
          </div>
        </section>
        <section>
          <div className="mx-auto grid max-w-[1240px] gap-x-20 gap-y-10 px-5 py-20 sm:px-8 lg:grid-cols-[1fr_1.9fr] lg:py-28">
            <h2 className="text-[2rem] leading-[1.12] font-extrabold tracking-tight sm:text-5xl">Billing questions</h2>
            <Faq items={FAQ} />
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
