import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import * as Notifications from 'expo-notifications';
import { widgetsDirectory } from 'expo-widgets';
import { posterUri } from '@/components/ui/Surfaces';
import { alertSettings, planAlerts, type AlertSettings } from '@/lib/alerts';
import { idsOf } from '@/lib/media';
import { newChecks, propsInSettingsFile, widgetShows, type WidgetProps } from '@/lib/widgets';
import { WIDGETS } from '@/widgets';
import { IMAGE_CACHE_MAX_AGE_MS } from './compliance';
import { loadLibrary, today, type LibraryData } from './library';
import type { Services } from './services';

const CHANNEL = 'releases';

/** One at a time: two runs at once would plan every notification twice. */
let last: Promise<unknown> = Promise.resolve();
const inTurn = <T>(run: () => Promise<T>): Promise<T> => {
  const next = last.then(run);
  last = next.catch(() => undefined);
  return next;
};

/** Puts episodes checked off on a widget into the library. Call it before a sync, so that they go out with it. */
export const collectChecks = (s: Services) => inTurn(() => collect(s)).catch(() => undefined);

/** Plans the notifications again and draws the widgets again, from the library on this device. */
export const refreshDevice = (s: Services) =>
  inTurn(async () => {
    await collect(s);
    const data = await loadLibrary(s.store);
    await plan(s, data);
    await draw(s, data);
  }).catch(() => undefined);

/** For signing out: nothing of the library stays on the home screen or among the waiting notifications. */
export const clearDevice = () =>
  inTurn(async () => {
    await Notifications.cancelAllScheduledNotificationsAsync();
    await Notifications.dismissAllNotificationsAsync();
    for (const { widget, small } of WIDGETS) widget.updateSnapshot({ small, shows: [], checked: [] });
    for (const file of new Directory(widgetsDirectory).list()) file.delete();
  });

/** False when the phone does not let ScroSync notify. Asks only when something is switched on. */
export async function saveAlerts(s: Services, want: AlertSettings): Promise<boolean> {
  if (want.episodes || want.movies) {
    // Android shows its question only once there is a channel.
    if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'New releases', importance: Notifications.AndroidImportance.DEFAULT });
    if (!(await Notifications.requestPermissionsAsync()).granted) return false;
  }
  await s.store.setMeta('alerts', JSON.stringify(want));
  await refreshDevice(s);
  return true;
}

async function storedProps({ name, widget }: (typeof WIDGETS)[number]): Promise<WidgetProps | null> {
  if (Platform.OS === 'ios') return (await widget.getTimeline())[0]?.props ?? null;
  const file = new File(Paths.document.parentDirectory, 'shared_prefs', 'expo.modules.widgets.xml');
  return file.exists ? propsInSettingsFile(await file.text(), name) : null;
}

async function collect(s: Services): Promise<void> {
  const found: WidgetProps['checked'] = [];
  for (const w of WIDGETS) {
    const props = await storedProps(w);
    if (props?.checked.length) found.push(...props.checked);
  }
  if (found.length === 0) return;
  const { states, meta } = await loadLibrary(s.store);
  for (const { key, at } of newChecks(found, states)) await s.library.markWatched(idsOf(key, meta.get(key.replace(/:s\d+:e\d+$/, '')))!, at);
  // Now they are in the library. Left in the widget, they would undo a later "not watched".
  for (const w of WIDGETS) {
    const props = await storedProps(w);
    if (props?.checked.length) w.widget.updateSnapshot({ ...props, checked: props.checked.filter((c) => !found.some((f) => f.key === c.key && f.at === c.at)) });
  }
}

async function plan(s: Services, data: LibraryData): Promise<void> {
  const want = alertSettings(await s.store.getMeta('alerts'));
  s.assertLive();
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const { at, title, body, key } of planAlerts(data, today(), want)) {
    await Notifications.scheduleNotificationAsync({
      content: { title, body, data: { key } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
    });
  }
}

async function draw(s: Services, data: LibraryData): Promise<void> {
  const dir = new Directory(widgetsDirectory);
  const used = new Set<string>();
  /** Widgets read pictures from files only. */
  const picture = async (uri: string | null): Promise<string> => {
    if (!uri) return '';
    const file = new File(dir, uri.replace(/[^\w.]/g, '_').slice(-80));
    used.add(file.uri);
    if (!file.exists || Date.now() - (file.modificationTime ?? 0) > IMAGE_CACHE_MAX_AGE_MS) await File.downloadFileAsync(uri, file, { idempotent: true }).catch(() => undefined);
    return file.exists ? file.uri : '';
  };
  const shows: WidgetProps['shows'] = [];
  for (const { posterPath, backdropPath, ...show } of widgetShows(data, today())) {
    // The wide pictures of TVmaze are originals, too large for a widget.
    const wide = backdropPath?.startsWith('/') ? backdropPath : posterPath;
    shows.push({ ...show, poster: await picture(posterUri(posterPath)), wide: await picture(posterUri(wide, 'w780')) });
  }
  s.assertLive();
  for (const { widget, small } of WIDGETS) widget.updateSnapshot({ small, shows, checked: [] });
  for (const file of dir.list()) if (!used.has(file.uri)) file.delete();
}
