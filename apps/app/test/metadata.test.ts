import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Metadata } from '@scrosync/core';
import { openSession, signInTo } from '../storage/account';
import { fetchTitleDetails, refreshMetadata } from '../storage/metadata';
import { createServices, ensureMetadata, type Services } from '../storage/services';
import { device, fakeServer, movie } from './device';

const HOUR = 3600_000;
let clock = Date.now(); // goes on from test to test, because the Wikidata rate limit remembers its last call
let server: ReturnType<typeof fakeServer>;
let s: Services;
/** What TMDB answers for a path like "/movie/7"; undefined means it does not know the title. */
let tmdb: (path: string) => object | number | undefined;
let wikidata: number | object;

beforeEach(async () => {
  vi.useFakeTimers({ now: clock });
  server = fakeServer();
  await (await createServices()).store.clear();
  device.keychain.clear();
  s = await openSession(() => undefined);
  await signInTo(s, { email: 'a@x.test', password: 'pw' });
  device.keychain.set('secret.tmdbToken', 'token');
  tmdb = (path) => ({ title: `Title ${path.split('/').at(-1)}`, poster_path: '/p.jpg', runtime: 100 });
  wikidata = {};
  server.intercept = (url) => {
    const reply = (body: object | number | undefined) =>
      typeof body === 'number' ? new Response('{}', { status: body }) : body ? new Response(JSON.stringify(body)) : new Response('{}', { status: 404 });
    if (url.startsWith('https://api.themoviedb.org/3/')) return reply(tmdb(new URL(url).pathname.slice(2)));
    if (url.startsWith('https://www.wikidata.org/')) return reply(wikidata);
    return undefined;
  };
});
afterEach(() => {
  clock = Date.now() + HOUR;
  vi.useRealTimers();
});

/** Runs work that waits on rate limits, without waiting for real. */
async function run<T>(work: Promise<T>): Promise<T> {
  let done = false;
  void work.then(() => (done = true), () => (done = true));
  while (!done) await vi.advanceTimersByTimeAsync(1000);
  return work;
}
const keys = (from: number, count: number) => Array.from({ length: count }, (_, i) => from + i);
const library = (ids: number[]) => s.store.write('canonical_media_state', ids.map(movie));
const cached = async () => new Map((await s.store.allDocs<Metadata>('media_metadata_cache')).map((d) => [d.key, d.data]));

it('lists director and writer of a film, and the creator of a show', async () => {
  tmdb = () => ({
    credits: { cast: [{ id: 1, name: 'Actor', character: 'X' }], crew: [{ id: 2, name: 'Dir', job: 'Director' }, { id: 3, name: 'Wri', job: 'Writer' }, { id: 5, name: 'Grip', job: 'Grip' }] },
    created_by: [{ id: 4, name: 'Cre' }],
  });
  const names = async (type: 'movie' | 'tv') => (await fetchTitleDetails(1, type)).crew.map((c: { name: string }) => c.name);
  expect(await names('movie')).toEqual(['Dir', 'Wri']);
  expect(await names('tv')).toEqual(['Cre']);
});

it('reaches every title of a large library before it refreshes old ones', async () => {
  await library(keys(1, 60));
  for (let sync = 0; sync < 3; sync++) {
    await run(ensureMetadata(s));
    await vi.advanceTimersByTimeAsync(25 * HOUR); // the first titles are stale again by the next sync
  }
  expect((await cached()).size).toBe(60);

  // Then the oldest copies come first: the third sync had room for titles 1 to 15 again.
  await run(ensureMetadata(s));
  const oldest = [...(await cached())].sort((a, b) => a[1].refreshedAt!.localeCompare(b[1].refreshedAt!)).map(([k]) => k);
  expect(oldest.slice(-25).sort()).toEqual(keys(16, 25).map((n) => `movie:tmdb:${n}`).sort());
});

it('asks for ended shows and old films once a month, and for the others every day', async () => {
  const day = (n: number) => new Date(Date.now() - n * 24 * HOUR).toISOString().slice(0, 10);
  tmdb = (path) => {
    const id = path.split('/').at(-1);
    if (path.startsWith('/tv/')) return { name: `Show ${id}`, poster_path: '/p.jpg', status: id === '1' ? 'Ended' : 'Returning Series', seasons: [] };
    return { title: `Film ${id}`, poster_path: id === '5' ? null : '/p.jpg', release_date: day(id === '4' ? 10 : 200) };
  };
  await library([3, 4, 5]);
  await s.store.write('canonical_media_state', [1, 2].map((n) => ({ ...movie(n), canonicalKey: `show:tmdb:${n}` })));
  const asked = async () => {
    server.log.length = 0;
    await run(ensureMetadata(s));
    return [...new Set(server.log.flatMap((x) => /^GET \/3\/(\w+\/\d+)/.exec(x)?.[1] ?? []))].sort();
  };
  expect(await asked()).toEqual(['movie/3', 'movie/4', 'movie/5', 'tv/1', 'tv/2']);
  await vi.advanceTimersByTimeAsync(25 * HOUR);
  expect(await asked()).toEqual(['movie/4', 'movie/5', 'tv/2']);
  await vi.advanceTimersByTimeAsync(30 * 24 * HOUR);
  expect(await asked()).toEqual(['movie/3', 'movie/4', 'movie/5', 'tv/1', 'tv/2']);
});

