import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { PROVIDERS } from '@scrosync/adapters';
import { RecapCard } from '@/components/stats/RecapCard';
import { Card, Divider, Loading, Poster, Progress, Screen, Section, Segmented, Txt } from '@/components/ui';
import { cn } from '@/lib/cn';
import { playsByMonth, statsOf, titleOf } from '@/lib/media';
import { timeZone, today, useLibrary } from '@/storage/ServicesProvider';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export default function Stats() {
  const data = useLibrary();
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState<number | undefined>(undefined);
  const [picked, setPicked] = useState<number | null>(null);
  if (!data) return <Loading />;
  const now = today();
  const stats = statsOf(data, now, timeZone, year);
  const yearIndex = year === thisYear ? 1 : year === thisYear - 1 ? 2 : 0;

  // Monthly activity bars (board S2): sum the daily heatmap into Jan–Dec for the chosen range.
  const byMonth = playsByMonth(stats.heatmap);
  const maxMonth = Math.max(1, ...byMonth);
  const month = picked ?? (year != null && year < thisYear ? 11 : new Date().getMonth());

  const playsLabel = (n: number) => `${n} play${n === 1 ? '' : 's'}`;

  const providers = Object.entries(stats.byProvider).sort((a, b) => b[1].plays - a[1].plays);
  const titles = Object.entries(stats.byTitle).sort((a, b) => b[1].minutes - a[1].minutes || b[1].plays - a[1].plays).slice(0, 5);
  const genres = Object.entries(stats.byGenre).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const genreTotal = Math.max(1, genres.reduce((sum, [, n]) => sum + n, 0));
  const numbers: [string, string][] = [
    ['episodes', String(stats.episodes)],
    ['movies', String(stats.movies)],
    ['longest streak', `${stats.longestDailyStreak} days`],
  ];

  return (
    <Screen glow={null} back="You" title={year != null ? `${year} in review` : 'Stats'}>
      <Segmented
        items={['All time', String(thisYear), String(thisYear - 1)]}
        value={yearIndex}
        onChange={(i) => {
          setYear(i === 0 ? undefined : i === 1 ? thisYear : thisYear - 1);
          setPicked(null);
        }}
      />
      {year != null && stats.plays > 0 ? (
        <RecapCard year={year} stats={stats} />
      ) : (
        <Card className="gap-4">
          <View className="flex-row items-baseline gap-3">
            <Txt weight={800} className="text-[60px] leading-[66px]">{Math.round(stats.minutes / 60).toLocaleString()}</Txt>
            <Txt tone="muted" weight={600} className="shrink text-[16px]">hours watched</Txt>
          </View>
          <Divider />
          <View className="flex-row gap-3">
            {numbers.map(([label, value]) => (
              <View key={label} className="flex-1 gap-0.5">
                <Txt variant="section">{value}</Txt>
                <Txt variant="sub" tone="muted">{label}</Txt>
              </View>
            ))}
          </View>
        </Card>
      )}

      <Section title="Activity" />
      <Card>
        <View className="flex-row items-baseline justify-between gap-3">
          <Txt variant="headline">{MONTHS[month]}{year == null ? <Txt variant="sub" tone="muted"> · all years</Txt> : null}</Txt>
          <Txt variant="headline" tone="link">{playsLabel(byMonth[month]!)}</Txt>
        </View>
        <View className="-mx-[3px] h-[128px] flex-row items-end">
          {byMonth.map((n, i) => {
            const height = n === 0 ? 2 : Math.max(4, Math.round((n / maxMonth) * 88));
            return (
              <Pressable
                key={i}
                onPress={() => setPicked(i)}
                accessibilityRole="button"
                accessibilityLabel={`${MONTHS[i]}, ${playsLabel(n)}`}
                accessibilityState={{ selected: i === month }}
                aria-pressed={i === month}
                className="h-full flex-1 items-center justify-end gap-1.5 px-[3px] active:opacity-80"
              >
                <View className="h-[92px] w-full justify-end">
                  <View style={{ height }} className={cn('w-full rounded-md', i === month ? 'bg-accent' : 'bg-accent-muted')} />
                </View>
                <Txt variant="sub" tone={i === month ? 'text' : 'muted'} weight={i === month ? 700 : 500} className="text-[11px] leading-4">{MONTHS[i]![0]}</Txt>
              </Pressable>
            );
          })}
        </View>
        <Txt variant="sub" tone="muted">
          Daily streak {stats.currentDailyStreak} (best {stats.longestDailyStreak}) · Weekly streak {stats.currentWeeklyStreak} (best {stats.longestWeeklyStreak})
        </Txt>
      </Card>

      {titles.length > 0 ? (
        <>
          <Section title="Most watched" />
          <Card className="gap-3">
            {titles.map(([key, v]) => (
              <Pressable key={key} onPress={() => router.push({ pathname: '/item/[key]', params: { key } })} accessibilityRole="button" className="flex-row items-center gap-3 active:opacity-80">
                <Poster size={40} path={data.meta.get(key)?.posterPath} />
                <View className="min-w-0 flex-1 gap-1.5">
                  <View className="flex-row justify-between gap-3">
                    <Txt weight={600} numberOfLines={1} className="flex-1">{titleOf(key, data.states.find((x) => x.canonicalKey === key), data.meta)}</Txt>
                    <Txt variant="sub" tone="muted">{v.minutes < 60 ? `${Math.round(v.minutes)} min` : `${Math.round(v.minutes / 60)} h`}</Txt>
                  </View>
                  <Progress pct={(v.minutes * 100) / Math.max(1, titles[0]![1].minutes)} height={6} />
                </View>
              </Pressable>
            ))}
          </Card>
        </>
      ) : null}

      <Section title="Top genres" />
      {genres.length === 0 ? (
        <Txt tone="muted">Genres appear once metadata is fetched.</Txt>
      ) : (
        <Card className="gap-3">
          {genres.map(([genre, n]) => {
            const pct = Math.round((n / genreTotal) * 100);
            return (
              <View key={genre} className="gap-1.5">
                <View className="flex-row justify-between gap-3">
                  <Txt weight={600} numberOfLines={1} className="flex-1">{genre}</Txt>
                  <Txt variant="sub" tone="muted">{pct}%</Txt>
                </View>
                <Progress pct={pct} height={6} />
              </View>
            );
          })}
        </Card>
      )}

      <Section title="By source" />
      <Card>
        {providers.length === 0 ? <Txt tone="muted">No plays yet.</Txt> : null}
        {providers.map(([p, v]) => (
          <View key={p} className="gap-1.5">
            <View className="flex-row justify-between gap-3">
              <Txt className="flex-1">{PROVIDERS[p]?.name ?? p}</Txt>
              <Txt variant="sub" tone="muted">{v.plays} plays{v.minutes > 0 ? ` · ${Math.round(v.minutes / 60)} h` : ''}</Txt>
            </View>
            <Progress pct={(v.plays / Math.max(1, stats.plays)) * 100} />
          </View>
        ))}
      </Card>
    </Screen>
  );
}
