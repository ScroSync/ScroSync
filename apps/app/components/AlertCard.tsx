import { useState } from 'react';
import { Linking, View } from 'react-native';
import { Button, Card, Choices, Divider, ListRow, Toggle, Txt } from '@/components/ui';
import { ALERT_TIMES, alertSettings, type AlertSettings } from '@/lib/alerts';
import { saveAlerts } from '@/storage/device';
import { useLive, useServices } from '@/storage/ServicesProvider';

/** Notifications in Settings. The phone plans them by itself, from the library it has. */
export function AlertCard() {
  const s = useServices();
  const saved = useLive((x) => x.store.getMeta('alerts'));
  const [refused, setRefused] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const want = alertSettings(saved);
  const change = (next: Partial<AlertSettings>) => void saveAlerts(s, { ...want, ...next }).then((ok) => setRefused(!ok));
  const row = (label: string, hint: string, key: 'episodes' | 'movies') => (
    <View className="flex-row items-center gap-3 px-4 py-3">
      <View className="flex-1 gap-0.5">
        <Txt>{label}</Txt>
        <Txt variant="sub" tone="muted">{hint}</Txt>
      </View>
      <Toggle label={label} value={want[key]} onChange={(on) => change({ [key]: on })} />
    </View>
  );
  return (
    <>
      <Card padded={false}>
        {row('New episodes', 'Of shows you watch, not those on hold', 'episodes')}
        <Divider inset={16} />
        {row('Movie releases', 'Of movies on your watchlist', 'movies')}
        {want.episodes ? (
          <>
            <Divider inset={16} />
            <ListRow title="Time" sub={ALERT_TIMES[want.when]} right="chevron" onPress={() => setChoosing(true)} />
          </>
        ) : null}
      </Card>
      {refused ? (
        <Card>
          <Txt variant="sub" tone="muted">Notifications are off for ScroSync in the settings of your phone. Allow them there, then switch this on again.</Txt>
          <Button size="sm" kind="outline" label="Open phone settings" onPress={() => void Linking.openSettings()} />
        </Card>
      ) : null}
      <Txt variant="sub" tone="muted" className="px-1">Your phone plans these by itself. Without a known time, they come at 9:00.</Txt>
      {choosing ? (
        <Choices
          title="Time"
          items={(Object.keys(ALERT_TIMES) as AlertSettings['when'][]).map((value) => ({ value, label: ALERT_TIMES[value] }))}
          value={want.when}
          onPick={(when) => change({ when })}
          onClose={() => setChoosing(false)}
        />
      ) : null}
    </>
  );
}