it('titles no database knows do not hold back the others, and are asked again a day later or with a new token', async () => {
  tmdb = (path) => (Number(path.split('/').at(-1)) <= 30 ? undefined : { title: 'Known' });
  await library(keys(1, 40));
  await run(ensureMetadata(s));
  await run(ensureMetadata(s));
  expect([...(await cached()).keys()].sort()).toEqual(keys(31, 10).map((n) => `movie:tmdb:${n}`));

  const asked = () => server.log.filter((x) => x === 'GET /3/movie/1').length;
  const before = asked();
  await run(ensureMetadata(s));
  expect(asked()).toBe(before);
  await s.store.setMeta('metadataKeysVersion', 'new token');
  await run(ensureMetadata(s));
  expect(asked()).toBe(before + 1);
  await vi.advanceTimersByTimeAsync(25 * HOUR);
  await run(ensureMetadata(s));
  expect(asked()).toBe(before + 2);
});

it('makes way for a change the user makes meanwhile', async () => {
  await library(keys(1, 10));
  tmdb = (path) => {
    if (path === '/movie/3') void s.library.markWatched({ mediaType: 'movie', tmdbId: 99 });
    return { title: 'Known' };
  };
  await run(ensureMetadata(s));
  expect((await cached()).size).toBeLessThan(6);
  await run(ensureMetadata(s));
  expect((await cached()).size).toBe(11);
});

it('titles a database keeps refusing do not hold back the others', async () => {
  tmdb = (path) => (Number(path.split('/').at(-1)) <= 4 ? 500 : { title: 'Known' });
  wikidata = 503;
  await library(keys(1, 10));
  await run(ensureMetadata(s));
  await run(ensureMetadata(s));
  expect((await cached()).size).toBe(6);
});

it('keeps the good copy when TMDB fails, here and on the server', async () => {
  await library([7, 8]);
  await run(refreshMetadata(s, 'movie:tmdb:7', 'movie', 7));
  const good = (await cached()).get('movie:tmdb:7')!;
  expect(good).toMatchObject({ title: 'Title 7', posterPath: '/p.jpg', runtimeMins: 100 });
  const sent = () => server.log.filter((x) => x === 'POST /api/v1/metadata/cache').length;
  const before = sent();

  await vi.advanceTimersByTimeAsync(25 * HOUR);
  wikidata = {
    query: { search: [{ title: 'Q1' }] },
    entities: { Q1: { labels: { en: { value: 'Poor copy' } }, claims: {} } },
  };
  for (const failure of [503, 401, 404]) {
    tmdb = (path) => (path === '/movie/7' ? failure : { title: 'Known' });
    expect(await run(refreshMetadata(s, 'movie:tmdb:7', 'movie', 7))).toEqual(good);
  }
  expect((await cached()).get('movie:tmdb:7')).toEqual(good);
  expect(sent()).toBe(before);

  // Without any copy the free databases still help.
  tmdb = () => 503;
  expect(await run(refreshMetadata(s, 'movie:tmdb:9', 'movie', 9))).toMatchObject({ title: 'Poor copy' });
});

it('takes the wide picture from TMDB, or from TVmaze without a token', async () => {
  tmdb = () => ({ title: 'Known', poster_path: '/p.jpg', backdrop_path: '/b.jpg' });
  expect(await run(refreshMetadata(s, 'movie:tmdb:7', 'movie', 7))).toMatchObject({ backdropPath: '/b.jpg' });

  device.keychain.delete('secret.tmdbToken');
  wikidata = {
    query: { search: [{ title: 'Q1' }] },
    entities: { Q1: { claims: { P8600: [{ mainsnak: { datavalue: { value: '5' } } }] } } },
  };
  const others = server.intercept!;
  const image = (type: string, url: string) => ({ type, resolutions: { original: { url } } });
  let images: object[] = [];
  server.intercept = (url, init) =>
    url.startsWith('https://api.tvmaze.com/shows/5?') ? new Response(JSON.stringify({ id: 5, name: 'Show', _embedded: { episodes: [], images } })) : others(url, init);
  expect((await run(refreshMetadata(s, 'show:tmdb:5', 'tv', 5)))!.backdropPath).toBeNull();
  images = [image('poster', 'https://x.test/p.jpg'), image('background', 'https://x.test/b.jpg')];
  expect(await run(refreshMetadata(s, 'show:tmdb:5', 'tv', 5))).toMatchObject({ backdropPath: 'https://x.test/b.jpg' });
});

