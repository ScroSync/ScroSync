import { useState } from 'react';
import { Linking, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { Artwork, Button, Card, Chip, Chips, Divider, Empty, Icon, Loading, Poster, Progress, Screen, Section, Segmented, Ticks, Txt, useTheme } from '@/components/ui';
import { LibraryLists } from '@/components/library/LibraryLists';
import { LibraryVideos } from '@/components/library/LibraryVideos';
import { openInLabel, useOpenIn } from '@/components/title/OpenInButton';
import { STATUS_LABEL, libraryEntries, videosOf, type Entry } from '@/lib/media';
import { today, useLibrary, useServices } from '@/storage/ServicesProvider';

const FILTERS: { label: string; test: (e: Entry) => boolean }[] = [
  { label: 'All', test: () => true },
  { label: 'Watching', test: (e) => e.status === 'in_progress' },
  { label: 'Completed', test: (e) => e.status === 'completed' },
  { label: 'Watchlist', test: (e) => e.status === 'plan_to_watch' },
  { label: 'Dropped', test: (e) => e.status === 'dropped' },
  { label: 'Rated', test: (e) => e.rating != null },
];

const SEGMENTS = ['Shows', 'Movies', 'Videos', 'Lists'];
const KIND_FILTERS: Record<number, (e: Entry) => boolean> = {
  0: (e) => e.kind === 'show',
  1: (e) => e.kind === 'movie',
};

export default function Library() {
  const s = useServices();
  const data = useLibrary();
  const t = useTheme();
  const serviceOf = useOpenIn(data?.events);
  const { width } = useWindowDimensions();
  const [seg, setSeg] = useState(0);
  const [grid, setGrid] = useState(true);
  const [filter, setFilter] = useState(0);
  if (!data) return <Loading />;
  const all = libraryEntries(data, today());
  const videos = videosOf(data.events);
  const titles = KIND_FILTERS[seg];
  const ofKind = titles ? all.filter(titles) : [];
  const entries = ofKind.filter(FILTERS[filter]!.test);
  // "All" is the front page: the last title watched and a shelf per status. The list view and every other filter show plain entries.
  const front = grid && filter === 0;
  const last = ofKind.find((e) => e.playCount > 0 || e.status === 'in_progress');
  const service = last ? serviceOf(last.key) : null;
  const meta = (e: Entry) =>
    [e.kind === 'movie' ? 'Movie' : 'Show', STATUS_LABEL[e.status ?? ''], e.kind === 'movie' && e.playCount > 1 ? `${e.playCount} plays` : null, e.kind === 'show' && e.playCount ? `${e.playCount} episodes` : null, e.rating ? `★ ${e.rating}` : null]
      .filter(Boolean)
      .join(' · ');
  const open = (e: Entry) => router.push({ pathname: '/item/[key]', params: { key: e.key } });

  // Responsive poster grid: 3 columns on phones, up to 5 on wide web content, capped at 170 px per poster.
  const contentWidth = Math.min(width, 900) - 40;
  const columns = contentWidth >= 760 ? 5 : contentWidth >= 540 ? 4 : 3;
  const cell = Math.min(170, Math.floor((contentWidth - 12 * (columns - 1)) / columns));

  return (
    <Screen
      title="Library"
      actions={!titles ? [] : [{ icon: grid ? 'rows-3' : 'layout-grid', label: grid ? 'Show as list' : 'Show as grid', onPress: () => setGrid(!grid) }]}
      onRefresh={() => void s.sync()}
      refreshing={s.syncing}
      glow={last?.posterPath ?? null}
    >
      <Segmented items={SEGMENTS} value={seg} onChange={setSeg} />
      {seg === 2 ? (
        <LibraryVideos videos={videos} />
      ) : seg === 3 ? (
        <LibraryLists />
      ) : (
        <>
          {front ? null : (
            <Chips active={filter}>
              {FILTERS.map((f, i) => (
                <Chip key={f.label} label={f.label} active={i === filter} onPress={() => setFilter(i)} />
              ))}
            </Chips>
          )}
          {entries.length === 0 ? (
            all.length === 0 && videos.length === 0 && filter === 0 ? (
              <Empty art="empty-library" title="Your library is empty" actions={<Button icon="search" label="Search for a show" onPress={() => router.push('/search')} />}>
                Titles you watch or add to your watchlist appear here.
              </Empty>
            ) : (
              <Empty icon="library">No titles here yet.</Empty>
            )
          ) : null}
          {front ? (
            <>
              {last ? (
                <Artwork art={data.meta.get(last.key)} height={156} onPress={() => open(last)} accessibilityLabel={`Last watched: ${last.title}`}>
                  <View pointerEvents="box-none" className="flex-row items-end gap-4">
                    <View pointerEvents="none" className="flex-1 gap-1">
                      <Txt variant="sub" tone="white" weight={600} className="opacity-80">Last watched</Txt>
                      <Txt variant="hero" tone="white" numberOfLines={1} className="text-[23px] leading-[29px]">{last.title}</Txt>
                      {last.progressPct != null ? <Progress pct={last.progressPct} onArt /> : null}
                    </View>
                    {service ? <Button icon="play" accessibilityLabel={openInLabel(service)} className="h-12 w-12" onPress={() => void Linking.openURL(service.url)} /> : null}
                  </View>
                </Artwork>
              ) : null}
              {FILTERS.map((f, i) => {
                const shelf = i === 0 ? [] : ofKind.filter(f.test);
                if (shelf.length === 0) return null;
                return (
                  <View key={f.label} className="gap-3">
                    <Section title={f.label} action={`All ${shelf.length}`} onAction={() => setFilter(i)} />
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-5" contentContainerClassName="gap-3 px-5">
                      {shelf.slice(0, 12).map((e) => (
                        <Pressable key={e.key} testID={`library-item-${e.key}`} onPress={() => open(e)} accessibilityRole="button" accessibilityLabel={e.title} className="w-[108px] gap-2 active:opacity-80">
                          <Poster size={108} path={e.posterPath} />
                          <Txt variant="sub" weight={700} numberOfLines={1}>{e.title}</Txt>
                          {e.status === 'in_progress' && e.season ? <Ticks watched={e.season.watched} aired={e.season.aired} /> : null}
                        </Pressable>
                      ))}
                    </ScrollView>
                  </View>
                );
              })}
            </>
          ) : grid ? (
            <View className="flex-row flex-wrap gap-3">
              {entries.map((e) => (
                <Pressable key={e.key} testID={`library-item-${e.key}`} onPress={() => open(e)} accessibilityRole="button" accessibilityLabel={e.title} style={{ width: cell }} className="gap-1.5 active:opacity-80">
                  <Poster size={cell} path={e.posterPath} />
                  <Txt variant="sub" weight={700} numberOfLines={1}>{e.title}</Txt>
                  {e.progressPct != null ? <Progress pct={e.progressPct} /> : null}
                </Pressable>
              ))}
            </View>
          ) : (
            <Card padded={false}>
              {entries.map((e, i) => (
                <View key={e.key}>
                  {i > 0 ? <Divider inset={76} /> : null}
                  <Pressable testID={`library-item-${e.key}`} onPress={() => open(e)} accessibilityRole="button" accessibilityLabel={e.title} className="flex-row items-center gap-3 px-4 py-2.5 active:opacity-80">
                    <Poster size={44} path={e.posterPath} />
                    <View className="flex-1 gap-1">
                      <Txt variant="headline" numberOfLines={1}>{e.title}</Txt>
                      <Txt variant="sub" tone="muted">{meta(e)}</Txt>
                      {e.progressPct != null ? <Progress pct={e.progressPct} /> : null}
                    </View>
                    <Icon name="chevron-right" size={20} color={t.muted} />
                  </Pressable>
                </View>
              ))}
            </Card>
          )}
        </>
      )}
    </Screen>
  );
}
