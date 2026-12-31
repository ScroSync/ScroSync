import type { CSSProperties } from 'react';
import Image from 'next/image';
import copper from '@/assets/posters/copper.webp';
import harbor from '@/assets/posters/harbor.webp';
import north from '@/assets/posters/north.webp';
import orbit from '@/assets/posters/orbit.webp';
import orchard from '@/assets/posters/orchard.webp';
import paper from '@/assets/posters/paper.webp';
import quiet from '@/assets/posters/quiet.webp';
import saints from '@/assets/posters/saints.webp';
import calendar from '@/assets/shots/calendar-tall.webp';
import chromePage from '@/assets/shots/chrome-page.webp';
import chromeTabs from '@/assets/shots/chrome-tabs.webp';
import home from '@/assets/shots/home-tall.webp';
import library from '@/assets/shots/library.webp';
import showBefore from '@/assets/shots/show-before.webp';
import show from '@/assets/shots/show.webp';
import stats from '@/assets/shots/stats-tall.webp';
import still3 from '@/assets/shots/still-3.webp';
import still4 from '@/assets/shots/still-4.webp';
import still5 from '@/assets/shots/still-5.webp';
import { CopyButton } from '@/components/copy';
import { Icon, type IconName } from '@/components/icon';
import { JsonLd } from '@/components/json-ld';
import { PriceList } from '@/components/prices';
import { Shot } from '@/components/shot';
import { SiteFooter, SiteHeader } from '@/components/site';
import { ButtonLink, card, Faq, TextLink } from '@/components/ui';
import { DOCS_URL, GITHUB_URL, PRICES, SELF_HOST_DOCS_URL, SITE_URL, TRIAL_URL } from '@/lib/site';

/** What each service gives. Keep it in step with the adapters and streaming-services.mdx in the docs. */
const SERVICES = [
  { name: 'Netflix', plays: 'Full history', stopped: 'No' },
  { name: 'Prime Video', plays: 'Full history', stopped: 'No' },
  { name: 'Crunchyroll', plays: 'Full history', stopped: 'Yes' },
  { name: 'YouTube', plays: 'History page, by day', stopped: 'Yes' },
  { name: 'JioHotstar', plays: 'From the day you connect', stopped: 'Yes' },
  { name: 'Apple TV+', plays: 'From the day you connect', stopped: 'Yes' },
];

const SYNC = [
  { names: 'Plex, Jellyfin, Emby', what: 'Plays, and resume points for episodes', both: true, docs: '/guide/media-servers' },
  { names: 'Trakt, SIMKL', what: 'Plays, and resume points for episodes', both: true, docs: '/guide/trackers' },
  { names: 'Stremio', what: 'Watched and resume points. Your lists show up as catalogs.', both: true, docs: '/guide/stremio' },
  { names: 'Kodi, mpv', what: 'Plays, into ScroSync', both: false, docs: '/integrations#mpv-and-kodi' },
];

/** The people the app is for, with what it does for each of them today and the guide that gets them going. */
const PEOPLE: { who: string; what: string; icon: IconName; link: string; docs: string }[] = [
  {
    who: 'You pay for several streaming services',
    what: 'Each one only knows its own part of your week. ScroSync puts them in one Up next list, shows how far you are in every show, and opens it on the service you last used.',
    icon: 'play',
    link: 'Connect your first service',
    docs: '/guide/connect-on-a-phone',
  },
  {
    who: 'You run Plex, Jellyfin or Emby',
    what: 'Finish an episode on Netflix, and your server marks its own copy watched. Finish one at home, and ScroSync knows. It compares both sides every 15 minutes, and the latest play wins.',
    icon: 'server',
    link: 'Link your media server',
    docs: '/guide/media-servers',
  },
  {
    who: 'You keep a log on Trakt or SIMKL',
    what: 'Stop ticking off episodes by hand. Plays from your streaming services and your media server go to your tracker by themselves. What you mark over there comes back.',
    icon: 'repeat',
    link: 'Link your tracker',
    docs: '/guide/trackers',
  },
  {
    who: 'You watch from India',
    what: `JioHotstar works, next to Netflix, Prime Video and YouTube. You can pay in rupees: ${PRICES.monthly.inr} a month, ${PRICES.annual.inr} a year or ${PRICES.lifetime.inr} once. SonyLIV and ZEE5 are not supported yet.`,
    icon: 'map-pin',
    link: 'See what each service gives',
    docs: '/streaming-services#jiohotstar',
  },
  {
    who: 'You want your data on your own machine',
    what: 'Host the whole thing with Docker, with the same features as the hosted plan. Or use our server and turn on Strict E2EE, so that only your devices can read your history.',
    icon: 'lock',
    link: 'Compare the privacy modes',
    docs: '/guide/privacy',
  },
];

