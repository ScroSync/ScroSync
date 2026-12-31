import type { LocalStore } from './store';
import { MAX_LIST_NAME, type CustomList, type MediaState, type StateStatus, type WatchEvent } from './schemas';
import { canonicalKey, scrobbleEventId, uuid, type Ids } from './ids';
import { deriveState, isDuplicatePlay } from './aggregate';

/** User-facing actions. Each one is a local, offline write that the outbox pushes later. */
export class Library {
  constructor(private store: LocalStore) {}

  /**
   * Ingests plays (adapters, imports, manual marks). Live-scrobble duplicates within 5 minutes are dropped;
   * each touched item's canonical state is recomputed from its plays.
   */
  async recordEvents(events: WatchEvent[]): Promise<number> {
    const touched = new Set<string>();
    const accepted: WatchEvent[] = [];
    for (const e of events) {
      if (e.canonicalKey) {
        const existing = await this.store.eventsFor(e.canonicalKey);
        if (isDuplicatePlay([...existing, ...accepted], e)) continue;
        touched.add(e.canonicalKey);
      }
      accepted.push(e);
    }
    await this.store.write('watch_events', accepted);
    for (const key of touched) await this.recompute(key);
    return accepted.length;
  }

  /**
   * Rebuilds the automated fields (status, plays, progress, dates), which merge by lattice/max, not by time.
   * updatedAt is left alone: it dates the user fields (rating, notes, hidden), so a background play must not
   * make this device's stale rating beat a newer one from another device.
   */
  async recompute(key: string): Promise<void> {
    const now = this.store.now();
    const existing = await this.store.get('canonical_media_state', key);
    const derived = deriveState(key, await this.store.eventsFor(key), now);
    const { userRating, hiddenFromProgress, notes, title, encryptedNotes, updatedAt } = existing ?? derived;
    await this.store.write('canonical_media_state', [{ ...existing, ...derived, userRating, hiddenFromProgress, notes, title, encryptedNotes, updatedAt }]);
  }

  /** `at` is a moment, or a day like "2026-12-23" when the time is not known. */
  async markWatched(ids: Ids & { title?: string | null }, at = this.store.now(), source = 'manual'): Promise<string | null> {
    const day = at.length === 10;
    if (day) at += 'T00:00:00.000Z';
    const key = canonicalKey(ids);
    if (!key) return null;
    const clientEventId = scrobbleEventId(source, key, at);
    const removed = await this.store.get('watch_events', clientEventId); // the same day can be picked again after an undo
    await this.recordEvents([{
      clientEventId,
      canonicalKey: key,
      provider: source,
      mediaType: ids.mediaType === 'show' ? 'series' : ids.mediaType ?? null,
      title: ids.title ?? null,
      season: ids.season ?? null,
      episode: ids.episode ?? null,
      tmdbId: ids.tmdbId ?? null,
      imdbId: ids.imdbId ?? null,
      tvdbId: ids.tvdbId ?? null,
      watchedAt: at,
      timestampPrecision: day ? 'day_only' : 'exact',
      progressPct: 100,
      status: 'completed',
      deleted: false,
      updatedAt: this.store.now(removed?.updatedAt),
    }]);
    const cur = await this.store.get('canonical_media_state', key);
    // The user's own mark counts even when an earlier choice is dated after it: they picked a past day, or a clock ran ahead.
    if (cur?.manualOverrideAt && cur.manualOverrideAt > (source === 'manual' ? at : this.store.now())) {
      const { status, playCount, maxProgressPct } = deriveState(key, await this.store.eventsFor(key), at);
      await this.store.write('canonical_media_state', [{ ...cur, status, playCount, maxProgressPct, manualOverrideAt: this.store.now(cur.manualOverrideAt) }]);
    }
    return key;
  }

  /** Marks watched for a button that offers Undo: the returned call takes back only that play and restores the state before it. `on` is a day. */
  async markWatchedWithUndo(ids: Ids & { title?: string | null }, on?: string): Promise<() => Promise<void>> {
    const at = on ? `${on}T00:00:00.000Z` : this.store.now();
    const key = canonicalKey(ids);
    if (!key) return async () => undefined;
    const before = await this.store.get('canonical_media_state', key);
    await this.markWatched(ids, on ?? at);
    return async () => {
      const play = await this.store.get('watch_events', scrobbleEventId('manual', key, at));
      if (!play || play.deleted) return; // dropped as a repeat of another play, or already undone
      await this.removePlay(play, before);
    };
  }

  /** Removes one play. The returned call puts it back. */
  async removePlay(play: WatchEvent, before?: MediaState): Promise<() => Promise<void>> {
    const cur = play.canonicalKey ? await this.store.get('canonical_media_state', play.canonicalKey) : undefined;
    await this.setPlay(play, true, before);
    return () => this.setPlay(play, false, cur);
  }

  /** The title goes back to `before` when that has as many plays as are left, else to what they add up to. */
  private async setPlay(play: WatchEvent, deleted: boolean, before?: MediaState): Promise<void> {
    const stored = await this.store.get('watch_events', play.clientEventId);
    await this.store.write('watch_events', [{ ...play, deleted, updatedAt: this.store.now(play.updatedAt, stored?.updatedAt) }]);
    const key = play.canonicalKey;
    const cur = key ? await this.store.get('canonical_media_state', key) : undefined;
    if (!key || !cur) return; // a YouTube video has no state
    const left = deriveState(key, await this.store.eventsFor(key), this.store.now());
    // When the play count differs from before, another tap or a sync changed the plays: go by the ones that are left.
    const { status, playCount, maxProgressPct } = before?.playCount === left.playCount ? before : left;
    await this.store.write('canonical_media_state', [{ ...cur, status, playCount, maxProgressPct, manualOverrideAt: this.store.now(cur.manualOverrideAt, play.watchedAt) }]);
  }

