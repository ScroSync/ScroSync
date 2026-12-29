import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { calendar, showKeyOf, upNext } from '@scrosync/core';
import { PROVIDERS } from '@scrosync/adapters';
import { signedOutProviders } from '@/svod/sync';
import { Avatar, Banner, Button, Card, Empty, ListRow, Loading, Poster, Screen, Section, Ticks, Txt, useToast } from '@/components/ui';
import { ContinueCards, type ContinueItem } from '@/components/title/ContinueCards';
import { EpisodeSheet } from '@/components/title/EpisodeSheet';
import { cn } from '@/lib/cn';
import { halfWatched, idsOf, seasonOf, titleOf } from '@/lib/media';
import { today, useLibrary, useLive, useServices } from '@/storage/ServicesProvider';

export default function Home() {
  const s = useServices();
  const data = useLibrary();
  const account = useLive((s) => s.store.getMeta('account'));
  const toast = useToast();
  const [sheet, setSheet] = useState<{ showKey: string; season: number; episode: number } | null>(null);
  const pending = useLive((x) => x.store.outboxSize());
  const signedOut = useLive((x) => signedOutProviders(x));
  const review = useLive((x) => x.store.allDocs('match_review').then((d) => d.length));
  const now = today();
  if (!data) return <Loading />;
  const next = upNext(data.states, data.meta, { today: now });
  // A card has no next episode when an older one was skipped: it then stays on the half-watched one.
  const watching: ContinueItem[] = halfWatched(data.states).map((state) => ({
    key: state.canonicalKey,
    state,
    next: next.find((e) => e.showKey === state.canonicalKey || `${e.showKey}:s${e.next.season}:e${e.next.episode}` === state.canonicalKey),
  }));
  // Services that report history without progress never have a half-watched title, so the next episode leads instead.
  const lead: ContinueItem[] = watching.length > 0 ? watching : next.slice(0, 1).map((e) => ({ key: e.showKey, next: e }));
  const rows = next.filter((e) => !lead.some((x) => x.next === e)).slice(0, 20);
  const days = Array.from({ length: 7 }, (_, i) => new Date(Date.parse(`${now}T12:00:00Z`) + i * 86_400_000));
  const week = calendar(data.states, data.meta, now, 6);
  const front = lead[0] ? (showKeyOf(lead[0].key) ?? lead[0].key) : null;

  const headline = new Date().getHours() >= 17 ? 'Tonight' : 'Today';
  const header = (
    <View className="flex-row items-center justify-between gap-3 pt-2">
      <Txt variant="largeTitle" numberOfLines={1} accessibilityRole="header" className="flex-1">{headline}</Txt>
      <Pressable onPress={() => router.push('/you')} accessibilityRole="button" accessibilityLabel="Your profile" hitSlop={8} className="active:opacity-80">
        <Avatar name={account ?? '?'} />
      </Pressable>
    </View>
  );

  const markNext = (e: (typeof next)[number]) => {
    const ids = idsOf(e.showKey, data.meta.get(e.showKey));
    if (!ids) return;
    const undo = s.library.markWatchedWithUndo({ ...ids, mediaType: 'episode', season: e.next.season, episode: e.next.episode });
    toast({
      message: `Marked S${e.next.season} · E${e.next.episode} watched`,
      action: { label: 'Undo', onPress: () => void undo.then((run) => run()) },
    });
  };

  const markCard = ({ key, state, next: episode }: ContinueItem) => {
    if (episode) return markNext(episode);
    const ids = idsOf(key, data.meta.get(showKeyOf(key) ?? key));
    if (!ids) return;
    const undo = s.library.markWatchedWithUndo(ids);
    toast({
      message: `${titleOf(key, state, data.meta)} marked watched`,
      action: { label: 'Undo', onPress: () => void undo.then((run) => run()) },
    });
  };

  return (
    <Screen header={header} glow={(front && data.meta.get(front)?.posterPath) || null} onRefresh={() => void s.sync()} refreshing={s.syncing}>
      {s.lastError?.code === 'E2EE_LOCKED' ? (
        <Banner
          icon="lock-keyhole"
          title="Passphrase needed"
          sub="This account uses Strict E2EE. Enter your passphrase to sync."
          action="Unlock"
          onPress={() => router.push('/settings')}
        />
      ) : s.lastError?.code === 'BILLING_REQUIRED' ? (
        <Banner
          icon="credit-card"
          title="Your hosted access has ended"
          sub="Choose a plan to sync again. Your library stays on this device."
          action="See plans"
          onPress={() => router.push('/billing')}
        />
      ) : signedOut && signedOut.length > 0 ? (
        <Banner
          icon="plug"
          tone="danger"
          title={signedOut.length === 1 ? `${PROVIDERS[signedOut[0]!]!.name} signed out` : `${signedOut.length} services signed out`}
          sub="Sign in again to keep your history syncing."
          action="Sign in"
          onPress={() => router.push('/providers')}
        />
      ) : s.lastError && pending && pending > 0 ? (
        <Banner icon="cloud-off" tone="accent" title="Not synced yet" sub={`${s.lastError.text} Your changes are saved here and sync later.`} />
      ) : null}

      {review && review > 0 ? (
        <Card padded={false}>
          <ListRow
            icon="sparkles"
            tile="accent"
            title={`${review} title${review === 1 ? '' : 's'} need${review === 1 ? 's' : ''} a match`}
            sub="Pick the right one in a few taps"
            right="chevron"
            onPress={() => router.push('/review')}
          />
        </Card>
      ) : null}

      {lead.length === 0 ? (
        <Empty
          art="empty-home"
          title="Nothing to watch yet"
          actions={
            <>
              <Button icon="plug" label="Connect a service" onPress={() => router.push('/providers')} />
              <Button kind="ghost" label="Search for a show" onPress={() => router.push('/search')} />
            </>
          }
        >
          Connect a streaming service or search for a show to start tracking.
        </Empty>
      ) : (
        <>
          <ContinueCards items={lead} data={data} onWatched={markCard} />

          {next.length === 0 || rows.length > 0 ? <Section title="Up next" action="All" onAction={() => router.push('/library')} /> : null}
          {rows.length === 0 ? (
            next.length > 0 ? null : <Empty>Mark an episode watched to start tracking a show.</Empty>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-5" contentContainerClassName="gap-3 px-5">
              {rows.map((e) => {
                const season = seasonOf(e.progress);
                return (
                  <View key={e.showKey} className="w-[108px]">
                    <Pressable
                      onPress={() => setSheet({ showKey: e.showKey, season: e.next.season, episode: e.next.episode })}
                      accessibilityRole="button"
                      accessibilityLabel={e.title}
                      className="gap-2 active:opacity-80"
                    >
                      <Poster path={e.posterPath} size={108} />
                      <Txt variant="sub" weight={700} numberOfLines={1}>{e.title}</Txt>
                    </Pressable>
                    <View className="flex-row items-center gap-2">
                      <View className="flex-1 gap-1.5">
                        <Txt variant="sub" tone="muted" numberOfLines={1}>S{e.next.season} · E{e.next.episode}</Txt>
                        {season ? <Ticks watched={season.watched} aired={season.aired} /> : null}
                      </View>
                      <Button icon="check" kind="secondary" size="sm" accessibilityLabel={`Mark ${e.title} watched`} onPress={() => markNext(e)} />
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          )}
          {sheet ? <EpisodeSheet showKey={sheet.showKey} season={sheet.season} episode={sheet.episode} onClose={() => setSheet(null)} /> : null}
        </>
      )}

      <Section title="This week" action="Calendar" onAction={() => router.push('/calendar')} />
      {week.length === 0 ? (
        <Txt tone="muted">Shows you follow will appear here.</Txt>
      ) : (
        <View className="flex-row gap-1.5">
          {days.map((d) => {
            const day = d.toISOString().slice(0, 10);
            const airs = week.filter((e) => e.date === day);
            const local = (options: Intl.DateTimeFormatOptions) => d.toLocaleDateString(undefined, { ...options, timeZone: 'UTC' });
            return (
              <Pressable
                key={day}
                onPress={() => router.push('/calendar')}
                accessibilityRole="button"
                accessibilityLabel={[local({ weekday: 'long', day: 'numeric' }), ...(airs.length > 0 ? airs.map((e) => e.title) : ['nothing new'])].join(', ')}
                className={cn('h-14 flex-1 items-center justify-center rounded-[13px] border bg-surface active:opacity-80', airs.length > 0 ? 'border-accent-muted' : 'border-border-strong')}
              >
                <Txt tone="muted" weight={600} className="text-[11px] leading-[14px]">{local({ weekday: 'narrow' })}</Txt>
                <Txt tone={airs.length > 0 ? 'text' : 'muted'} weight={800} className="text-[17px] leading-[21px]">{d.getUTCDate()}</Txt>
                <View className={cn('mt-0.5 h-[5px] w-[5px] rounded-full', airs.length > 0 && 'bg-accent')} />
              </Pressable>
            );
          })}
        </View>
      )}
    </Screen>
  );
}