/** The same season, watched in two places. */
const EPISODES = [
  { name: '3. Soundings', still: still3, state: 'Watched on Apple TV+', watched: true },
  { name: '4. Fog Signal', still: still4, state: 'Watched on Plex', watched: true },
  { name: '5. The Undertow', still: still5, state: '38% left', watched: false },
];

const PLAY_ICON: Record<string, IconName> = { 'Full history': 'history', 'History page, by day': 'calendar-days' };

const MODES: { name: string; note: string; icon: IconName; points: [IconName, string][] }[] = [
  {
    name: 'Hybrid',
    note: 'Default',
    icon: 'server',
    points: [
      ['eye', 'The server can read which titles you watched and when.'],
      ['lock', 'Your notes are encrypted on your device first.'],
      ['check', 'Everything works, including Stremio, media servers and trackers.'],
    ],
  },
  {
    name: 'Strict E2EE',
    note: 'You turn it on',
    icon: 'shield-check',
    points: [
      ['lock', 'Your history is encrypted on your device. The server cannot read it.'],
      ['ban', 'Stremio, media servers and trackers are off, because they need the server.'],
      ['triangle-alert', 'If you lose the passphrase, nobody can recover the data.'],
    ],
  },
];

const FAQ: { q: string; a: React.ReactNode }[] = [
  {
    q: 'What is ScroSync?',
    a: 'ScroSync is an open source app that collects what you watched on streaming services, media servers and players into one library. It runs on iPhone, Android and the web. Use the hosted service, or run your own server.',
  },
  {
    q: 'Which streaming services does it work with?',
    a: (
      <>
        Netflix, Prime Video, Crunchyroll, YouTube, JioHotstar and Apple TV+. Disney+, Max, SonyLIV and ZEE5 are not
        supported yet. <TextLink href={`${DOCS_URL}/streaming-services`}>What comes in from each service</TextLink>
      </>
    ),
  },
  {
    q: 'Is ScroSync free?',
    a: `Running it on your own server is free, with every feature. The hosted service is free for 7 days without a card. After that it costs ${PRICES.monthly.usd} a month, ${PRICES.annual.usd} a year or ${PRICES.lifetime.usd} once.`,
  },
  {
    q: 'Can I bring my history from Trakt or Letterboxd?',
    a: (
      <>
        Yes. Export your data on Trakt and import that one ZIP file: history, ratings and watchlist come over. Files from
        Letterboxd, IMDb and MyDramaList work too. Trakt can also stay connected and sync both ways. <TextLink href={`${DOCS_URL}/guide/import-history`}>How to import your history</TextLink>
      </>
    ),
  },
  {
    q: 'Do I still need a Trakt account?',
    a: 'No. ScroSync keeps its own library, calendar and stats. If other apps you use depend on Trakt, keep it connected and both stay in step.',
  },
  {
    q: 'Does it count what I watch on my TV?',
    a: 'Yes, when the service adds it to the watch history of your profile. ScroSync reads that history on your phone or computer. It does not need an app on the TV.',
  },
  {
    q: 'Does ScroSync see my streaming password?',
    a: 'No. You sign in on the service’s own page. The session stays on your device and never goes to our server.',
  },
  {
    q: 'Can a service stop working?',
    a: 'Yes. These services have no official API for watch history, so ScroSync reads the page you can open yourself. When a service changes that page, its sync pauses until we update ScroSync. Everything already in your library stays.',
  },
  {
    q: 'Do I need a TMDB account?',
    a: 'No. Titles come from Wikidata, TVmaze and Wikipedia. You can add your own free TMDB token in Settings for movie posters, trending titles and better matching.',
  },
  {
    q: 'Do I need an API key for Trakt or SIMKL?',
    a: (
      <>
        To sync with them, yes: a free client ID from your own account there. You make it once and paste it when you connect.
        Trakt also asks for a GitHub account. Importing a Trakt export needs none, and neither do Plex and Stremio.{' '}
        <TextLink href={`${DOCS_URL}/guide/trackers`}>How to connect a tracker</TextLink>
      </>
    ),
  },
  {
    q: 'Which devices does it run on?',
    a: 'iPhone, Android and the web. On the web, streaming services need the ScroSync extension for Chrome or Firefox.',
  },
  {
    q: 'What happens after the trial?',
    a: 'Sync stops until you choose a plan. Your library stays on your device, and you can still export it or delete your account.',
  },
];

