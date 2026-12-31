import { localDateBucket, type CustomList, type ListItem, type LocalStore, type MediaState, type Metadata, type WatchEvent } from '@scrosync/core';
import { withPlayDates } from '@/lib/media';

export const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
export const today = () => localDateBucket(new Date(), timeZone);

export interface LibraryData {
  states: MediaState[];
  events: WatchEvent[];
  meta: Map<string, Metadata>;
  lists: CustomList[];
  items: ListItem[];
  /** Episodes the user has not watched keep their name, picture and text to themselves. */
  hideSpoilers?: boolean;
}

/** Everything the dashboard screens, notifications and widgets compute from, loaded in one pass. */
export async function loadLibrary(store: LocalStore): Promise<LibraryData> {
  const [states, events, docs, lists, items, spoilers] = await Promise.all([
    store.states(),
    store.all('watch_events'),
    store.allDocs<Metadata>('media_metadata_cache'),
    store.all('custom_lists'),
    store.all('list_items'),
    store.getMeta('hideSpoilers'),
  ]);
  const plays = events.filter((x) => !x.deleted);
  return {
    states: withPlayDates(states.filter((x) => !x.deleted), plays),
    events: plays,
    meta: new Map(docs.map((d) => [d.key, d.data])),
    lists: lists.filter((x) => !x.deleted),
    items: items.filter((x) => !x.deleted),
    hideSpoilers: spoilers === '1',
  };
}
