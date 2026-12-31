import type { MediaState, Metadata } from '@scrosync/core';
import { expect, it } from 'vitest';
import { alertSettings, planAlerts } from '../lib/alerts';
import { newChecks, propsInSettingsFile, widgetShows } from '../lib/widgets';

const ep = (season: number, episode: number, airDate: string, over = {}) => ({ season, episode, airDate, name: `Part ${episode}`, ...over });
const show = (episodes: object[]) => ({ mediaType: 'tv', title: 'Harbor Nine', episodes, genres: [] }) as unknown as Metadata;
const seen = (key: string) => ({ canonicalKey: key, status: 'completed', lastWatchedAt: '2026-01-01T00:00:00.000Z' }) as MediaState;
const TODAY = '2026-01-10';
const NOW = new Date('2026-01-10T08:00:00');
const want = { episodes: true, movies: true, when: 'airs' as const };

it('plans one notification for episodes that come out together, and names a single one', () => {
  const data = {
    states: [seen('show:tmdb:1:s1:e1'), { canonicalKey: 'movie:tmdb:9', status: 'plan_to_watch' } as MediaState],
    meta: new Map([
      ['show:tmdb:1', show([ep(1, 1, '2026-01-01'), ep(1, 2, '2026-01-12', { airsAt: '2026-01-12T20:00:00.000Z' }), ep(2, 1, '2026-01-20'), ep(2, 2, '2026-01-20'), ep(2, 3, '2026-01-20')])],
      ['movie:tmdb:9', { mediaType: 'movie', title: 'Low Tide', releaseDate: '2026-01-15', episodes: [], genres: [] } as unknown as Metadata],
    ]),
  };
  const plan = planAlerts(data, TODAY, want, NOW);
  expect(plan.map((x) => [x.title, x.body, x.key])).toEqual([
    ['Harbor Nine', 'S1 · E2 · Part 2', 'show:tmdb:1'],
    ['Low Tide', 'Out today', 'movie:tmdb:9'],
    ['Harbor Nine', '3 new episodes · S2 · E1 to E3', 'show:tmdb:1'],
  ]);
  expect(plan.map((x) => x.at)).toEqual([new Date('2026-01-12T20:00:00.000Z'), new Date('2026-01-15T09:00:00'), new Date('2026-01-20T09:00:00')]);

  expect(planAlerts(data, TODAY, { ...want, when: 'hour' }, NOW)[0]!.at).toEqual(new Date('2026-01-12T21:00:00.000Z'));
  // The first nine o'clock after it, also when it airs in the small hours.
  const morning = planAlerts(data, TODAY, { ...want, when: 'morning' }, NOW)[0]!.at;
  expect(morning.getHours()).toBe(9);
  expect(morning.getTime() - Date.parse('2026-01-12T20:00:00.000Z')).toBeGreaterThan(0);
  expect(morning.getTime() - Date.parse('2026-01-12T20:00:00.000Z')).toBeLessThanOrEqual(86_400_000);

  expect(planAlerts({ ...data, hideSpoilers: true }, TODAY, want, NOW)[0]!.body).toBe('S1 · E2');
  expect(planAlerts(data, TODAY, { ...want, episodes: false }, NOW).map((x) => x.title)).toEqual(['Low Tide']);
  expect(planAlerts(data, TODAY, alertSettings(null), NOW)).toEqual([]);
});

it('leaves out what is watched, on hold or over', () => {
  const episodes = [ep(1, 1, '2026-01-01'), ep(1, 2, '2026-01-10', { airsAt: '2026-01-10T00:00:01' }), ep(1, 3, '2026-01-12')];
  const meta = new Map([['show:tmdb:1', show(episodes)]]);
  expect(planAlerts({ states: [seen('show:tmdb:1:s1:e1'), seen('show:tmdb:1:s1:e3')], meta }, TODAY, want, NOW)).toEqual([]);
  const held = { canonicalKey: 'show:tmdb:1', hiddenFromProgress: true } as MediaState;
  expect(planAlerts({ states: [seen('show:tmdb:1:s1:e1'), held], meta }, TODAY, want, NOW)).toEqual([]);
});

it('gives a widget the aired episodes that follow, across seasons', () => {
  const meta = new Map([['show:tmdb:1', show([ep(1, 1, '2025-01-01'), ep(1, 2, '2025-01-02'), ep(2, 1, '2026-01-09'), ep(2, 2, '2026-01-11')])]]);
  const [first] = widgetShows({ states: [seen('show:tmdb:1:s1:e1')], meta }, TODAY);
  expect(first).toMatchObject({ title: 'Harbor Nine', url: 'scrosync:///item/show%3Atmdb%3A1' });
  expect(first!.next).toEqual([{ key: 'show:tmdb:1:s1:e2', label: 'S1 · E2' }, { key: 'show:tmdb:1:s2:e1', label: 'S2 · E1' }]);
});

it('takes a check once, whichever widget it came from', () => {
  const at = '2026-01-10T10:00:00.000Z';
  const checks = ['show:tmdb:1:s1:e1', 'show:tmdb:1:s1:e2', 'show:tmdb:1:s1:e2', 'nonsense'].map((key) => ({ key, at }));
  expect(newChecks(checks, [seen('show:tmdb:1:s1:e1')])).toEqual([{ key: 'show:tmdb:1:s1:e2', at }]);
});

it('reads the props of a widget from the Android settings file', () => {
  const props = { small: false, shows: [], checked: [{ key: 'show:tmdb:1:s1:e2', at: "Tom & Jerry's <\"é😀\n>" }] };
  const escaped = JSON.stringify(props).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;').replace(/😀/g, '&#128512;');
  const xml = `<map><string name="__expo_widgets_OneShow_props">{}</string><string name="__expo_widgets_UpNext_props">${escaped}</string></map>`;
  expect(propsInSettingsFile(xml, 'UpNext')).toEqual(props);
  expect(propsInSettingsFile(xml, 'Other')).toBeNull();
});