/** The commands of the self-hosting section, also what the Copy button copies. */
const COMMANDS = [
  ...(GITHUB_URL ? [`$ git clone ${GITHUB_URL}.git scrosync`, '$ cd scrosync', ''] : []),
  '# writes passwords and keys to .env',
  '$ ./scripts/init-env.sh scrosync.example.com',
  '',
  '# starts everything',
  '$ docker compose up -d',
];

/** Where each service tile starts before it lands in its row. See motion.css. */
const SCATTER = [
  { '--x': '300px', '--y': '10px', '--r': '-14deg' },
  { '--x': '90px', '--y': '40px', '--r': '10deg' },
  { '--x': '540px', '--y': '-70px', '--r': '16deg' },
  { '--x': '20px', '--y': '110px', '--r': '-9deg' },
  { '--x': '350px', '--y': '-60px', '--r': '7deg' },
  { '--x': '570px', '--y': '-40px', '--r': '-12deg' },
];

const SHELF = [
  { src: orbit, name: 'The Long Orbit' },
  { src: north, name: 'North Bound' },
  { src: saints, name: 'Saltwater Saints' },
  { src: harbor, name: 'Harbor Nine' },
  { src: paper, name: 'Paper Kingdoms' },
  { src: orchard, name: 'Glass Orchard' },
  { src: quiet, name: 'The Quiet Floor' },
  { src: copper, name: 'Copper Sky' },
];

const usd = (price: { usd: string }) => price.usd.slice(1);

// "Web" only until the phone apps have public store pages.
const FACTS = {
  '@graph': [
    { '@type': 'WebSite', '@id': `${SITE_URL}/#website`, name: 'ScroSync', url: `${SITE_URL}/`, inLanguage: 'en', publisher: { '@id': `${SITE_URL}/#organization` } },
    { '@type': 'Organization', '@id': `${SITE_URL}/#organization`, name: 'ScroSync', url: `${SITE_URL}/`, logo: `${SITE_URL}/apple-icon.png`, ...(GITHUB_URL ? { sameAs: [GITHUB_URL] } : {}) },
    {
      '@type': 'SoftwareApplication',
      '@id': `${SITE_URL}/#app`,
      name: 'ScroSync',
      url: `${SITE_URL}/`,
      description: 'Open source app that keeps your watch history from streaming services, media servers and players in one library.',
      applicationCategory: 'EntertainmentApplication',
      operatingSystem: 'Web',
      image: `${SITE_URL}/opengraph-image.png`,
      license: 'https://www.gnu.org/licenses/agpl-3.0.html',
      publisher: { '@id': `${SITE_URL}/#organization` },
      featureList: [`Reads watch history from ${SERVICES.map((s) => s.name).join(', ')}`, `Syncs with ${SYNC.map((s) => s.names).join(', ')}`, 'Imports from Trakt, Letterboxd, IMDb and MyDramaList', 'Optional end-to-end encryption', 'Self-hosting with Docker'],
      offers: [
        { '@type': 'Offer', name: 'Self-hosted', price: '0', priceCurrency: 'USD', url: SELF_HOST_DOCS_URL },
        ...Object.entries(PRICES).map(([name, price]) => ({ '@type': 'Offer', name: `Hosted, ${name}`, price: usd(price), priceCurrency: 'USD', url: `${SITE_URL}/pricing` })),
      ],
    },
  ],
};

