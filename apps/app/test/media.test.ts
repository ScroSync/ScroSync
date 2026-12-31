import { showProgress, type MediaState, type WatchEvent } from '@scrosync/core';
import { expect, it } from 'vitest';
import { halfWatched, playsByMonth, seasonOf, videosOf } from '../lib/media';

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
