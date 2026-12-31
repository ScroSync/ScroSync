import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { calendar, showKeyOf, type CalendarEntry } from '@scrosync/core';
import { useWatched } from '@/components/title/Watched';
import { Badge, Button, Card, Empty, Loading, Poster, Screen, Segmented, Txt } from '@/components/ui';
import { idsOf } from '@/lib/media';
import { today, useLibrary, useServices } from '@/storage/ServicesProvider';

export default function Calendar() {
  const s = useServices();
  const data = useLibrary();
  const { mark } = useWatched();
  const [tab, setTab] = useState(1);
  if (!data) return <Loading />;
  const now = today();
  const recent = tab === 0;
  const all = calendar(data.states, data.meta, now, recent ? 0 : 30, recent ? 14 : 0);
  // Today is in both: what is out already can be checked off, and what comes tonight is still to come.
  const days = [...new Set(all.map((e) => e.date))];
  if (recent) days.reverse();
  const label = (d: string) =>
    new Date(`${d}T12:00:00Z`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
  const time = (e: CalendarEntry) => (e.airsAt ? new Date(e.airsAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : null);
  const line = (e: CalendarEntry) =>
    e.kind === 'episode' ? [`S${e.season}`, `E${e.episode}`, data.hideSpoilers && !e.watched ? null : e.episodeName, time(e)].filter(Boolean).join(' · ') : 'Movie release';

  return (
    <Screen back="Home" title="Calendar" onRefresh={() => void s.sync()} refreshing={s.syncing}>
      <Segmented items={['Recent', 'Upcoming']} value={tab} onChange={setTab} />
      <Txt tone="muted">{recent ? 'Episodes and releases of the last 14 days' : 'Next 30 days of episodes and releases'}</Txt>
      {days.length === 0 ? (
        <Empty art="empty-calendar" title={recent ? 'Nothing new lately' : 'Nothing scheduled'}>New episodes of shows you watch and watchlisted movie releases appear here.</Empty>
      ) : null}
      {days.map((d) => (
        <View key={d} className="gap-2">
          {d === now ? <Badge label={`Today · ${label(d)}`} /> : <Txt variant="sub" tone="muted" weight={700}>{label(d)}</Txt>}
          {all
            .filter((e) => e.date === d)
            .map((e) => (
              <Card
                key={`${e.key}:${e.season}:${e.episode}`}
                onPress={() => router.push({ pathname: '/item/[key]', params: { key: showKeyOf(e.key) ?? e.key } })}
                className="flex-row items-center gap-3"
              >
                <Poster path={e.posterPath} size={44} />
                <View className="flex-1 gap-0.5">
                  <Txt variant="headline" numberOfLines={1}>{e.title}</Txt>
                  <Txt variant="sub" tone="muted" numberOfLines={1}>{line(e)}</Txt>
                </View>
                {e.premiere ? <Badge label={e.season === 1 ? 'New show' : 'New season'} /> : null}
                {recent && e.kind === 'episode' ? (
                  <Button
                    size="sm"
                    kind={e.watched ? 'primary' : 'secondary'}
                    icon="check"
                    accessibilityLabel={e.watched ? `Mark ${e.title} S${e.season} E${e.episode} unwatched` : `Mark ${e.title} S${e.season} E${e.episode} watched`}
                    onPress={() => {
                      const ids = idsOf(e.key, data.meta.get(showKeyOf(e.key)!));
                      if (e.watched) void s.library.markUnwatched(e.key);
                      else if (ids) mark([{ ids, released: e.date }], `S${e.season} · E${e.episode} watched`);
                    }}
                  />
                ) : null}
              </Card>
            ))}
        </View>
      ))}
    </Screen>
  );
}