/** What the server stores for one play, in each mode. */
const ON_SERVER = { clear: 'Harbor Nine · S2 E5 · 28 Dec', sealed: 'q7Zt0eXKf1uA9bR4mVw2sJc8Lh' };

const vars = (v: Record<string, string | number>) => v as CSSProperties;

const wrap = 'mx-auto w-full max-w-[1240px] px-5 sm:px-8';
const h2 = 'text-[2rem] leading-[1.12] font-extrabold tracking-tight text-balance sm:text-5xl';
const body = 'text-lg leading-8 text-pretty text-[#a9a9b2]';
const raised = 'raised border-y border-white/8 bg-[#131316]';

export default function Home() {
  return (
    <>
      <JsonLd data={FACTS} />
      <SiteHeader />
      <main>
        <section className="hero overflow-clip border-b border-white/8">
          <div className={`${wrap} grid items-start gap-x-16 gap-y-14 pt-14 sm:pt-20 lg:min-h-[788px] lg:grid-cols-[1.45fr_1fr] lg:pt-13`}>
            <div className="hero-copy lg:self-center lg:pb-16">
              <h1 className="text-[clamp(2rem,10.2vw,4.5rem)] leading-[1.05] font-extrabold tracking-[-0.035em] text-balance lg:text-[3.6rem] xl:text-[4.6rem]">
                One watch history. <br />
                Every screen.
              </h1>
              <p className="mt-6 max-w-[56ch] text-lg leading-8 text-[#b9b9c1] sm:text-xl sm:leading-9">
                ScroSync is an open source app that keeps what you watch on Netflix, Prime Video, JioHotstar, Apple TV+,
                Crunchyroll and YouTube in one library, in step with Plex, Jellyfin, Emby, Stremio and Trakt.
              </p>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                <ButtonLink href={TRIAL_URL}>Start free trial</ButtonLink>
                <ButtonLink href="#self-host" variant="outline">
                  Self-host free
                </ButtonLink>
              </div>
              <p className="mt-6 flex items-start gap-2.5 text-base font-medium text-[#c9c9cf]">
                <Icon name="circle-check" className="mt-0.5 text-accent" />
                7 days free, no card. Then {PRICES.monthly.usd}/month or {PRICES.annual.usd}/year.
              </p>
            </div>
            <figure className="relative mx-auto h-[540px] w-full max-w-[330px] sm:max-w-[400px] lg:h-[736px]">
              <Shot
                src={home}
                fixed={chromeTabs}
                overlay={library}
                overlayClassName="hero-after"
                priority
                glow="blue"
                alt="ScroSync home screen: a half-watched episode with a button that resumes it in Apple TV+, then the next episode of three other shows."
              />
              <div className="toast absolute bottom-20 flex w-[290px] items-center gap-3 rounded-[18px] border border-white/14 bg-linear-to-b from-[#2e2e35] to-[#232329] p-3.5 text-[15px] font-bold shadow-[0_18px_40px_rgba(0,0,0,0.65)] max-sm:hidden sm:-left-24 lg:-left-[290px] lg:w-[318px]">
                <span className="grid size-8 place-items-center rounded-full bg-accent text-onaccent">
                  <Icon name="check" size={17} strokeWidth={2.8} />
                </span>
                Marked S2 · E5 watched
              </div>
            </figure>
          </div>
        </section>

        <section id="services" className="gather scroll-mt-[72px]">
          <div className={`${wrap} grid gap-x-20 gap-y-12 py-20 lg:grid-cols-[1fr_1.55fr] lg:py-24`}>
            <div className="lg:pt-2">
              <h2 className={h2}>What ScroSync reads from each streaming service</h2>
              <p className={`mt-6 ${body}`}>
                You sign in on the service’s own page: inside the app on a phone, or in your browser with our extension
                on a computer. ScroSync then reads your history from there.
              </p>
              <p className={`mt-4 ${body}`}>
                It checks every 6 to 12 hours while ScroSync is open. A long history arrives over several checks.
              </p>
              <p className="mt-5">
                <TextLink href={`${DOCS_URL}/streaming-services`}>What each service gives, in detail</TextLink>
              </p>
            </div>
            <div className={`gather-card self-start px-4 sm:px-7 ${card}`}>
              <table className="w-full text-left">
                <thead className="text-[13px] text-muted sm:text-sm">
                  <tr>
                    <th scope="col" className="py-4.5 pr-3 font-bold">Service</th>
                    <th scope="col" className="py-4.5 pr-3 font-bold">Past plays</th>
                    <th scope="col" className="py-4.5 font-bold">Where you stopped</th>
                  </tr>
                </thead>
                <tbody>
                  {SERVICES.map((s, i) => (
                    <tr key={s.name} className="border-t border-white/7" style={vars({ '--i': i, ...SCATTER[i] })}>
                      <th scope="row" className="py-4 pr-3 text-[15px] font-bold sm:h-20 sm:text-[19px]">
                        <span className="flex items-center gap-2.5 sm:gap-4">
                          <span aria-hidden className="gather-tile grid size-8 shrink-0 place-items-center rounded-[10px] border border-white/10 bg-linear-to-b from-[#34343c] to-[#26262c] text-base font-extrabold sm:size-[42px] sm:rounded-xl sm:text-lg">
                            {s.name[0]}
                          </span>
                          <span>{s.name}</span>
                        </span>
                      </th>
                      <td className="py-4 pr-3 text-[15px] leading-6 font-medium text-[#c9c9cf] sm:text-base">
                        <span className="flex items-center gap-2.5">
                          <Icon name={PLAY_ICON[s.plays] ?? 'plug'} size={18} strokeWidth={2} className="text-muted max-sm:hidden" />
                          {s.plays}
                        </span>
                      </td>
                      <td className="py-4 text-[15px]">
                        <span className="inline-block">
                          {s.stopped === 'Yes' ? (
                            <span className="inline-flex min-h-[30px] items-center gap-1.5 rounded-full bg-accent/14 px-3 font-bold text-accent">
                              <Icon name="check" size={16} strokeWidth={2.8} />
                              Yes
                            </span>
                          ) : (
                            <span className="font-medium text-muted">No</span>
                          )}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section className={`season overflow-clip ${raised}`}>
          <div className={`${wrap} grid items-center gap-x-20 gap-y-14 py-20 lg:grid-cols-[1fr_1.6fr] lg:py-16`}>
            <Shot
              src={showBefore}
              overlay={show}
              overlayClassName="season-after"
              glow="blue"
              sizes="(min-width: 1024px) 336px, 78vw"
              alt="A show in ScroSync with four of five episodes watched, and buttons to mark the next one watched or resume it in Apple TV+."
              className="mx-auto w-full max-w-[336px]"
            />
            <div>
              <h2 className={`max-w-[16ch] ${h2}`}>Pick up a show where you left it</h2>
              <p className={`mt-6 max-w-[60ch] ${body}`}>
                Half a season on one service and the rest on Plex? It is one show here, with every episode you watched
                ticked off and the next one on top. One tap opens it on the streaming service you last used: the exact
                episode if you stopped halfway, the show’s page if not.
              </p>
              <ol className={`mt-10 max-w-[620px] divide-y divide-white/7 px-4 sm:px-6 lg:mt-12 ${card}`}>
                {EPISODES.map((e, i) => (
                  <li key={e.name} className="season-row flex min-h-[92px] items-center gap-4 py-4 sm:min-h-[100px]" style={vars({ '--i': i })}>
                    <span className="relative w-[88px] shrink-0 overflow-hidden rounded-xl border border-white/10 sm:w-[114px]">
                      <Image src={e.still} alt="" className="block h-auto w-full" />
                      {e.watched ? null : (
                        <span className="absolute inset-x-2 bottom-2 h-1 overflow-hidden rounded-full bg-white/30">
                          <span className="season-bar block h-full w-[62%] rounded-full bg-accent" />
                        </span>
                      )}
                    </span>
                    <span className="min-w-0 flex-1 font-bold sm:text-[17px]">
                      {e.name}
                      <span className={`block text-[14px] font-semibold ${e.watched ? 'text-muted' : 'text-accent'}`}>{e.state}</span>
                    </span>
                    {e.watched ? (
                      <span className="season-tick grid size-9 shrink-0 place-items-center rounded-full bg-accent text-onaccent">
                        <Icon name="check" size={18} strokeWidth={2.8} />
                      </span>
                    ) : (
                      <span aria-hidden className="season-tick inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-accent px-4 text-[15px] font-bold text-onaccent">
                        <Icon name="play" size={15} />
                        Resume<span className="-ml-1 max-sm:hidden"> in Apple TV+</span>
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        <section className="people">
          <div className={`${wrap} grid gap-x-20 gap-y-10 py-20 lg:grid-cols-[1fr_1.55fr] lg:py-26`}>
            <div className="lg:sticky lg:top-[168px] lg:self-start">
              <h2 className={`pass ${h2}`}>Who ScroSync is for</h2>
              <p className={`pass mt-6 ${body}`}>
                Anybody who watches in more than one place and wants one answer to “where was I?”.
              </p>
            </div>
            <ul className="space-y-4">
              {PEOPLE.map((p, i) => (
                <li key={p.who} className={`pass person flex gap-5 p-6 sm:gap-6 sm:p-8 ${card}`} style={vars({ '--side': i % 2 ? 1 : -1 })}>
                  <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-accent/14 text-accent sm:size-12">
                    <Icon name={p.icon} size={22} strokeWidth={2.1} />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-xl leading-7 font-extrabold tracking-tight text-balance sm:text-2xl sm:leading-8">{p.who}</h3>
                    <p className="mt-2.5 text-base leading-7 text-pretty text-[#b9b9c1] sm:text-[17px]">{p.what}</p>
                    <p className="mt-4">
                      <TextLink href={DOCS_URL + p.docs}>{p.link}</TextLink>
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="sync" className={`scroll-mt-[72px] ${raised}`}>
          <div className={`${wrap} py-20 lg:py-24`}>
            <h2 className={`pass max-w-[20ch] ${h2}`}>Two-way sync with Plex, Jellyfin, Stremio and Trakt</h2>
            <dl className="mt-10 border-b border-white/8 lg:mt-12">
              {SYNC.map((s) => (
                <div key={s.names} className="sync-row grid grid-cols-[1fr_auto] items-center gap-x-5 gap-y-1 border-t border-white/8 py-5 lg:min-h-[84px] lg:grid-cols-[520px_1fr_auto]">
                  <dt className="sync-name text-2xl font-extrabold tracking-tight sm:text-[34px] sm:leading-tight">
                    <a href={DOCS_URL + s.docs} className="decoration-accent decoration-2 underline-offset-8 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent">
                      {s.names}
                    </a>
                  </dt>
                  <dd className="text-base leading-7 text-[#c9c9cf] max-lg:col-span-2 max-lg:row-start-2 sm:text-[17px]">{s.what}</dd>
                  <dd className={`inline-flex min-h-9 items-center gap-2 rounded-full px-3.5 text-[14.5px] font-bold ${s.both ? 'bg-accent/12 text-accent' : 'bg-white/6 text-[#c9c9cf]'}`}>
                    <Icon name={s.both ? 'repeat' : 'download'} size={17} className={s.both ? 'sync-turn' : ''} />
                    {s.both ? 'Both ways' : 'In only'}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="pass mt-8 grid gap-x-16 gap-y-6 text-base leading-7 text-[#a9a9b2] lg:grid-cols-2">
              <p className="flex gap-4">
                <Icon name="clock" size={22} strokeWidth={2.1} className="mt-0.5 text-accent" />
                The server checks these every 15 minutes, day and night. A hosted account reaches your media server over
                the internet, so the media server needs a public address. Ratings come in from Plex webhooks and from files. They do
                not go out.
              </p>
              <p className="flex gap-4">
                <Icon name="file-down" size={22} strokeWidth={2.1} className="mt-0.5 text-accent" />
                <span>
                  Moving from somewhere else? Import files from Trakt, Letterboxd, IMDb or MyDramaList. You can export your
                  whole library whenever you want. <TextLink href={`${DOCS_URL}/integrations`}>See every integration</TextLink>
                </span>
              </p>
            </div>
          </div>
        </section>

        <section className="airs overflow-clip">
          <div className={`${wrap} grid items-center gap-x-16 gap-y-12 pt-20 lg:grid-cols-[1fr_1.45fr] lg:pt-20`}>
            <div className="lg:pb-20">
              <h2 className={`pass ${h2}`}>Know what airs next, and where the hours went</h2>
              <p className={`pass mt-6 max-w-[48ch] ${body}`}>
                The TV calendar lists new episodes and releases for the next 30 days, for the shows you follow. Stats add up
                your hours, streaks, genres and services, for all time, this year or last year.
              </p>
            </div>
            <div className="grid h-[340px] grid-cols-2 items-start gap-4 sm:h-[600px] sm:gap-8">
              <Shot
                src={calendar}
                fixed={chromePage}
                glow="amber"
                sizes="(min-width: 1024px) 330px, 45vw"
                alt="ScroSync calendar with the next episodes of three shows, by date."
                className="airs-one"
              />
              <Shot
                src={stats}
                fixed={chromePage}
                sizes="(min-width: 1024px) 330px, 45vw"
                alt="ScroSync stats: hours watched, episodes, movies, streaks and plays by month."
                className="airs-two mt-10 sm:mt-18"
              />
            </div>
          </div>
        </section>

        <section id="privacy" className={`scroll-mt-[72px] ${raised}`}>
          <div className={`${wrap} py-20 lg:py-24`}>
            <h2 className={`pass max-w-[24ch] ${h2}`}>Private by choice, with optional end-to-end encryption</h2>
            <div className="mt-10 grid gap-6 lg:mt-12 lg:grid-cols-2">
              {MODES.map((m, i) => (
                <div key={m.name} className={`mode pass flex flex-col p-6 sm:p-8 ${card}`} style={vars({ '--i': i, '--side': i ? 1 : -1 })}>
                  <h3 className="flex flex-wrap items-center gap-x-3 gap-y-3 text-xl font-extrabold sm:gap-x-4 sm:text-2xl tracking-tight">
                    <span className="grid size-11 place-items-center rounded-[14px] bg-accent/14 sm:size-12 text-accent">
                      <Icon name={m.icon} size={24} strokeWidth={2.1} />
                    </span>
                    {m.name}
                    <span className="ml-auto rounded-full bg-white/7 px-3 py-1.5 text-[13px] sm:px-4 sm:text-sm leading-[18px] font-bold tracking-normal text-[#c9c9cf]">{m.note}</span>
                  </h3>
                  <ul className="mt-7 divide-y divide-white/7 border-t border-white/7 leading-6 text-pretty text-[#c2c2c9]">
                    {m.points.map(([icon, p]) => (
                      <li key={p} className="flex min-h-[78px] items-center gap-4 py-4">
                        <Icon name={icon} strokeWidth={2.1} className="text-[#c9c9cf]" />
                        {p}
                      </li>
                    ))}
                  </ul>
                  <dl className="mt-auto rounded-2xl bg-black/35 px-5 py-4">
                    <dt className="text-sm font-semibold text-muted">What our server stores for one play</dt>
                    <dd className="relative mt-1.5 overflow-clip font-mono text-[14px] leading-6 whitespace-nowrap sm:text-[15px]">
                      {i ? (
                        <>
                          <span className="seal-text block text-accent" aria-label="Encrypted text that only your devices can open">{ON_SERVER.sealed}</span>
                          <span aria-hidden className="seal-clear absolute inset-0 [clip-path:inset(0_0_0_100%)]">{ON_SERVER.clear}</span>
                        </>
                      ) : (
                        ON_SERVER.clear
                      )}
                    </dd>
                  </dl>
                </div>
              ))}
            </div>
            <p className="pass mt-9 max-w-[72ch] text-base leading-7 text-[#a9a9b2]">
              No ads and no tracking in either mode. The <TextLink href="/privacy">privacy policy</TextLink> lists every
              piece of data we keep.
            </p>
          </div>
        </section>

        <section id="pricing" className="scroll-mt-[72px]">
          <div className={`${wrap} grid gap-x-20 gap-y-10 py-20 lg:grid-cols-[1fr_1.55fr] lg:py-26`}>
            <div>
              <h2 className={`pass ${h2}`}>7 days free, then pick how you pay</h2>
              <p className={`pass mt-6 ${body}`}>
                We run the server and the updates. Every way to pay gives you the same features. No card for the trial.
              </p>
              <div className="mt-8 flex flex-col gap-x-6 gap-y-4 sm:flex-row sm:items-center">
                <ButtonLink href={TRIAL_URL}>Start free trial</ButtonLink>
                <TextLink href="/pricing">See what is included</TextLink>
              </div>
            </div>
            <PriceList />
          </div>
        </section>

        <section id="self-host" className={`scroll-mt-[72px] ${raised}`}>
          <div className={`${wrap} grid gap-x-20 gap-y-10 py-20 lg:grid-cols-[1fr_1.55fr] lg:py-26`}>
            <div>
              <h2 className={`pass max-w-[13ch] ${h2}`}>Or self-host it free with Docker</h2>
              <p className={`pass mt-6 ${body}`}>
                The same app and server on your own machine, with no feature held back. The code is open source under the
                GNU AGPL v3. You need Docker and a domain that points to the machine. The first start builds the server, which
                needs 8 GB of memory and takes a while.
              </p>
              <div className="mt-8">
                <ButtonLink href={SELF_HOST_DOCS_URL} variant="outline">
                  Read the self-hosting guide
                </ButtonLink>
              </div>
            </div>
            <div className="terminal min-w-0 self-start overflow-hidden rounded-[22px] border border-white/12 bg-[#0c0c0f] shadow-[0_22px_50px_rgba(0,0,0,0.5)]">
              <div className="flex items-center gap-2.5 bg-surface2/70 py-1 pr-2 pl-5 text-[15px] font-bold text-[#c9c9cf]">
                <Icon name="server" size={18} strokeWidth={2} className="text-muted" />
                <span className="flex-1">On your machine</span>
                <CopyButton text={COMMANDS.filter((c) => c.startsWith('$')).map((c) => c.slice(2)).join('\n')} />
              </div>
              <pre tabIndex={0} aria-label="Commands to start ScroSync" className="overflow-x-auto px-5 py-6 font-mono text-[14px] leading-8 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent sm:px-7 sm:text-[15px] sm:leading-9">
                <code>
                  {COMMANDS.map((c, i) => (
                    <span key={i} className={`terminal-line block w-max min-w-full pr-5 ${c[0] === '#' ? 'text-muted' : ''}`} style={vars({ '--i': i })}>
                      {c[0] === '$' ? <span className="text-accent select-none">$ </span> : null}
                      {(c[0] === '$' ? c.slice(2) : c) || ' '}
                    </span>
                  ))}
                </code>
              </pre>
            </div>
          </div>
        </section>

        <section>
          <div className={`${wrap} grid gap-x-20 gap-y-10 py-20 lg:grid-cols-[1fr_2.3fr] lg:py-24`}>
            <div className="lg:sticky lg:top-[168px] lg:self-start">
              <h2 className={`pass ${h2}`}>Questions before you sign up</h2>
            </div>
            <Faq items={FAQ} />
          </div>
        </section>

        <section className="shelf overflow-clip border-t border-white/8">
          <div className={`${wrap} pt-20 text-center lg:pt-24`}>
            <h2 className={`pass mx-auto max-w-[18ch] ${h2}`}>Start with what you watched last night</h2>
            <p className={`mx-auto mt-5 max-w-[48ch] ${body}`}>
              Connect one service and your history starts to arrive. <br className="max-sm:hidden" />7 days free, no card.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <ButtonLink href={TRIAL_URL}>Start free trial</ButtonLink>
              <ButtonLink href={SELF_HOST_DOCS_URL} variant="outline">
                Self-host free
              </ButtonLink>
            </div>
          </div>
          <ul aria-label="Posters of the invented shows in the sample library" className="shelf-row mx-auto mt-14 flex h-[170px] max-w-[1440px] justify-center gap-3 px-3 sm:h-[230px] sm:gap-5 lg:mt-16">
            {SHELF.map((p, i) => (
              <li key={p.name} className="shelf-poster w-[112px] shrink-0 sm:w-[156px]" style={vars({ '--i': Math.abs(i - 3.5) - 0.5, '--side': i - 3.5 })}>
                <Image src={p.src} alt={p.name} className="block h-auto w-full rounded-2xl border border-white/10 shadow-[0_14px_34px_rgba(0,0,0,0.5)]" />
              </li>
            ))}
          </ul>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
