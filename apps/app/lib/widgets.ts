import { parseCanonicalKey, upNext } from '@scrosync/core';
import type { LibraryData } from '@/storage/library';

/** What a home screen widget draws. It lives on without the app: a check moves the show to its next episode and waits here to be collected. */
export interface WidgetProps {
  /** One show with a large picture, or a list of two. */
  small: boolean;
  shows: WidgetShow[];
  checked: { key: string; at: string }[];
}

export interface WidgetShow {
  key: string;
  title: string;
  /** Opens the show in the app. */
  url: string;
  /** Local files; empty without a picture, as iOS cannot store null. */
  poster: string;
  wide: string;
  next: { key: string; label: string }[];
}

/** The first shows of Up next, each with the aired episodes that follow. More than fit, so that checks can go on without the app. */
export function widgetShows(data: Pick<LibraryData, 'states' | 'meta'>, today: string) {
  const watched = new Set(data.states.filter((x) => x.status === 'completed').map((x) => x.canonicalKey));
  return upNext(data.states, data.meta, { today }).slice(0, 8).map((u) => {
    const meta = data.meta.get(u.showKey)!;
    return {
      key: u.showKey,
      title: u.title,
      url: `scrosync:///item/${encodeURIComponent(u.showKey)}`,
      posterPath: meta.posterPath,
      backdropPath: meta.backdropPath,
      next: meta.episodes
        .filter((e) => e.airDate && e.airDate <= today && (e.season - u.next.season || e.episode - u.next.episode) >= 0)
        .sort((a, b) => a.season - b.season || a.episode - b.episode)
        .map((e) => ({ key: `${u.showKey}:s${e.season}:e${e.episode}`, label: `S${e.season} · E${e.episode}` }))
        .filter((e) => !watched.has(e.key))
        .slice(0, 10),
    };
  });
}

/** The checks of every widget that the library does not have yet, each episode once. */
export function newChecks(checked: WidgetProps['checked'], states: LibraryData['states']): WidgetProps['checked'] {
  const seen = new Set(states.filter((x) => x.status === 'completed').map((x) => x.canonicalKey));
  return checked.filter((c) => {
    if (seen.has(c.key) || !parseCanonicalKey(c.key)) return false;
    seen.add(c.key);
    return true;
  });
}

/** Android keeps the props of a widget in the app's own settings file, and expo-widgets has no call that reads them. */
export function propsInSettingsFile(xml: string, name: string): WidgetProps | null {
  const value = new RegExp(`<string name="__expo_widgets_${name}_props">([^<]*)</string>`).exec(xml)?.[1];
  if (!value) return null;
  const entities: Record<string, string> = { quot: '"', amp: '&', lt: '<', gt: '>', apos: "'" };
  return JSON.parse(value.replace(/&(?:#(\d+)|(\w+));/g, (_, code: string | undefined, name: string) => (code ? String.fromCodePoint(Number(code)) : (entities[name] ?? '')))) as WidgetProps;
}
