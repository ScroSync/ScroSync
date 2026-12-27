import { useEffect, useState } from 'react';
import { AppState, Pressable, View } from 'react-native';
import { PROVIDERS } from '@scrosync/adapters';
import { resolveReview, type ReviewEntry } from '@scrosync/resolver';
import { Button, Card, Divider, Empty, Icon, Poster, Progress, Row, Screen, Txt, goBack, useTheme } from '@/components/ui';
import { errorText } from '@/lib/errors';
import { holdBack } from '@/lib/hold';
import { timeZone, useLive, useServices } from '@/storage/ServicesProvider';
import { makeResolver } from '@/svod/sources';

/** How long a choice can be undone. It is saved after that, on the next choice, or on leaving the screen. */
const UNDO_MS = 8000;

type Choice = { key: string; title: string; tmdbId: number | null };

/** Titles scored 0.60–0.84: the user picks one of the top 3 TMDB candidates or keeps the raw title. */
export default function Review() {
  const s = useServices();
  const t = useTheme();
  const entries = useLive((x) => x.store.allDocs<ReviewEntry>('match_review'));
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<Record<string, number | null>>({});
  // Total is fixed at first load so the counter never shrinks; it only rises if new titles arrive mid-review.
  const [total, setTotal] = useState(0);
  if (entries && entries.length > total) setTotal(entries.length);
  // Titles the user decided on: hidden at once, and shown again after Undo or when the choice could not be saved.
  const [decided, setDecided] = useState<ReadonlySet<string>>(new Set());
  const [held, setHeld] = useState<Choice | null>(null);
  const showAgain = (key: string) => setDecided((d) => new Set([...d].filter((k) => k !== key)));
  const [choices] = useState(() =>
    holdBack<Choice>(
      async ({ key, tmdbId }) => {
        try {
          await resolveReview(await makeResolver(s), s.library, s.store, key, tmdbId, timeZone);
          setError(null);
        } catch (e) {
          setError(errorText(e));
          showAgain(key);
        }
      },
      setHeld,
      UNDO_MS,
    ),
  );
  useEffect(() => {
    const away = AppState.addEventListener('change', (state) => state === 'background' && void choices.flush());
    return () => {
      away.remove();
      void choices.flush();
    };
  }, [choices]);

  const decide = (choice: Choice) => {
    setDecided((d) => new Set(d).add(choice.key));
    choices.hold(choice);
  };
  const undo = (
    <Button
      size="sm"
      kind="secondary"
      icon="rotate-ccw"
      label="Undo"
      accessibilityLabel={held ? `Undo the choice for ${held.title}` : 'Undo'}
      disabled={!held}
      onPress={() => {
        const choice = choices.undo();
        if (choice) showAgain(choice.key);
      }}
    />
  );

  const all = (entries ?? []).filter((e) => !decided.has(e.key));
  if (entries && all.length === 0) {
    return (
      <Screen back="You" title="Match review">
        {held ? <Row className="justify-end">{undo}</Row> : null}
        <Empty art="empty-review" title="All matched" actions={<Button label="Back to You" onPress={goBack} />}>
          Every title from your services has a match.
        </Empty>
      </Screen>
    );
  }

  // One card at a time: only the first remaining entry is shown; the next one appears once this is decided.
  const list = all.slice(0, 1);
  return (
    <Screen back="You" title="Match review">
      <Txt tone="muted">These titles from your streaming services matched more than one entry or matched only loosely. Pick the right one; every play of it is updated.</Txt>
      {error ? <Txt tone="danger">{error}</Txt> : null}
      {list.length > 0 ? (
        <Row className="flex-nowrap">
          <Txt variant="sub" tone="link" weight={700}>{`${all.length} left`}</Txt>
          <View className="flex-1">
            <Progress pct={((total - all.length) / total) * 100} />
          </View>
          {undo}
        </Row>
      ) : null}
      {list.map(({ key, data }) => {
        const source = PROVIDERS[data.provider]?.name ?? data.provider;
        const sel = picked[key] ?? data.candidates[0]?.tmdbId ?? null;
        return (
          <Card key={key}>
            <Txt variant="label" tone="muted">
              From {source}
            </Txt>
            <Txt variant="section">{data.title}</Txt>
            <Txt variant="sub" tone="muted">
              {data.kind === 'episode' ? 'Show' : 'Movie'} · {data.items.length} play{data.items.length === 1 ? '' : 's'}
            </Txt>
            <View>
              {data.candidates.map((c, ci) => {
                const on = sel === c.tmdbId;
                return (
                  <View key={c.tmdbId}>
                    {ci > 0 ? <Divider /> : null}
                    <Pressable
                      onPress={() => setPicked((p) => ({ ...p, [key]: c.tmdbId }))}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: on }}
                      accessibilityLabel={`Match to ${c.title} ${c.year ?? ''}`}
                      className="py-1.5 active:opacity-80"
                    >
                      <Row className="flex-nowrap gap-3">
                        <Poster path={c.posterPath} size={48} />
                        <View className="flex-1 gap-0.5">
                          <Txt variant="headline" numberOfLines={1}>
                            {c.title}
                          </Txt>
                          <Txt variant="sub" tone="muted">
                            {c.year ?? 'Year unknown'} · {Math.round(c.score * 100)}% match
                          </Txt>
                        </View>
                        <Icon name={on ? 'circle-check' : 'circle'} size={22} color={on ? t.link : t.muted} />
                      </Row>
                    </Pressable>
                  </View>
                );
              })}
            </View>
            <Button label="Use this match" disabled={sel == null} className="self-stretch" onPress={() => decide({ key, title: data.title, tmdbId: sel })} />
            <Button kind="ghost" label="None of these — keep the original title" onPress={() => decide({ key, title: data.title, tmdbId: null })} />
          </Card>
        );
      })}
    </Screen>
  );
}
