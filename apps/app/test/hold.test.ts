import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { holdBack } from '../lib/hold';

let saved: string[];
let held: string | null;
const make = () =>
  holdBack<{ id: string }>(
    async ({ id }) => {
      await new Promise((r) => setTimeout(r, id === 'slow' ? 50 : 1));
      saved.push(id);
    },
    (x) => (held = x?.id ?? null),
    1000,
  );

beforeEach(() => {
  vi.useFakeTimers();
  saved = [];
  held = null;
});
afterEach(() => vi.useRealTimers());

it('saves a choice only after the time to undo it has passed', async () => {
  const h = make();
  h.hold({ id: 'a' });
  await vi.advanceTimersByTimeAsync(999);
  expect([saved, held]).toEqual([[], 'a']);
  await vi.advanceTimersByTimeAsync(10);
  expect([saved, held]).toEqual([['a'], null]);
});

it('never saves an undone choice', async () => {
  const h = make();
  h.hold({ id: 'a' });
  expect(h.undo()).toEqual({ id: 'a' });
  await vi.advanceTimersByTimeAsync(5000);
  await h.flush();
  expect([saved, held]).toEqual([[], null]);
});

it('saves the previous choice when a new one comes, one after another', async () => {
  const h = make();
  h.hold({ id: 'slow' });
  h.hold({ id: 'b' });
  expect(held).toBe('b');
  void h.flush();
  await vi.advanceTimersByTimeAsync(100);
  expect(saved).toEqual(['slow', 'b']);
});