it('shows a TVmaze summary as plain text', async () => {
  device.keychain.delete('secret.tmdbToken');
  wikidata = {
    query: { search: [{ title: 'Q1' }] },
    entities: { Q1: { claims: { P8600: [{ mainsnak: { datavalue: { value: '5' } } }] } } },
  };
  const others = server.intercept!;
  let summary = '';
  server.intercept = (url, init) => (url.startsWith('https://api.tvmaze.com/shows/5?') ? new Response(JSON.stringify({ id: 5, summary })) : others(url, init));
  const overview = async (html: string) => {
    summary = html;
    return (await run(fetchTitleDetails(1, 'tv'))).overview;
  };
  expect(await overview('<p><b>Show</b> &amp; &quot;tell&quot;, it&#39;s on.</p>')).toBe('Show & "tell", it\'s on.');
  expect(await overview('Write &amp;quot; for a quote <img src=x')).toBe('Write &quot; for a quote');
});

it('gives where to watch by country, similar titles and the rest of a collection', async () => {
  const service = (provider_id: number, display_priority: number) => ({ provider_id, provider_name: `Service ${provider_id}`, logo_path: `/${provider_id}.jpg`, display_priority });
  tmdb = (path) =>
    path === '/collection/9'
      ? { name: 'Low Tide Collection', parts: [{ id: 3, title: 'Third', release_date: '' }, { id: 1, title: 'This one', release_date: '2020-01-01' }, { id: 2, title: 'Second', release_date: '2022-01-01', poster_path: '/2.jpg' }] }
      : {
          belongs_to_collection: { id: 9 },
          recommendations: { results: [{ id: 5, title: 'Harbor', poster_path: null }] },
          'watch/providers': { results: { IN: { link: 'https://www.themoviedb.org/movie/1/watch?locale=IN', flatrate: [service(2, 5), service(1, 1)], ads: [service(1, 1)], buy: [service(3, 1)] } } },
        };
  const d = await fetchTitleDetails(1, 'movie');
  expect(Object.keys(d.offers)).toEqual(['IN']);
  expect(d.offers.IN.stream.map((p: { name: string }) => p.name)).toEqual(['Service 1', 'Service 2']); // once each, in TMDB's order
  expect([d.offers.IN.rent, d.offers.IN.buy]).toEqual([[], [{ name: 'Service 3', logo: '/3.jpg' }]]);
  expect(d.similar).toEqual([{ key: 'movie:tmdb:5', title: 'Harbor', posterPath: null }]);
  expect(d.collection).toEqual({ name: 'Low Tide Collection', titles: [{ key: 'movie:tmdb:2', title: 'Second', posterPath: '/2.jpg' }, { key: 'movie:tmdb:3', title: 'Third', posterPath: null }] });
});

it('takes the time of day of an episode from TVmaze, but not when the two databases count differently', async () => {
  const ep = (episode_number: number, air_date: string) => ({ season_number: 1, episode_number, air_date, name: `Part ${episode_number}` });
  tmdb = () => ({ name: 'Harbor Nine', external_ids: { imdb_id: 'tt1' }, seasons: [{ season_number: 1 }], next_episode_to_air: ep(1, '2030-01-01'), 'season/1': { episodes: [ep(1, '2030-01-01'), ep(2, '2030-01-08'), ep(3, '2030-01-15')] } });
  const tmdbOnly = server.intercept!;
  server.intercept = (url, init) => {
    if (!url.startsWith('https://api.tvmaze.com/')) return tmdbOnly(url, init);
    if (url.includes('/lookup/')) return new Response('{"id":7}');
    const timed = (number: number, airdate: string, airtime = '12:00') => ({ season: 1, number, airdate, airtime, airstamp: `${airdate}T12:00:00+00:00` });
    return new Response(JSON.stringify({ id: 7, _embedded: { episodes: [timed(1, '2030-01-01'), timed(2, '2030-02-01'), timed(3, '2030-01-15', '')] } }));
  };
  await s.store.write('canonical_media_state', [{ ...movie(1), canonicalKey: 'show:tmdb:1' }]);
  await run(ensureMetadata(s));
  expect((await cached()).get('show:tmdb:1')!.episodes.map((e) => e.airsAt ?? null)).toEqual(['2030-01-01T12:00:00+00:00', null, null]);
});
