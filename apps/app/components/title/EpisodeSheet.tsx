import { useState } from 'react';
import { Linking, View } from 'react-native';
import { router } from 'expo-router';
import { Button, Rating, Row, Sheet, Still, Txt, useToast } from '@/components/ui';
import { OpenInButton } from '@/components/title/OpenInButton';
import { PeopleRow, useEpisodeDetails } from '@/components/title/details';
import { useWatched, type Mark } from '@/components/title/Watched';
import { idsOf, stremioUrl, titleOf } from '@/lib/media';
import { today, useLibrary, useServices } from '@/storage/ServicesProvider';

/** Actions for one episode: watched toggle, watched-up-to-here, rating, Stremio, details. Parent mounts it only while open. */
export function EpisodeSheet({ showKey, season, episode, onClose, fromDetail }: {
  showKey: string; season: number; episode: number; onClose: () => void; fromDetail?: boolean;
}) {
  const s = useServices();
  const data = useLibrary();
  const toast = useToast();
  const { mark } = useWatched();
  const [shown, setShown] = useState(false);
  const meta = data?.meta.get(showKey);
  const ep = meta?.episodes.find((e) => e.season === season && e.episode === episode);
  const epKey = `${showKey}:s${season}:e${episode}`;
  const done = !!data?.states.some((x) => x.canonicalKey === epKey && x.status === 'completed');
  const state = data?.states.find((x) => x.canonicalKey === epKey);
  const ids = idsOf(showKey, meta);
  const aired = ep?.airDate != null && ep.airDate <= today();
  const d = useEpisodeDetails(meta?.tmdbId, season, episode);
  const still = d?.still_path ?? ep?.stillPath;

  if (!data) return null;

  const hidden = !!data.hideSpoilers && !done && !shown;
  const showTitle = titleOf(showKey, undefined, data.meta);
  const episodeTitle = `S${season} · E${episode}${ep?.name && !hidden ? ` · ${ep.name}` : ''}`;
  const sub = [
    showTitle,
    ep?.airDate ? (aired ? ep.airDate : `Airs ${ep.airDate}`) : null,
    aired && (ep?.runtime ?? meta?.runtimeMins) ? `${ep?.runtime ?? meta?.runtimeMins} min` : null,
    d?.rating && !hidden ? `Rating ${d.rating}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const markWatchedHere = () => {
    if (!ids) return;
    const marks: Mark[] = [];
    for (const e of meta?.episodes ?? []) {
      if (e.season <= 0) continue;
      if (e.airDate == null || e.airDate > today()) continue;
      if (e.season > season || (e.season === season && e.episode > episode)) continue;
      const key = `${showKey}:s${e.season}:e${e.episode}`;
      if (data.states.some((x) => x.canonicalKey === key && x.status === 'completed')) continue;
      marks.push({ ids: { ...ids, mediaType: 'episode', season: e.season, episode: e.episode }, released: e.airDate });
    }
    onClose();
    if (marks.length === 0) toast({ message: 'Already up to date' });
    else mark(marks, marks.length === 1 ? 'Episode watched' : `${marks.length} episodes watched`);
  };

  return (
    <Sheet visible onClose={onClose}>
      <Row className="flex-nowrap items-start gap-3">
        <Still path={still} width={72} blur={hidden} />
        <View className="flex-1 gap-0.5">
          <Txt variant="headline" weight={800} numberOfLines={2}>{episodeTitle}</Txt>
          {sub ? <Txt variant="sub" tone="muted" numberOfLines={2}>{sub}</Txt> : null}
        </View>
      </Row>
      {hidden && (ep?.name || ep?.overview || still) ? (
        <Button size="sm" kind="secondary" label="Show name, picture and text" className="self-start" onPress={() => setShown(true)} />
      ) : null}
      {!hidden && (d?.overview ?? ep?.overview) ? <Txt tone="muted" numberOfLines={4}>{d?.overview ?? ep?.overview}</Txt> : null}

      <Button
        kind={done ? 'secondary' : 'primary'}
        icon={done ? 'rotate-ccw' : 'check'}
        label={done ? 'Mark unwatched' : 'Mark watched'}
        disabled={!aired && !done}
        className="self-stretch"
        onPress={async () => {
          if (done) {
            await s.library.markUnwatched(epKey);
            onClose();
            toast({ message: 'Marked unwatched' });
          } else {
            if (!ids) return;
            onClose();
            mark([{ ids: { ...ids, mediaType: 'episode', season, episode }, released: ep?.airDate }], `S${season} · E${episode} watched`);
          }
        }}
      />

      <OpenInButton itemKey={epKey} events={data.events} />

      {season > 0 ? (
        <Button
          kind="outline"
          icon="check"
          label="Watched up to here"
          disabled={!aired}
          className="self-stretch"
          onPress={markWatchedHere}
        />
      ) : null}

      <Txt variant="label" tone="muted">Your rating</Txt>
      <Rating value={state?.userRating} onChange={(n) => void s.library.update(epKey, { userRating: n })} />

      {d && !hidden && d.crew.length + d.guest_stars.length > 0 ? (
        <>
          <Txt variant="label" tone="muted">Cast & crew</Txt>
          <PeopleRow people={[...d.crew, ...d.guest_stars]} from={fromDetail ? titleOf(showKey, undefined, data.meta) : 'Home'} onOpen={onClose} />
        </>
      ) : null}

      <Row className="flex-nowrap gap-2">
        {ids?.imdbId ? (
          <Button kind="ghost" icon="external-link" label="Open in Stremio" className="flex-1" onPress={() => void Linking.openURL(stremioUrl(ids.imdbId!, season, episode))} />
        ) : null}
        {!fromDetail ? (
          <Button
            kind="ghost"
            icon="info"
            label="Show details"
            className="flex-1"
            onPress={() => {
              onClose();
              router.push({ pathname: '/item/[key]', params: { key: showKey } });
            }}
          />
        ) : null}
      </Row>
    </Sheet>
  );
}
