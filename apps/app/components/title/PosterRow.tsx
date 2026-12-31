import { Pressable, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { Poster, Txt } from '@/components/ui';

/** Titles side by side, edge to edge. Each opens its page. */
export function PosterRow({ titles }: { titles: { key: string; title: string | null; posterPath?: string | null }[] }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-5" contentContainerClassName="gap-3 px-5">
      {titles.map((x) => (
        <Pressable key={x.key} onPress={() => router.push({ pathname: '/item/[key]', params: { key: x.key } })} accessibilityRole="button" accessibilityLabel={x.title ?? x.key} className="w-[108px] gap-2 active:opacity-80">
          <Poster size={108} path={x.posterPath} />
          <Txt variant="sub" weight={700} numberOfLines={1}>{x.title}</Txt>
        </Pressable>
      ))}
    </ScrollView>
  );
}
