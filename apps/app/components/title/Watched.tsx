import { createContext, useContext, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import type { Ids, WatchEvent } from '@scrosync/core';
import { Button, Card, Divider, ListRow, Sheet, Txt, useToast } from '@/components/ui';
import { idsOf } from '@/lib/media';
import { today, useServices } from '@/storage/ServicesProvider';
import { DatePick } from './DatePick';

/** One title to mark. `released` is its release day, offered as the day it was watched. */
export interface Mark {
  ids: Ids & { title?: string | null };
  released?: string | null;
}
type Undo = () => Promise<void>;
interface Asked {
  marks: Mark[];
  label: string;
  /** Takes back what the date replaces: the marks just made, or an earlier play. That one can be put back. */
  replace: () => Promise<Undo | void>;
}

const Ctx = createContext<{ mark: (marks: Mark[], label: string) => void; changeDate: (play: WatchEvent, released: string | null | undefined, label: string) => void }>({ mark: () => undefined, changeDate: () => undefined });

const dayText = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC', ...(day.slice(0, 4) === today().slice(0, 4) ? {} : { year: 'numeric' }) });

/** Marks titles watched now, with a message that offers another date and Undo. Mount once, inside ToastProvider. */
export function WatchedProvider({ children }: { children: ReactNode }) {
  const s = useServices();
  const toast = useToast();
  const [asked, setAsked] = useState<Asked | null>(null);
  const [day, setDay] = useState<string | null>(null);

  const save = async ({ marks, label, replace }: Omit<Asked, 'replace'> & { replace?: Asked['replace'] }, on?: string | 'release') => {
    const putBack = await replace?.();
    const undo = putBack ? [putBack] : [];
    for (const m of marks) undo.push(await s.library.markWatchedWithUndo(m.ids, on === 'release' ? m.released! : on));
    const back = async () => {
      for (const run of [...undo].reverse()) await run();
    };
    toast({
      message: on ? `${label} on ${on === 'release' ? (marks.length > 1 ? 'their release days' : dayText(marks[0]!.released!)) : dayText(on)}` : label,
      actions: [...(replace ? [] : [{ label: 'Change date', onPress: () => setAsked({ marks, label, replace: back }) }]), { label: 'Undo', onPress: () => void back() }],
    });
  };
  const close = () => {
    setAsked(null);
    setDay(null);
  };
  const choose = (on?: string) => {
    if (asked) void save(asked, on);
    close();
  };
  const now = today();
  const released = asked?.marks.every((m) => m.released && m.released <= now) ? asked.marks[0]?.released : null;

  return (
    <Ctx.Provider
      value={{
        mark: (marks, label) => void save({ marks, label }),
        changeDate: (play, at, label) => {
          const ids = idsOf(play.canonicalKey!);
          if (ids) setAsked({ marks: [{ ids: { ...ids, title: play.title ?? null }, released: at ?? null }], label, replace: () => s.library.removePlay(play) });
        },
      }}
    >
      {children}
      <Sheet visible={asked != null} onClose={close}>
        <Txt variant="headline">When did you watch it?</Txt>
        {day ? (
          <>
            <DatePick value={day} max={now} onChange={setDay} onCancel={() => setDay(null)} />
            <Button label={`Save ${dayText(day)}`} className="self-stretch" onPress={() => choose(day)} />
          </>
        ) : (
          <Card padded={false} tone="surface2">
            <ListRow title="Now" onPress={() => choose()} />
            {released ? (
              <View>
                <Divider inset={16} />
                <ListRow title={asked!.marks.length > 1 ? 'On their release days' : 'On its release day'} right={asked!.marks.length > 1 ? undefined : dayText(released)} onPress={() => choose('release')} />
              </View>
            ) : null}
            <Divider inset={16} />
            <ListRow title="Choose a date" right="chevron" onPress={() => setDay(now)} />
          </Card>
        )}
      </Sheet>
    </Ctx.Provider>
  );
}

export const useWatched = () => useContext(Ctx);
