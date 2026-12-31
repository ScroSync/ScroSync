import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Card, Choices, Icon, Row, Txt, useTheme } from '@/components/ui';
import { Image } from '@/components/ui/Image';
import { posterUri } from '@/components/ui/Surfaces';
import { deviceCountry, openPage } from '@/lib/browser';
import { watchCountries } from '@/storage/metadata';
import { useLive, useServices } from '@/storage/ServicesProvider';
import type { TitleDetails } from './details';

/** Stream, rent and buy in one line. TMDB has no links to the services themselves, so a tap opens its page with the offers. */
export function WhereToWatch({ offers }: { offers: TitleDetails['offers'] }) {
  const s = useServices();
  const t = useTheme();
  const chosen = useLive((x) => x.store.getMeta('watchCountry'));
  const [names, setNames] = useState<Record<string, string>>({});
  const [choosing, setChoosing] = useState(false);
  const any = Object.keys(offers).length > 0;
  useEffect(() => {
    if (any) void watchCountries().then(setNames);
  }, [any]);
  if (!any || chosen === undefined) return null;
  const country = chosen ?? deviceCountry();
  const name = names[country] ?? country;
  const here = offers[country];
  const same = here && here.rent.length > 0 && here.rent.map((p) => p.name).join() === here.buy.map((p) => p.name).join();
  const groups = here
    ? [
        { label: 'Stream', services: here.stream },
        { label: same ? 'Rent or buy' : 'Rent', services: here.rent },
        { label: 'Buy', services: same ? [] : here.buy },
      ].filter((g) => g.services.length > 0)
    : [];
  return (
    <View className="gap-1.5">
      <Card
        padded={false}
        onPress={groups.length > 0 && here?.link ? () => openPage(here.link!) : undefined}
        accessibilityLabel={`Where to watch. ${groups.map((g) => `${g.label}: ${g.services.map((p) => p.name).join(', ')}`).join('. ')}`}
        className="h-12 flex-row items-center pr-2.5"
      >
        {groups.length === 0 ? (
          <Txt tone="muted" className="flex-1 px-4">Not offered in {name}</Txt>
        ) : (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-1" contentContainerClassName="items-center gap-2.5 pl-3.5">
              {groups.map((g) => (
                <View key={g.label} className="flex-row items-center gap-1">
                  <Txt variant="sub" tone="muted" weight={700} className="mr-0.5">{g.label}</Txt>
                  {g.services.map((p) =>
                    p.logo ? (
                      <Image key={p.name} source={{ uri: posterUri(p.logo)! }} style={{ width: 25, height: 25, borderRadius: 7 }} contentFit="cover" cachePolicy="memory-disk" accessibilityIgnoresInvertColors />
                    ) : (
                      <Txt key={p.name} variant="sub">{p.name}</Txt>
                    ),
                  )}
                </View>
              ))}
            </ScrollView>
            <Icon name="chevron-right" size={18} color={t.muted} />
          </>
        )}
      </Card>
      <Row className="justify-between px-1">
        <Pressable onPress={() => setChoosing(true)} accessibilityRole="button" accessibilityLabel={`Country: ${name}`} hitSlop={8} className="flex-row items-center gap-1 active:opacity-70">
          <Txt variant="sub" tone="muted">{name}</Txt>
          <Icon name="chevron-down" size={13} color={t.muted} />
        </Pressable>
        <Txt variant="sub" tone="muted">Data from <Txt variant="sub" tone="link" weight={700} onPress={() => openPage('https://www.justwatch.com')}>JustWatch</Txt></Txt>
      </Row>
      {choosing ? (
        <Choices
          title="Where are you?"
          items={[...new Set([country, ...Object.keys(names), ...Object.keys(offers)])].map((value) => ({ value, label: names[value] ?? value })).sort((a, b) => a.label.localeCompare(b.label))}
          value={country}
          onPick={(code) => void s.store.setMeta('watchCountry', code)}
          onClose={() => setChoosing(false)}
        />
      ) : null}
    </View>
  );
}

/** One score, and the title on the sites whose scores may not be shown here. */
export function Scores({ details, title, imdbId }: { details: TitleDetails | null; title: string; imdbId: string | null | undefined }) {
  const t = useTheme();
  const q = encodeURIComponent(title);
  const cards = [
    ...(details?.rating && details.source ? [{ name: details.source.name, value: `${details.rating}`, url: details.source.url }] : []),
    { name: 'IMDb', value: null, url: imdbId ? `https://www.imdb.com/title/${imdbId}/` : `https://www.imdb.com/find/?q=${q}` },
    { name: 'Rotten Tomatoes', value: null, url: `https://www.rottentomatoes.com/search?search=${q}` },
    { name: 'Metacritic', value: null, url: `https://www.metacritic.com/search/${q}/` },
  ];
  return (
    <View className="flex-row flex-wrap gap-2">
      {cards.map((c) => (
        <Card key={c.name} onPress={c.url ? () => openPage(c.url!) : undefined} accessibilityLabel={c.value ? `${c.name} score ${c.value} out of 10` : `Open on ${c.name}`} className="min-w-[45%] flex-1 gap-0.5 rounded-[18px] px-3.5 py-2.5">
          <Txt variant="sub" tone="muted" numberOfLines={1}>{c.name}</Txt>
          <View className="flex-row items-center justify-between gap-1">
            <Txt weight={700} className={c.value ? 'text-[19px] leading-[25px]' : 'text-[14px] leading-[25px]'}>{c.value ?? 'Open page'}</Txt>
            <Icon name="arrow-up-right" size={15} color={t.muted} />
          </View>
        </Card>
      ))}
    </View>
  );
}
