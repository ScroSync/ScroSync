import type { MediaState } from '@scrosync/core';
import { expect, it } from 'vitest';
import { halfWatched, playsByMonth } from '../lib/media';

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

it('adds up plays per month, over all years', () => {
  expect(playsByMonth({ '2025-01-31': 1, '2026-01-02': 2, '2026-12-31': 4 })).toEqual([3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4]);
});