  /** Removes the item's plays and pins it unwatched; the manual override beats older automated reports. */
  async markUnwatched(key: string): Promise<void> {
    const plays = (await this.store.eventsFor(key)).filter((e) => !e.deleted);
    await this.store.write('watch_events', plays.map((e) => ({ ...e, deleted: true, updatedAt: this.store.now(e.updatedAt) })));
    const cur = await this.store.get('canonical_media_state', key);
    const now = this.store.now(cur?.updatedAt, cur?.manualOverrideAt);
    await this.store.write('canonical_media_state', [{ ...(cur ?? { canonicalKey: key, playCount: 0, hiddenFromProgress: false, deleted: false }), status: null, playCount: 0, maxProgressPct: 0, manualOverrideAt: now, updatedAt: now } as MediaState]);
  }

  /** Watchlist (plan_to_watch) and dropped are deliberate user choices, so they carry a manual override. */
  async setStatus(ids: Ids & { title?: string | null }, status: StateStatus | null): Promise<string | null> {
    const key = canonicalKey(ids);
    if (!key) return null;
    const cur = await this.store.get('canonical_media_state', key);
    const now = this.store.now(cur?.updatedAt, cur?.manualOverrideAt);
    await this.store.write('canonical_media_state', [{
      ...(cur ?? { canonicalKey: key, playCount: 0, hiddenFromProgress: false, deleted: false }),
      mediaType: ids.mediaType === 'show' ? 'series' : (ids.mediaType ?? cur?.mediaType ?? null),
      tmdbId: ids.tmdbId ?? cur?.tmdbId ?? null,
      imdbId: ids.imdbId ?? cur?.imdbId ?? null,
      tvdbId: ids.tvdbId ?? cur?.tvdbId ?? null,
      title: ids.title ?? cur?.title ?? null,
      status,
      // After the last play, which can be dated tomorrow in UTC when only its day is known: a newer play would decide.
      manualOverrideAt: this.store.now(now, cur?.lastWatchedAt),
      deleted: false,
      updatedAt: now,
    } as MediaState]);
    return key;
  }

  async update(key: string, patch: Partial<Pick<MediaState, 'userRating' | 'notes' | 'hiddenFromProgress' | 'pinned' | 'deleted'>>): Promise<void> {
    // Rating or noting an unwatched title creates its row without a manual override, so older imported plays still land.
    const cur = (await this.store.get('canonical_media_state', key)) ?? ({ canonicalKey: key, status: null, playCount: 0, hiddenFromProgress: false, deleted: false } as MediaState);
    // A cleared note is '', because a missing one means "not readable here" to the merge.
    const notes = patch.notes === null ? { notes: '' } : {};
    await this.store.write('canonical_media_state', [{ ...cur, ...patch, ...notes, updatedAt: this.store.now(cur.updatedAt) }]);
  }

  async saveList(list: Partial<CustomList> & { name: string }): Promise<string> {
    const id = list.id ?? uuid();
    const name = list.name.slice(0, MAX_LIST_NAME).replace(/[\uD800-\uDBFF]$/, ''); // never half an emoji
    const cur = list.id ? await this.store.get('custom_lists', list.id) : undefined;
    await this.store.write('custom_lists', [{
      isSmart: false,
      exposeInStremio: false,
      deleted: false,
      ...cur,
      ...list,
      id,
      name,
      slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 100),
      updatedAt: this.store.now(cur?.updatedAt),
    }]);
    return id;
  }

  async deleteList(id: string): Promise<void> {
    const cur = await this.store.get('custom_lists', id);
    if (cur) await this.store.write('custom_lists', [{ ...cur, deleted: true, updatedAt: this.store.now(cur.updatedAt) }]);
  }

  async addToList(listId: string, key: string): Promise<void> {
    const items = await this.store.itemsOf(listId);
    const rank = items.filter((i) => !i.deleted).reduce((m, i) => Math.max(m, i.rankOrder ?? 0), 0) + 1;
    const now = this.store.now(items.find((i) => i.canonicalKey === key)?.updatedAt);
    await this.store.write('list_items', [{ listId, canonicalKey: key, rankOrder: rank, addedAt: now, deleted: false, updatedAt: now }]);
  }

  async removeFromList(listId: string, key: string): Promise<void> {
    const cur = await this.store.get('list_items', `${listId}|${key}`);
    if (cur) await this.store.write('list_items', [{ ...cur, deleted: true, updatedAt: this.store.now(cur.updatedAt) }]);
  }

  /** Manual rank ordering: keys in their new order. */
  async reorder(listId: string, keys: string[]): Promise<void> {
    const items = new Map((await this.store.itemsOf(listId)).map((i) => [i.canonicalKey, i]));
    await this.store.write('list_items', keys.flatMap((k, i) => {
      const cur = items.get(k);
      return cur ? [{ ...cur, rankOrder: i + 1, updatedAt: this.store.now(cur.updatedAt) }] : [];
    }));
  }
}
