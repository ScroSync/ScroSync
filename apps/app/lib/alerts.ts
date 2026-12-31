import { calendar, showKeyOf } from '@scrosync/core';
import type { LibraryData } from '@/storage/library';
import { episodeRange } from './media';

export const ALERT_TIMES = { airs: 'When it airs', hour: 'An hour later', morning: 'The next morning' };

/** What the user wants to hear about, kept on this device. */
export interface AlertSettings {
  episodes: boolean;
  movies: boolean;
  when: keyof typeof ALERT_TIMES;
}

export const alertSettings = (saved: string | null | undefined): AlertSettings => ({ episodes: false, movies: false, when: 'airs', ...(JSON.parse(saved ?? '{}') as Partial<AlertSettings>) });

export interface Alert {
  at: Date;
  title: string;
  body: string;
  /** The title a tap opens. */
  key: string;
}

/** iOS keeps 64 waiting notifications per app and drops the rest. */
const MAX_ALERTS = 60;

/** The notifications for the next 30 days, soonest first. Episodes of a show that come out together share one. */
export function planAlerts(data: Pick<LibraryData, 'states' | 'meta' | 'hideSpoilers'>, today: string, want: AlertSettings, now = new Date()): Alert[] {
  const groups = new Map<string, { at: Date; entries: ReturnType<typeof calendar> }>();
  for (const e of calendar(data.states, data.meta, today, 30, 1)) {
    if (e.watched || !(e.kind === 'movie' ? want.movies : want.episodes)) continue;
    // Without a time of day, nine in the morning. No "Z": that is the user's own morning.
    const at = new Date(e.airsAt ?? `${e.date}T09:00:00`);
    if (e.kind === 'episode' && want.when === 'morning') {
      const aired = at.getTime();
      at.setHours(9, 0, 0, 0);
      if (at.getTime() <= aired) at.setDate(at.getDate() + 1);
    } else if (e.airsAt && want.when === 'hour') at.setHours(at.getHours() + 1);
    if (at <= now) continue;
    const id = `${showKeyOf(e.key) ?? e.key} ${at.getTime()}`;
    const group = groups.get(id);
    if (group) group.entries.push(e);
    else groups.set(id, { at, entries: [e] });
  }
  return [...groups.values()]
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, MAX_ALERTS)
    .map(({ at, entries }) => {
      const [first] = entries as [(typeof entries)[number]];
      const range = first.kind === 'episode' ? episodeRange(entries.map((e) => ({ canonicalKey: e.key }))) : '';
      const body =
        first.kind === 'movie' ? 'Out today'
        : entries.length > 1 ? `${entries.length} new episodes · ${range}`
        : `${range}${first.episodeName && !data.hideSpoilers ? ` · ${first.episodeName}` : ''}`;
      return { at, title: first.title, body, key: showKeyOf(first.key) ?? first.key };
    });
}
