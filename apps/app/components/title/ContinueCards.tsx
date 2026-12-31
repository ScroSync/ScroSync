import { Linking, ScrollView, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { parseCanonicalKey, showKeyOf, type MediaState, type UpNextEntry } from '@scrosync/core';
import { Artwork, Button, Progress, Txt } from '@/components/ui';
import { openInLabel, useOpenIn } from '@/components/title/OpenInButton';
import { titleOf } from '@/lib/media';
import type { LibraryData } from '@/storage/ServicesProvider';

/** A half-watched title (`state`), or the next episode of a show when nothing is half-watched. */
export interface ContinueItem {
  key: string;
  state?: MediaState;
  next?: UpNextEntry;
}

const GAP = 12;

/** Home's Continue card. Several half-watched titles sit side by side, and the next one shows at the edge. */
export function ContinueCards({ items, data, onWatched }: { items: ContinueItem[]; data: LibraryData; onWatched: (item: ContinueItem) => void }) {
  const serviceOf = useOpenIn(data.events);
  const { width: windowWidth } = useWindowDimensions();
  const width = Math.min(windowWidth - 80, 400);

  const cards = items.map((item) => {
    const { key, state, next } = item;
    const open = () => router.push({ pathname: '/item/[key]', params: { key } });
    const service = serviceOf(key);
    const showKey = showKeyOf(key) ?? key;
    const meta = data.meta.get(showKey);
    const title = titleOf(showKey, state, data.meta);
    const at = next?.next ?? parseCanonicalKey(key);
    const name = data.hideSpoilers ? null : meta?.episodes.find((e) => e.season === at?.season && e.episode === at?.episode)?.name;
    const pct = state?.maxProgressPct ?? 0;
    return (
      <View key={key} style={items.length > 1 ? { width } : undefined} className="web:snap-start">
        <Artwork art={meta} onPress={open} accessibilityLabel={`${state ? 'Continue' : 'Next'}: ${title}`}>
          <View pointerEvents="none" className="gap-1.5">
            <Txt variant="hero" tone="white" numberOfLines={1} className="text-[25px] leading-[31px]">{title}</Txt>
            <View className="flex-row gap-3">
              <Txt tone="white" numberOfLines={1} className="flex-1 text-[14px] opacity-80">
                {at?.season != null ? [`S${at.season}`, `E${at.episode}`, name].filter(Boolean).join(' · ') : parseCanonicalKey(key)?.kind === 'show' ? 'Show' : 'Movie'}
              </Txt>
              <Txt tone="white" weight={700} className="text-[14px]">{state ? `${Math.round(pct)}%` : `${next!.progress.watched}/${next!.progress.aired}`}</Txt>
            </View>
            <Progress pct={state ? pct : next!.progress.pct} height={5} onArt />
          </View>
          <View pointerEvents="box-none" className="mt-3 flex-row gap-2">
            {service ? (
              <Button icon="play" label={openInLabel(service)} className="h-11 flex-1 px-2.5" onPress={() => void Linking.openURL(service.url)} />
            ) : (
              <Button label="Details" className="h-11 flex-1" onPress={open} />
            )}
            <Button kind="glass" icon="check" accessibilityLabel="Mark watched" className="h-11 w-11" onPress={() => onWatched(item)} />
          </View>
        </Artwork>
      </View>
    );
  });

  if (cards.length === 1) return cards[0];
  return (
    <ScrollView
      testID="continue-cards"
      horizontal
      showsHorizontalScrollIndicator={false}
      className="-mx-5 web:snap-x web:snap-mandatory web:scroll-px-5"
      contentContainerClassName="gap-3 px-5"
      snapToInterval={width + GAP}
      decelerationRate="fast"
    >
      {cards}
    </ScrollView>
  );
}
