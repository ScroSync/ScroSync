import { showProgress, type MediaState, type WatchEvent } from '@scrosync/core';
import { expect, it } from 'vitest';
import { SORTS, byTitle, episodeRange, halfWatched, historyOf, playsByMonth, seasonOf, videosOf, withPlayDates, type Entry } from '../lib/media';

const state = (canonicalKey: string, over: Partial<MediaState> = {}) =>
  ({ canonicalKey, status: 'in_progress', maxProgressPct: 40, lastWatchedAt: '2026-01-01T00:00:00Z', ...over }) as MediaState;

it('offers half-watched titles latest first, one per show', () => {
  const states = [
    state('movie:tmdb:1'),
    state('show:tmdb:2:s1:e1', { lastWatchedAt: '2026-01-02T00:00:00Z' }),
    state('show:tmdb:2:s1:e2', { lastWatchedAt: '2026-01-03T00:00:00Z' }),
    state('movie:tmdb:3', { maxProgressPct: 100 }),
    state('movie:tmdb:4', { status: 'completed' }),
  ];
  expect(halfWatched(states).map((x) => x.canonicalKey)).toEqual(['show:tmdb:2:s1:e2', 'movie:tmdb:1']);
});

it('leaves out half-watched titles the user dropped or hid', () => {
  const states = [
    state('show:tmdb:1:s1:e1'),
    state('show:tmdb:1', { status: 'dropped' }),
    state('show:tmdb:2:s1:e1'),
    state('show:tmdb:2', { status: null, hiddenFromProgress: true } as Partial<MediaState>),
    state('movie:tmdb:3', { hiddenFromProgress: true }),
  ];
  expect(halfWatched(states)).toEqual([]);
});

it('lists each YouTube video once, last watched first', () => {
  const play = (providerItemId: string, day: string, over: Partial<WatchEvent> = {}) =>
    ({ provider: 'youtube', providerItemId, canonicalKey: null, watchedAt: `2026-01-${day}T00:00:00.000Z`, progressPct: 100, ...over }) as WatchEvent;
  const events = [
    play('a', '01'),
    play('b', '02', { progressPct: 30 }),
    play('a', '03', { progressPct: 40 }),
    play('film', '04', { canonicalKey: 'movie:tmdb:1' }),
    play('n', '05', { provider: 'netflix' }),
  ];
  expect(videosOf(events).map(({ play: p, plays }) => [p.providerItemId, p.progressPct, plays])).toEqual([['a', 40, 2], ['b', 30, 1]]);
});

it('groups finished plays by local day, and a play without a time stays on its day', () => {
  const play = (watchedAt: string, over: Partial<WatchEvent> = {}) => ({ canonicalKey: 'movie:tmdb:1', status: 'completed', watchedAt, ...over }) as WatchEvent;
  const events = [play('2026-01-02T00:00:00.000Z'), play('2026-01-03T02:00:00.000Z'), play('2026-01-02T20:00:00.000Z'), play('2026-01-04T10:00:00.000Z', { status: 'in_progress' })];
  expect(historyOf(events, 'America/New_York').map((d) => [d.day, d.plays.map((p) => p.watchedAt.slice(8, 13))])).toEqual([['2026-01-02', ['03T02', '02T20', '02T00']]]);
  expect(withPlayDates([state('movie:tmdb:1', { lastWatchedAt: '2026-05-01T00:00:00.000Z' }), state('movie:tmdb:2')], events).map((x) => x.lastWatchedAt)).toEqual(['2026-01-04T10:00:00.000Z', '2026-01-01T00:00:00Z']);
});

it('puts the episodes of a show on one line, and names them by their range', () => {
  const plays = ['show:tmdb:1:s2:e5', 'movie:tmdb:3', 'show:tmdb:1:s2:e4', 'show:tmdb:1:s2:e3'].map((canonicalKey) => ({ canonicalKey }) as WatchEvent);
  expect(byTitle([...plays, { canonicalKey: null, clientEventId: 'video' } as WatchEvent]).map((x) => [x.key, x.plays.length])).toEqual([['show:tmdb:1', 3], ['movie:tmdb:3', 1], ['video', 1]]);
  const range = (...episodes: string[]) => episodeRange(episodes.map((e) => ({ canonicalKey: `show:tmdb:1:${e}` })));
  expect([range('s2:e5', 's2:e4', 's2:e3'), range('s2:e5'), range('s2:e5', 's2:e3'), range('s1:e8', 's2:e1')]).toEqual(['S2 · E3 to E5', 'S2 · E5', 'S2', 'S1, S2']);
});

it('sorts by episodes left with finished shows and films last', () => {
  const entries = [{ title: 'Film' }, { title: 'Done', left: 0 }, { title: 'Far', left: 9 }, { title: 'Near', left: 1 }] as Entry[];
  expect(entries.sort(SORTS['Episodes left']).map((x) => x.title)).toEqual(['Near', 'Far', 'Film', 'Done']);
});

it('adds up plays per month, over all years', () => {
  expect(playsByMonth({ '2025-01-31': 1, '2026-01-02': 2, '2026-12-31': 4 })).toEqual([3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4]);
});

it('counts the season of the next episode, or of the last one once a show is finished', () => {
  const episodes = [1, 2].flatMap((season) => [1, 2, 3].map((episode) => ({ season, episode, airDate: '2026-01-01' })));
  const of = (...watched: string[]) => seasonOf(showProgress(episodes, new Set(watched), { today: '2026-06-01' }));
  expect(of('1:1')).toMatchObject({ season: 1, watched: 1, aired: 3 });
  expect(of('1:1', '1:2', '1:3')).toMatchObject({ season: 2, watched: 0, aired: 3 });
  expect(of('1:1', '1:2', '1:3', '2:1', '2:2', '2:3')).toMatchObject({ season: 2, watched: 3, aired: 3 });
  expect(of()).toBeUndefined();
});
