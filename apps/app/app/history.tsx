import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { isVideo, parseCanonicalKey, type WatchEvent } from '@scrosync/core';
import { useWatched } from '@/components/title/Watched';
import { Button, Card, Chip, Chips, Divider, Empty, Icon, ListRow, Loading, Poster, Screen, Sheet, Txt, useTheme, useToast } from '@/components/ui';
import { byTitle, episodeRange, historyOf, titleOf } from '@/lib/media';
import { timeZone, today, useLibrary, useServices } from '@/storage/ServicesProvider';

const PAGE = 60;
const shift = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const ordinal = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;
const knownTime = (e: WatchEvent) => (Date.parse(e.watchedAt) % 86_400_000 === 0 ? null : new Date(e.watchedAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }));

/** Every finished play by day. The episodes of a show on one day are one row that opens. */
export default function History() {
  const s = useServices();
  const t = useTheme();
  const toast = useToast();
  const { changeDate } = useWatched();
  const data = useLibrary();
  const [range, setRange] = useState(0);
  const [rows, setRows] = useState(PAGE);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [chosen, setChosen] = useState<WatchEvent | null>(null);
  if (!data) return <Loading />;
  const now = today();
  const all = historyOf(data.events, timeZone);
  const monday = shift(now, -((new Date(`${now}T00:00:00Z`).getUTCDay() + 6) % 7));
  const years = [...new Set(all.map((d) => d.day.slice(0, 4)))];
  const ranges = [
    { label: 'All', from: '', to: '9' },
    { label: 'This week', from: monday, to: now },
    { label: 'This month', from: `${now.slice(0, 7)}-01`, to: now },
    ...years.map((y) => ({ label: y, from: `${y}-01-01`, to: `${y}-12-31` })),
  ];
  const { from, to } = ranges[range] ?? ranges[0]!;

  // How many times a title was watched up to and including a play.
  const nth = new Map<string, number>();
  const counts = new Map<string, number>();
  for (const { plays } of [...all].reverse()) {
    for (const e of [...plays].reverse()) {
      if (!e.canonicalKey) continue;
      const n = (counts.get(e.canonicalKey) ?? 0) + 1;
      counts.set(e.canonicalKey, n);
      nth.set(e.clientEventId, n);
    }
  }

  // An import can put thousands of plays on one day, so rows are counted, not days.
  let room = rows;
  const days = [];
  for (const d of all) {
    if (d.day < from || d.day > to) continue;
    if (room <= 0) break;
    const groups = byTitle(d.plays);
    days.push({ ...d, groups: groups.slice(0, room) });
    room -= groups.length;
  }

  const dayName = (day: string) =>
    day === now
      ? 'Today'
      : day === shift(now, -1)
        ? 'Yesterday'
        : new Date(`${day}T12:00:00Z`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC', ...(day.slice(0, 4) === now.slice(0, 4) ? {} : { year: 'numeric' }) });
  const metaOf = (e: WatchEvent) => data.meta.get(e.canonicalKey ? e.canonicalKey.replace(/:s\d+:e\d+$/, '') : '');
  const nameOf = (e: WatchEvent) => (e.canonicalKey ? titleOf(e.canonicalKey, undefined, data.meta).replace(/ · S\d+E\d+$/, '') : (e.title ?? e.seriesTitle ?? 'Unknown title'));
  const detail = (e: WatchEvent, withName: boolean) => {
    const p = e.canonicalKey ? parseCanonicalKey(e.canonicalKey) : null;
    const times = nth.get(e.clientEventId) ?? 1;
    const name = withName && p?.season != null ? metaOf(e)?.episodes.find((x) => x.season === p.season && x.episode === p.episode)?.name : null;
    const kind = p?.season != null ? `S${p.season} · E${p.episode}` : p ? (p.kind === 'movie' ? 'Movie' : 'Show') : isVideo(e) ? 'Video' : 'Not matched yet';
    return [kind, name, times > 1 ? `${ordinal(times)} time` : null, knownTime(e)].filter(Boolean).join(' · ');
  };
  const releaseOf = (e: WatchEvent) => {
    const p = parseCanonicalKey(e.canonicalKey!);
    const meta = metaOf(e);
    const day = p?.season != null ? meta?.episodes.find((x) => x.season === p.season && x.episode === p.episode)?.airDate : meta?.releaseDate;
    return day?.length === 10 ? day : null;
  };
  const more = (e: WatchEvent) => (
    <Pressable onPress={() => setChosen(e)} accessibilityRole="button" accessibilityLabel={`Change ${nameOf(e)}, ${detail(e, false)}`} hitSlop={4} className="h-9 w-9 items-center justify-center active:opacity-70">
      <Icon name="ellipsis" size={20} color={t.muted} />
    </Pressable>
  );

  const row = (day: string, key: string, plays: WatchEvent[]) => {
    const first = plays[0]!;
    const group = plays.length > 1;
    const id = `${day}|${key}`;
    const isOpen = open.has(id);
    const press = () => {
      if (group) setOpen(new Set(isOpen ? [...open].filter((x) => x !== id) : [...open, id]));
      else if (first.canonicalKey) router.push({ pathname: '/item/[key]', params: { key } });
      else if (isVideo(first) && first.providerItemId) void Linking.openURL(`https://www.youtube.com/watch?v=${encodeURIComponent(first.providerItemId)}`);
      else router.push('/review');
    };
    const isShow = parseCanonicalKey(first.canonicalKey ?? '')?.season != null;
    return (
      <View key={key}>
        <View className="flex-row items-center gap-2 py-2.5 pl-3.5 pr-2">
          <Pressable onPress={press} accessibilityRole="button" accessibilityLabel={nameOf(first)} accessibilityState={group ? { expanded: isOpen } : undefined} aria-expanded={group ? isOpen : undefined} className="min-w-0 flex-1 flex-row items-center gap-3 active:opacity-80">
            {isVideo(first) ? (
              <View className="h-[42px] w-[42px] items-center justify-center rounded-[10px] bg-surface-2">
                <Icon name="play" size={18} color={t.muted} />
              </View>
            ) : (
              <Poster size={42} path={metaOf(first)?.posterPath} />
            )}
            <View className="min-w-0 flex-1 gap-0.5">
              <Txt variant="headline" numberOfLines={1}>{nameOf(first)}</Txt>
              <Txt variant="sub" tone="muted" numberOfLines={1}>{group ? `${plays.length} ${isShow ? 'episodes' : 'plays'}${isShow ? ` · ${episodeRange(plays)}` : ''}` : detail(first, true)}</Txt>
            </View>
            {group ? (
              <View className="h-9 w-9 items-center justify-center">
                <Icon name={isOpen ? 'chevron-up' : 'chevron-down'} size={20} color={t.muted} />
              </View>
            ) : null}
          </Pressable>
          {group ? null : more(first)}
        </View>
        {isOpen && group
          ? plays.map((e) => (
              <View key={e.clientEventId} className="min-h-11 flex-row items-center gap-2 pl-[70px] pr-2">
                <Txt variant="sub" numberOfLines={1} className="flex-1">{detail(e, true)}</Txt>
                {more(e)}
              </View>
            ))
          : null}
      </View>
    );
  };

  return (
    <Screen back="You" title="History" onRefresh={() => void s.sync()} refreshing={s.syncing}>
      <Chips active={range}>
        {ranges.map((r, i) => (
          <Chip
            key={r.label}
            label={r.label}
            active={i === range}
            onPress={() => {
              setRange(i);
              setRows(PAGE);
            }}
          />
        ))}
      </Chips>
      {days.length === 0 ? <Empty icon="history" title="No plays here">What you finish watching appears here, day by day.</Empty> : null}
      {days.map((d) => (
        <View key={d.day} className="gap-2">
          <View className="flex-row items-baseline justify-between gap-3">
            <Txt weight={700} accessibilityRole="header">{dayName(d.day)}</Txt>
            <Txt variant="sub" tone="muted">{d.plays.length} play{d.plays.length === 1 ? '' : 's'}</Txt>
          </View>
          <Card padded={false}>
            {d.groups.map((g, i) => (
              <View key={g.key}>
                {i > 0 ? <Divider inset={70} /> : null}
                {row(d.day, g.key, g.plays)}
              </View>
            ))}
          </Card>
        </View>
      ))}
      {room <= 0 ? <Button kind="secondary" label="Show more" onPress={() => setRows(rows + PAGE)} /> : null}

      <Sheet visible={chosen != null} onClose={() => setChosen(null)}>
        {chosen ? (
          <>
            <View className="gap-0.5">
              <Txt variant="headline" numberOfLines={1}>{nameOf(chosen)}</Txt>
              <Txt variant="sub" tone="muted" numberOfLines={1}>{detail(chosen, true)}</Txt>
            </View>
            <Card padded={false} tone="surface2">
              {chosen.canonicalKey ? (
                <>
                  <ListRow
                    icon="calendar-days"
                    tile="gray"
                    title="Change its date"
                    onPress={() => {
                      setChosen(null);
                      const p = parseCanonicalKey(chosen.canonicalKey!);
                      changeDate(chosen, releaseOf(chosen), p?.season != null ? `S${p.season} · E${p.episode} watched` : `${nameOf(chosen)} watched`);
                    }}
                  />
                  <Divider inset={58} />
                </>
              ) : null}
              <ListRow
                icon="trash-2"
                tile="danger"
                title="Remove this play"
                destructive
                onPress={() => {
                  setChosen(null);
                  const undo = s.library.removePlay(chosen);
                  toast({ message: 'Play removed', actions: [{ label: 'Undo', onPress: () => void undo.then((run) => run()) }] });
                }}
              />
            </Card>
          </>
        ) : null}
      </Sheet>
    </Screen>
  );
}
