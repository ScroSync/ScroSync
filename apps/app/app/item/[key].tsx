import { useEffect, useState } from 'react';
import { Linking, Pressable, useWindowDimensions, View } from 'react-native';
import { Redirect, Stack, useLocalSearchParams } from 'expo-router';
import { parseCanonicalKey, showProgress, type EpisodeMeta } from '@scrosync/core';
import { Badge, Button, Card, Chip, Chips, Divider, Field, Icon, type IconName, ListRow, Loading, PosterHero, Progress, Rating, Row, Screen, Section, Sheet, StateIcon, Still, Txt, useTheme, useToast } from '@/components/ui';
import { EpisodeSheet } from '@/components/title/EpisodeSheet';
import { openInLabel, useOpenIn } from '@/components/title/OpenInButton';
import { Scores, WhereToWatch } from '@/components/title/Offers';
import { PosterRow } from '@/components/title/PosterRow';
import { useWatched, type Mark } from '@/components/title/Watched';
import { Facts, PeopleRow, money, useTitleDetails } from '@/components/title/details';
import { cn } from '@/lib/cn';
import { errorText } from '@/lib/errors';
import { STATUS_LABEL, dayOf, idsOf, minutesText, libraryEntries, shareTitle, stremioUrl, titleOf } from '@/lib/media';
import { refreshMetadata } from '@/storage/metadata';
import { today, useLibrary, useServices } from '@/storage/ServicesProvider';

/** A release day like "23 Dec", with the year when it is not this one. */
const airDay = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC', ...(day.slice(0, 4) === today().slice(0, 4) ? {} : { year: 'numeric' }) });

