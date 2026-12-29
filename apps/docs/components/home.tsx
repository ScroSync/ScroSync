import Link from 'next/link';
import {
  ArrowRight,
  BookMarked,
  CalendarDays,
  ChartNoAxesColumn,
  Check,
  CirclePlay,
  FileDown,
  House,
  Library,
  LifeBuoy,
  type LucideIcon,
  Play,
  Plug,
  Repeat,
  Server,
  ShieldCheck,
  Smartphone,
  UserRound,
} from 'lucide-react';
import { SearchButton } from './search-button';

type Item = { title: string; text?: string; href: string; icon: LucideIcon };

const SETUP: Item[] = [
  { title: 'Create your account', text: 'Pick a privacy mode and sign in.', href: '/docs/guide/get-started', icon: UserRound },
  { title: 'Connect a streaming service', text: 'Netflix, Prime Video and four more.', href: '/docs/guide/connect-on-a-phone', icon: Smartphone },
  { title: 'Link what you already run', text: 'Plex, Jellyfin, Emby, Trakt, Stremio.', href: '/docs/guide/media-servers', icon: Repeat },
  { title: 'Import the rest', text: 'Files from Trakt, Letterboxd and IMDb.', href: '/docs/guide/import-history', icon: FileDown },
];

/** The films in public/tutorials, with the page each one belongs to. */
const FILMS = [
  { slug: 'connect-a-service', title: 'Connect a streaming service', href: '/docs/guide/connect-on-a-phone' },
  { slug: 'mark-watched', title: 'Mark an episode watched', href: '/docs/guide/mark-watched' },
  { slug: 'import-history', title: 'Import your history', href: '/docs/guide/import-history' },
  { slug: 'self-host', title: 'Run your own server', href: '/docs/self-hosting' },
];

const GROUPS: { title: string; items: Item[] }[] = [
  {
    title: 'Every day',
    items: [
      { title: 'Home and Up next', href: '/docs/guide/home', icon: House },
      { title: 'Mark watched and rate', href: '/docs/guide/mark-watched', icon: Check },
      { title: 'Library and lists', href: '/docs/guide/library-and-lists', icon: Library },
      { title: 'Calendar', href: '/docs/guide/calendar', icon: CalendarDays },
      { title: 'Stats', href: '/docs/guide/stats', icon: ChartNoAxesColumn },
    ],
  },
  {
    title: 'When you need help',
    items: [
      { title: 'Troubleshooting', href: '/docs/guide/troubleshooting', icon: LifeBuoy },
      { title: 'Fix a wrong match', href: '/docs/guide/match-review', icon: CirclePlay },
      { title: 'Choose a privacy mode', href: '/docs/guide/privacy', icon: ShieldCheck },
      { title: 'Questions people ask', href: '/docs/guide/faq', icon: BookMarked },
    ],
  },
  {
    title: 'Run and extend it',
    items: [
      { title: 'Self-host with Docker', href: '/docs/self-hosting', icon: Server },
      { title: 'Integrations in detail', href: '/docs/integrations', icon: Plug },
      { title: 'Build the browser extension', href: '/docs/browser-extension', icon: Play },
    ],
  },
];

const ring = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fd-ring';

/** The start page of the docs: jobs first, then films, then everything else. */
export function DocsHome({ title }: { title: string }) {
  return (
    <div className="not-prose pb-10">
      <h1>{title}</h1>
      <p className="mt-4 mb-7 max-w-[52ch] text-lg leading-8 text-fd-muted-foreground">
        Set it up once, then watch. Every guide here is one job, in the order you do it.
      </p>
      <SearchButton />

      <h2 className="mt-14 mb-5 text-xl font-extrabold tracking-tight">Set up ScroSync</h2>
      <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {SETUP.map((s, i) => (
          <li key={s.href}>
            <Link href={s.href} className={`group flex h-full flex-col rounded-3xl border border-fd-border p-5 transition-colors hover:border-fd-ring/50 ${ring}`} style={{ backgroundImage: 'var(--raise)' }}>
              <span className="flex items-center justify-between">
                <span className="grid size-9 place-items-center rounded-full bg-[var(--amber)] font-extrabold text-[#1a1200]">{i + 1}</span>
                <s.icon aria-hidden className="size-5 text-fd-muted-foreground transition-colors group-hover:text-fd-primary" />
              </span>
              <span className="mt-6 text-[17px] leading-6 font-bold">{s.title}</span>
              <span className="mt-1.5 text-[15px] leading-6 text-fd-muted-foreground">{s.text}</span>
            </Link>
          </li>
        ))}
      </ol>

      <h2 className="mt-14 mb-5 text-xl font-extrabold tracking-tight">Watch how it works</h2>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-6 xl:grid-cols-4">
        {FILMS.map((f) => (
          <li key={f.slug}>
            <Link href={f.href} className={`group block rounded-2xl ${ring}`}>
              <span className="relative block overflow-hidden rounded-2xl border border-fd-border bg-fd-card">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/tutorials/${f.slug}.jpg`} alt="" width={1920} height={1080} loading="lazy" className="aspect-video w-full object-cover" />
                <span className="absolute bottom-2.5 left-2.5 grid size-9 place-items-center rounded-full bg-[#f5b841] text-[#1a1200] transition-transform group-hover:scale-110 motion-reduce:transition-none">
                  <Play aria-hidden className="ms-0.5 size-4 fill-current" />
                </span>
              </span>
              <span className="mt-3 block text-[15px] leading-6 font-bold">{f.title}</span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="mt-14 grid gap-x-8 gap-y-10 md:grid-cols-3">
        {GROUPS.map((g) => (
          <section key={g.title}>
            <h2 className="mb-3 text-xl font-extrabold tracking-tight">{g.title}</h2>
            <ul className="divide-y divide-fd-border border-y border-fd-border">
              {g.items.map((it) => (
                <li key={it.href + it.title}>
                  <Link href={it.href} className={`group flex min-h-13 items-center gap-3 text-[15px] font-semibold ${ring}`}>
                    <it.icon aria-hidden className="size-[18px] text-fd-muted-foreground transition-colors group-hover:text-fd-primary" />
                    <span className="flex-1 group-hover:text-fd-primary">{it.title}</span>
                    <ArrowRight aria-hidden className="size-4 -translate-x-1 text-fd-primary opacity-0 transition group-hover:translate-x-0 group-hover:opacity-100 motion-reduce:transition-none rtl:rotate-180" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
