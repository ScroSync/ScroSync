/**
 * Holds the latest choice back for `ms`, so that it can still be undone, and only then saves it.
 * A newer choice, or `flush`, saves it at once. Saves run one after another. `save` must handle its own errors.
 */
export function holdBack<T extends object>(save: (item: T) => Promise<void>, onHeld: (item: T | null) => void, ms: number) {
  let held: T | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let saving = Promise.resolve();
  const set = (item: T | null) => {
    clearTimeout(timer);
    held = item;
    onHeld(item);
  };
  const flush = () => {
    const item = held;
    if (item) {
      set(null);
      saving = saving.then(() => save(item));
    }
    return saving;
  };
  return {
    flush,
    hold(item: T) {
      void flush();
      set(item);
      timer = setTimeout(() => void flush(), ms);
    },
    /** Drops the held choice without saving it. */
    undo() {
      const item = held;
      set(null);
      return item;
    },
  };
}
