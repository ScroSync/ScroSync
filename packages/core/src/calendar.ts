import type { MediaState, Metadata } from './schemas';
import { parseCanonicalKey, showKeyOf } from './ids';

export interface CalendarEntry {
  date: string;
  kind: 'episode' | 'movie';
  key: string;
  title: string;
  season?: number;
  episode?: number;
  episodeName?: string | null;
  posterPath?: string | null;
  /** The exact moment of an episode, when known. */
  airsAt?: string | null;
  /** First episode of a season. */
  premiere?: boolean;
  watched?: boolean;
}

const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/**
 * Upcoming episodes of shows the user is actively watching (any completed episode, not hidden/dropped)
 * and release dates of watchlisted movies, within [today - past, today + days].
 */
export function calendar(states: MediaState[], metadataByKey: Map<string, Metadata>, today: string, days = 30, past = 0): CalendarEntry[] {
  const start = addDays(today, -past);
  const end = addDays(today, days);
  const inWindow = (d: string | null | undefined): d is string => d != null && d >= start && d <= end;
  const active = new Set<string>();
  const watched = new Set<string>();
  const blocked = new Set<string>();
  const out: CalendarEntry[] = [];
  for (const s of states) {
    if (s.deleted) continue;
    const p = parseCanonicalKey(s.canonicalKey);
    if (!p) continue;
    if (p.kind === 'show' && p.season != null && s.status === 'completed') {
      active.add(showKeyOf(s.canonicalKey)!);
      watched.add(s.canonicalKey);
    }
    if (p.kind === 'show' && p.season == null && (s.hiddenFromProgress || s.status === 'dropped')) blocked.add(s.canonicalKey);
    if (p.kind === 'movie' && s.status === 'plan_to_watch') {
      const meta = metadataByKey.get(s.canonicalKey);
      if (meta && inWindow(meta.releaseDate)) {
        out.push({ date: meta.releaseDate, kind: 'movie', key: s.canonicalKey, title: meta.title ?? s.canonicalKey, posterPath: meta.posterPath });
      }
    }
  }
  for (const showKey of active) {
    if (blocked.has(showKey)) continue;
    const meta = metadataByKey.get(showKey);
    for (const e of meta?.episodes ?? []) {
      if (e.season === 0 || !inWindow(e.airDate)) continue;
      const key = `${showKey}:s${e.season}:e${e.episode}`;
      out.push({ date: e.airDate, kind: 'episode', key, title: meta?.title ?? showKey, season: e.season, episode: e.episode, episodeName: e.name, posterPath: meta?.posterPath, airsAt: e.airsAt, premiere: e.episode === 1, watched: watched.has(key) });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || (a.airsAt ?? '').localeCompare(b.airsAt ?? '') || a.title.localeCompare(b.title));
}