export default function Item() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const s = useServices();
  // Only on opening: a session that ends later must not throw away a note being written.
  const [signedOut] = useState(!s.signedIn);
  const data = useLibrary();
  const serviceOf = useOpenIn(data?.events);
  const t = useTheme();
  const [notes, setNotes] = useState<string | null>(null);
  const [seasonSel, setSeasonSel] = useState<number | null>(null);
  const [sheet, setSheet] = useState<{ season: number; episode: number } | null>(null);
  const [listSheet, setListSheet] = useState(false);
  const [more, setMore] = useState(false);
  const [allEpisodes, setAllEpisodes] = useState(false);
  const { width } = useWindowDimensions();
  const toast = useToast();
  const { mark } = useWatched();
  const parsed = parseCanonicalKey(key);

  // Refresh on open: titles from search have no metadata yet, others pick up new episodes and names. Fetched on device.
  useEffect(() => {
    if (parsed?.scheme === 'tmdb' && parsed.season == null && data) {
      void refreshMetadata(s, key, parsed.kind === 'movie' ? 'movie' : 'tv', Number(parsed.id)).catch(() => undefined);
    }
  }, [key, data == null]); // eslint-disable-line react-hooks/exhaustive-deps

  const m = data?.meta.get(key);
  const details = useTitleDetails(m?.tmdbId, m?.mediaType);

  if (signedOut) return <Redirect href="/login" />;
  if (!data) return <Loading />;
  if (!parsed) return <Txt>Unknown item {key}</Txt>;
  const meta = data.meta.get(key);
  const state = data.states.find((x) => x.canonicalKey === key);
  const ids = idsOf(key, meta)!;
  const title = titleOf(key, state, data.meta);
  const isShow = parsed.kind === 'show' && parsed.season == null;
  const keys = () => s.keys();

  const episodeStates = new Map(data.states.filter((x) => x.canonicalKey.startsWith(`${key}:s`) && x.status === 'completed').map((x) => [`${x.season}:${x.episode}`, x]));
  const progress = isShow && meta ? showProgress(meta.episodes, new Set(episodeStates.keys()), { today: today() }) : null;
  const seasons = isShow && meta ? [...new Set(meta.episodes.map((e) => e.season))].sort((a, b) => (a === 0 ? 1 : b === 0 ? -1 : a - b)) : [];
  const aired = (e: EpisodeMeta) => e.airDate != null && e.airDate <= today();
  const epKey = (e: EpisodeMeta) => `${key}:s${e.season}:e${e.episode}`;
  const markOf = (e: EpisodeMeta): Mark => ({ ids: { ...ids, mediaType: 'episode', season: e.season, episode: e.episode }, released: e.airDate });
  const toggleEpisode = (e: EpisodeMeta) => {
    const k = epKey(e);
    if (episodeStates.has(`${e.season}:${e.episode}`)) {
      void s.library.markUnwatched(k);
      toast({ message: 'Marked unwatched' });
    } else {
      mark([markOf(e)], `S${e.season} · E${e.episode} watched`);
    }
  };
  const inList = new Set(data.items.filter((i) => i.canonicalKey === key).map((i) => i.listId));
  const manualLists = data.lists.filter((l) => !l.isSmart);

  // Next to the poster: year and genres, then runtime and seasons.
  const kindLabel = parsed.kind === 'movie' ? 'Movie' : parsed.season != null ? 'Episode' : 'Show';
  const year = meta?.releaseDate?.slice(0, 4);
  const genres = meta?.genres.slice(0, 2).join(', ');
  const heroMeta = [
    [year, genres].filter(Boolean).join(' · ') || kindLabel,
    [meta?.runtimeMins ? `${meta.runtimeMins} min` : null, seasons.length ? `${seasons.length} season${seasons.length > 1 ? 's' : ''}` : null].filter(Boolean).join(' · '),
  ];
  // A show the user never set a status for has one through its episodes.
  const own = data.states.filter((x) => x.canonicalKey === key || x.canonicalKey.startsWith(`${key}:s`));
  const status = state?.hiddenFromProgress ? 'On hold' : STATUS_LABEL[libraryEntries({ ...data, states: own }, today())[0]?.status ?? state?.status ?? ''];
  const service = serviceOf(key);

  // Primary watch action: a movie marks itself watched; a show marks its next aired, unwatched episode (specials skipped).
  const nextEp = isShow && meta ? meta.episodes.find((e) => e.season > 0 && aired(e) && !episodeStates.has(`${e.season}:${e.episode}`)) ?? null : null;

  const onWatchlist = state?.status === 'plan_to_watch';
  const tiles: { icon: IconName; label: string; selected?: boolean; onPress: () => void }[] = [
    { icon: 'bookmark', label: onWatchlist ? 'On watchlist' : 'Watchlist', selected: onWatchlist, onPress: () => void s.library.setStatus(ids, onWatchlist ? null : 'plan_to_watch') },
    { icon: 'list-video', label: 'Add to list', onPress: () => setListSheet(true) },
    ...(isShow
      ? [
          { icon: 'pin' as IconName, label: state?.pinned ? 'Pinned' : 'Pin', selected: !!state?.pinned, onPress: () => void s.library.update(key, { pinned: !state?.pinned }) },
          { icon: 'circle-pause' as IconName, label: 'On hold', selected: !!state?.hiddenFromProgress, onPress: () => void s.library.update(key, { hiddenFromProgress: !state?.hiddenFromProgress }) },
          { icon: 'ban' as IconName, label: state?.status === 'dropped' ? 'Resume' : 'Drop', onPress: () => void s.library.setStatus(ids, state?.status === 'dropped' ? null : 'dropped') },
        ]
      : [
          ...(state?.playCount ? [{ icon: 'rotate-ccw' as IconName, label: 'Unwatch', onPress: () => void s.library.markUnwatched(key) }] : []),
          ...(ids.imdbId ? [{ icon: 'external-link' as IconName, label: 'Stremio', onPress: () => void Linking.openURL(stremioUrl(ids.imdbId!, parsed.season, parsed.episode)) }] : []),
        ]),
  ];

  const activeSeason =
    seasons.length === 0
      ? null
      : seasonSel != null && seasons.includes(seasonSel)
        ? seasonSel
        : (seasons.find((sn) => meta!.episodes.some((e) => e.season === sn && aired(e) && !episodeStates.has(`${e.season}:${e.episode}`))) ?? seasons.findLast((sn) => sn > 0 && meta!.episodes.some((e) => e.season === sn && aired(e))) ?? seasons[0] ?? null);

  const seasonEpisodes = meta?.episodes.filter((e) => e.season === activeSeason) ?? [];
  const isDone = (e: EpisodeMeta) => episodeStates.has(`${e.season}:${e.episode}`);
  const airedInSeason = seasonEpisodes.filter(aired);
  const toWatch = airedInSeason.filter((e) => !isDone(e));
  const watchedInSeason = airedInSeason.length - toWatch.length;
  const minutesLeft = toWatch.reduce((sum, e) => sum + (e.runtime ?? meta?.runtimeMins ?? 0), 0);
  const hidden = (e: EpisodeMeta) => !!data.hideSpoilers && !isDone(e);
  const listed = allEpisodes ? seasonEpisodes : seasonEpisodes.filter((e) => !isDone(e)).slice(0, 3);
  const tileSize = Math.min(52, Math.floor((Math.min(width, 900) - 40 - 6 * 6) / 7));

  const facts: [string, string | null | undefined][] = [
    ['Progress', progress?.aired ? `${progress.watched} of ${progress.aired} aired · ${progress.pct}%` : null],
    ['Plays', state?.playCount ? String(state.playCount) : null],
    ['Last watched', state?.lastWatchedAt ? dayOf(state.lastWatchedAt) : null],
    ['Rated', details?.certification],
    ['Status', details?.status],
    ['Episodes', isShow && details?.episodes ? `${details.episodes} in ${details.seasons ?? 1} season${(details.seasons ?? 1) > 1 ? 's' : ''}` : null],
    [isShow ? 'Network' : 'Studio', details?.companies.filter(Boolean).join(', ')],
    [isShow ? 'First aired' : 'Released', meta?.releaseDate],
    ['Last aired', isShow ? details?.last_air_date : null],
    ['Runtime', meta?.runtimeMins ? `${meta.runtimeMins} min` : null],
    ['Original title', details?.original_title && details.original_title !== title ? details.original_title : null],
    ['Budget', money(details?.budget)],
    ['Box office', money(details?.revenue)],
  ];

  const share = async () => {
    const result = await shareTitle(title, [kindLabel, year, genres].filter(Boolean).join(' · '));
    if (result === 'copied') toast({ message: 'Copied title' });
    else if (result === 'failed') toast({ message: 'Sharing is not available' });
  };

  return (
    <Screen
      darkHero
      hero={
        <PosterHero art={meta} onShare={() => void share()}>
          <Txt variant="hero" numberOfLines={4} accessibilityRole="header" className={title.length > 22 ? 'text-[24px] leading-[29px]' : undefined}>{title}</Txt>
          {heroMeta.map((line) => (line ? <Txt key={line} weight={600} numberOfLines={2} className="text-[14px] leading-5 opacity-80">{line}</Txt> : null))}
          <Row className="mt-1 gap-2">
            {status ? <Badge label={status} /> : null}
            {state?.userRating ? <Badge label={`★ ${state.userRating}`} /> : null}
          </Row>
        </PosterHero>
      }
    >
      {/* iOS 26 also goes back on a swipe across the content, which would take the drag on the rating: keep it to the left edge. */}
      <Stack.Screen options={{ title: '', gestureResponseDistance: { end: 45 } }} />

      {!isShow || nextEp || service ? (
        <View className="mt-2 flex-row gap-2">
          {!isShow ? (
            <Button icon="check" label={state?.playCount ? 'Watched again' : 'Mark watched'} className="flex-1" onPress={() => mark([{ ids, released: meta?.releaseDate?.length === 10 ? meta.releaseDate : null }], `${title} watched`)} />
          ) : nextEp ? (
            <Button icon="check" label={`Mark S${nextEp.season} · E${nextEp.episode} watched`} className="flex-1" onPress={() => toggleEpisode(nextEp)} />
          ) : null}
          {service ? (
            <Button
              kind="secondary"
              icon="play"
              label={isShow && !nextEp ? openInLabel(service) : undefined}
              accessibilityLabel={openInLabel(service)}
              className={isShow && !nextEp ? 'flex-1' : undefined}
              onPress={() => void Linking.openURL(service.url)}
            />
          ) : null}
        </View>
      ) : null}

      <View className="flex-row">
        {tiles.map((a) => (
          <Pressable
            key={a.icon}
            onPress={a.onPress}
            accessibilityRole="button"
            accessibilityLabel={a.label}
            accessibilityState={{ selected: a.selected }}
            aria-pressed={a.selected}
            className="min-w-0 flex-1 items-center gap-1.5 py-1.5 active:opacity-70"
          >
            {a.icon === 'bookmark' ? <StateIcon name="bookmark" on={onWatchlist} color={t.text} /> : <Icon name={a.icon} size={22} color={a.selected ? t.link : t.text} fill={a.selected && a.icon === 'pin'} />}
            <Txt variant="sub" tone="muted" weight={600} numberOfLines={2} center className="text-[12px] leading-4">{a.label}</Txt>
          </Pressable>
        ))}
      </View>

      {details ? <WhereToWatch offers={details.offers} /> : null}

      {activeSeason != null ? (
        <>
          <Chips active={seasons.indexOf(activeSeason)}>
            {seasons.map((sn) => (
              <Chip key={sn} label={sn === 0 ? 'Specials' : `Season ${sn}`} active={sn === activeSeason} onPress={() => setSeasonSel(sn)} />
            ))}
          </Chips>
          <Txt tone="muted" weight={600} className="text-[14px]">
            {[`${watchedInSeason} of ${airedInSeason.length} aired`, minutesLeft ? `${minutesText(minutesLeft)} left` : null].filter(Boolean).join(' · ')}
          </Txt>
          <View className="flex-row flex-wrap gap-1.5">
            {seasonEpisodes.map((e) => {
              const done = isDone(e);
              const next = e === nextEp;
              return (
                <Pressable
                  key={e.episode}
                  onPress={() => setSheet({ season: e.season, episode: e.episode })}
                  accessibilityRole="button"
                  accessibilityLabel={[`Episode ${e.episode}`, hidden(e) ? null : e.name, done ? 'watched' : next ? 'next' : aired(e) ? 'not watched' : 'not aired yet'].filter(Boolean).join(', ')}
                  style={{ width: tileSize, height: tileSize }}
                  className={cn(
                    'items-center justify-center rounded-[13px] active:opacity-80',
                    done ? 'bg-accent' : next ? 'border-2 border-accent bg-accent-soft-strong' : 'border border-border-strong bg-surface',
                  )}
                >
                  <Txt weight={800} tone={done ? 'onAccent' : next ? 'link' : aired(e) ? 'text' : 'muted'} className="text-[16px]">{e.episode}</Txt>
                </Pressable>
              );
            })}
          </View>
          {listed.map((e) => {
            const done = isDone(e);
            const pct = done ? null : own.find((x) => x.canonicalKey === epKey(e) && x.status === 'in_progress')?.maxProgressPct;
            const minutes = e.runtime ?? meta?.runtimeMins;
            const sub = pct ? `${Math.round(100 - pct)}% left` : done ? 'Watched' : aired(e) ? (minutes ? `${minutes} min` : null) : e.airDate ? airDay(e.airDate) : 'No date yet';
            return (
              <Card key={e.episode} className="flex-row items-center gap-3.5 p-3">
                <Pressable
                  onPress={() => setSheet({ season: e.season, episode: e.episode })}
                  accessibilityRole="button"
                  accessibilityLabel={`${title} S${e.season} E${e.episode}`}
                  className="min-w-0 flex-1 flex-row items-center gap-3.5 active:opacity-80"
                >
                  <View>
                    <Still path={e.stillPath} width={116} blur={hidden(e)} />
                    {pct ? (
                      <View className="absolute bottom-2 left-2 right-2">
                        <Progress pct={pct} onArt />
                      </View>
                    ) : null}
                  </View>
                  <View className="min-w-0 flex-1 gap-1">
                    <Txt variant="headline" numberOfLines={2}>{hidden(e) ? `Episode ${e.episode}` : `${e.episode}. ${e.name ?? 'Episode'}`}</Txt>
                    {sub ? <Txt variant="sub" tone={pct ? 'link' : 'muted'} weight={600}>{sub}</Txt> : null}
                  </View>
                </Pressable>
                {aired(e) || done ? (
                  <Pressable
                    onPress={() => toggleEpisode(e)}
                    hitSlop={8}
                    accessibilityRole="checkbox"
                    accessibilityLabel={`Episode ${e.episode} watched`}
                    accessibilityState={{ checked: done }}
                    aria-checked={done}
                    className={cn('h-[42px] w-[42px] items-center justify-center rounded-full border active:opacity-70', done ? 'border-accent bg-accent' : 'border-border-strong bg-surface-2')}
                  >
                    <Icon name="check" size={19} color={done ? t.onAccent : t.text} />
                  </Pressable>
                ) : null}
              </Card>
            );
          })}
          <Row className="gap-2">
            {allEpisodes || listed.length < seasonEpisodes.length ? (
              <Button size="sm" kind="secondary" label={allEpisodes ? 'Show fewer' : `All ${seasonEpisodes.length} episodes`} onPress={() => setAllEpisodes(!allEpisodes)} />
            ) : null}
            {watchedInSeason < airedInSeason.length ? <Button size="sm" kind="secondary" icon="check" label="Mark season watched" onPress={() => mark(toWatch.map(markOf), `Season ${activeSeason} watched`)} /> : null}
          </Row>
        </>
      ) : null}

      {details?.tagline ? <Txt tone="muted" className="italic">{details.tagline}</Txt> : null}
      {details?.overview ? (
        <Pressable onPress={() => setMore(!more)} accessibilityRole="button" accessibilityHint={more ? 'Shows less' : 'Shows the full overview'} className="active:opacity-80">
          <Txt numberOfLines={more ? undefined : 4}>{details.overview}</Txt>
        </Pressable>
      ) : null}
      {details?.trailer ? (
        <Button kind="secondary" icon="play" label="Watch trailer" className="self-stretch" onPress={() => void Linking.openURL(`https://www.youtube.com/watch?v=${details.trailer}`)} />
      ) : null}

      {details && details.crew.length + details.cast.length > 0 ? (
        <>
          <Section title="Cast & crew" />
          <PeopleRow people={[...details.crew, ...details.cast]} from={title} />
        </>
      ) : null}

      {parsed.season == null ? (
        <>
          <Section title="Scores" />
          <Scores details={details} title={title} imdbId={ids.imdbId} />
        </>
      ) : null}

      {details?.collection && details.collection.titles.length > 0 ? (
        <>
          <Section title={details.collection.name ?? 'Collection'} />
          <PosterRow titles={details.collection.titles} />
        </>
      ) : null}
      {details && details.similar.length > 0 ? (
        <>
          <Section title={isShow ? 'Similar shows' : 'Similar movies'} />
          <PosterRow titles={details.similar} />
        </>
      ) : null}

      {facts.some(([, value]) => value) ? (
        <>
          <Section title="Details" />
          <Facts rows={facts} />
        </>
      ) : null}

      <Section title="Your rating" />
      <Card>
        <Rating value={state?.userRating} onChange={(n) => void s.library.update(key, { userRating: n })} />
      </Card>

      <Section title="Notes" />
      <Card>
        {!keys() ? <Txt tone="muted">Set an encryption passphrase in Settings to sync notes. Until then they stay on this device.</Txt> : <Txt tone="muted">Encrypted on this device before upload.</Txt>}
        <Field label="Private notes" value={notes ?? state?.notes ?? ''} onChangeText={setNotes} multiline className="min-h-20" />
        {notes != null && notes !== (state?.notes ?? '') ? (
          <Button
            size="sm"
            kind="secondary"
            label="Save notes"
            onPress={async () => {
              try {
                await s.library.update(key, { notes });
                setNotes(null);
              } catch (e) {
                toast({ message: `Note not saved. ${errorText(e)}` });
              }
            }}
          />
        ) : null}
      </Card>

      {data.lists.length > 0 ? (
        <>
          <Section title="Lists" />
          <Card>
            <Row>
              {manualLists.map((l) => (
                <Chip key={l.id} label={l.name ?? 'Untitled'} active={inList.has(l.id)} onPress={() => void (inList.has(l.id) ? s.library.removeFromList(l.id, key) : s.library.addToList(l.id, key))} />
              ))}
            </Row>
          </Card>
        </>
      ) : null}

      {sheet ? <EpisodeSheet showKey={key} season={sheet.season} episode={sheet.episode} fromDetail onClose={() => setSheet(null)} /> : null}

      <Sheet visible={listSheet} onClose={() => setListSheet(false)}>
        <Txt variant="headline">Add to list</Txt>
        <Txt variant="sub" tone="muted">Tap a list to add or remove this title.</Txt>
        {manualLists.length === 0 ? (
          <Txt tone="muted">No manual lists yet. Create one in Library › Lists.</Txt>
        ) : (
          <Card padded={false}>
            {manualLists.map((l, i) => (
              <View key={l.id}>
                {i > 0 ? <Divider inset={58} /> : null}
                <ListRow
                  icon={inList.has(l.id) ? 'circle-check' : 'list'}
                  title={l.name ?? 'Untitled'}
                  sub={inList.has(l.id) ? 'In this list' : 'Not in this list'}
                  right={inList.has(l.id) ? 'Added' : 'Add'}
                  onPress={() => void (inList.has(l.id) ? s.library.removeFromList(l.id, key) : s.library.addToList(l.id, key))}
                />
              </View>
            ))}
          </Card>
        )}
        <Button kind="secondary" label="Done" className="self-stretch" onPress={() => setListSheet(false)} />
      </Sheet>
    </Screen>
  );
}
