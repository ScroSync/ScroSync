import { useRef, useState, type ComponentRef } from 'react';
import { Linking, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { showKeyOf, type MediaState, type UpNextEntry } from '@scrosync/core';
import { Artwork, Button, Progress, Txt } from '@/components/ui';
import { openInLabel, useOpenIn } from '@/components/title/OpenInButton';
import { cn } from '@/lib/cn';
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
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const [page, setPage] = useState(0);
  const width = Math.min(windowWidth, 900) - 40 - (items.length > 1 ? 32 : 0);

  const cards = items.map((item) => {
    const { key, state, next } = item;
    const open = () => router.push({ pathname: '/item/[key]', params: { key } });
    const service = serviceOf(key);
    const title = titleOf(next?.showKey ?? key, state, data.meta);
    return (
      <View key={key} style={{ width }} className="web:snap-start">
        <Artwork
          path={data.meta.get(showKeyOf(key) ?? key)?.posterPath}
          onPress={open}
          accessibilityLabel={`${state ? 'Continue' : 'Next'}: ${title}`}
          overlay={
            <>
              {service ? (
                <Button size="sm" icon="play" label={service.name} accessibilityLabel={openInLabel(service)} onPress={() => void Linking.openURL(service.url)} />
              ) : (
                <Button size="sm" label="Details" onPress={open} />
              )}
              <Button size="sm" kind="secondary" icon="check" accessibilityLabel="Mark watched" onPress={() => onWatched(item)} />
            </>
          }
        >
          <Txt variant="label" tone="link" weight={600}>{state ? 'CONTINUE' : 'WATCH NEXT'}</Txt>
          <Txt variant="hero" tone="white" numberOfLines={1} className="text-[26px] leading-[32px]">{title}</Txt>
          <View className="max-w-[44%] gap-1.5">
            <Txt variant="sub" tone="white" numberOfLines={1}>
              {next
                ? `S${next.next.season} · E${next.next.episode}${next.next.name ? ` · ${next.next.name}` : ''}`
                : `${Math.round(state?.maxProgressPct ?? 0)}% watched`}
            </Txt>
            <Progress pct={state ? (state.maxProgressPct ?? 0) : next ? (next.progress.watched * 100) / Math.max(1, next.progress.aired) : 0} />
          </View>
        </Artwork>
      </View>
    );
  });

  if (cards.length === 1) return cards[0];
  const current = Math.min(page, cards.length - 1);
  return (
    <View className="gap-2.5">
      <ScrollView
        ref={scroller}
        testID="continue-cards"
        horizontal
        showsHorizontalScrollIndicator={false}
        className="-mx-5 web:snap-x web:snap-mandatory web:scroll-px-5"
        contentContainerClassName="gap-3 px-5"
        snapToInterval={width + GAP}
        decelerationRate="fast"
        scrollEventThrottle={100}
        onScroll={(e) => setPage(Math.max(0, Math.round(e.nativeEvent.contentOffset.x / (width + GAP))))}
      >
        {cards}
      </ScrollView>
      <View className="-my-2 flex-row justify-center">
        {cards.map((c, i) => (
          <Pressable
            key={c.key}
            onPress={() => scroller.current?.scrollTo({ x: i * (width + GAP), animated: true })}
            accessibilityRole="button"
            accessibilityLabel={`Title ${i + 1} of ${cards.length}`}
            accessibilityState={{ selected: i === current }}
            aria-pressed={i === current}
            className="h-6 justify-center px-1"
          >
            <View className={cn('h-1.5 rounded-full', i === current ? 'w-[18px] bg-accent' : 'w-1.5 bg-border')} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}
