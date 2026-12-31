import { expect, it } from 'vitest';
import { addServer, ownServers, registerServers, removeServer, serverOrigin } from '../src/servers';

function fakeExt(allow = true) {
  let stored: Record<string, unknown> = {};
  const scripts = new Map<string, { matches: string[] }>();
  const asked: string[] = [];
  const removed: string[] = [];
  const ext = {
    permissions: {
      request: async (p: { origins: string[] }) => (asked.push(...p.origins), allow),
      remove: async (p: { origins: string[] }) => (removed.push(...p.origins), true),
    },
    storage: { local: { get: async () => stored, set: async (o: object) => void (stored = { ...stored, ...o }) } },
    scripting: {
      getRegisteredContentScripts: async () => [...scripts.values()],
      unregisterContentScripts: async ({ ids }: { ids: string[] }) => ids.forEach((id) => scripts.delete(id)),
      registerContentScripts: async (all: { id: string; matches: string[] }[]) =>
        all.forEach((s) => {
          if (scripts.has(s.id)) throw new Error('duplicate id');
          scripts.set(s.id, s);
        }),
    },
  };
  return { ext: ext as unknown as typeof globalThis.chrome, scripts, asked, removed, matches: () => [...scripts.values()].flatMap((s) => s.matches) };
}

it('takes only an address that one server can have', () => {
  expect(serverOrigin(' scrosync.example.com ')).toBe('https://scrosync.example.com');
  expect(serverOrigin('https://home.example.com:8443/library?x=1')).toBe('https://home.example.com:8443');
  expect(serverOrigin('http://localhost:8080')).toBe('http://localhost:8080');
  for (const bad of ['', '*', 'https://*', 'https://*.example.com', 'http://example.com', 'ftp://example.com', 'javascript:alert(1)', 'file:///etc']) expect(serverOrigin(bad), bad).toBeNull();
});

it('adds, keeps through an update and removes the servers of the user', async () => {
  const f = fakeExt();
  expect(await addServer(f.ext, 'https://a.example')).toBe(true);
  await addServer(f.ext, 'https://b.example:8443');
  await addServer(f.ext, 'https://b.example');
  expect(f.asked).toEqual(['https://a.example/*', 'https://b.example/*', 'https://b.example/*']);
  expect(f.matches()).toEqual(['https://a.example/*', 'https://b.example/*']);
  f.scripts.clear(); // what Chrome does on an update
  await registerServers(f.ext);
  expect(f.matches()).toEqual(['https://a.example/*', 'https://b.example/*']);
  await removeServer(f.ext, 'https://b.example');
  expect(f.removed).toEqual([]); // the other port still needs the host
  await removeServer(f.ext, 'https://b.example:8443');
  expect(f.removed).toEqual(['https://b.example/*']);
  await removeServer(f.ext, 'https://a.example');
  expect([await ownServers(f.ext), f.matches()]).toEqual([[], []]);
});

it('adds nothing when the user says no to the browser', async () => {
  const f = fakeExt(false);
  expect(await addServer(f.ext, 'https://a.example')).toBe(false);
  expect([await ownServers(f.ext), f.matches()]).toEqual([[], []]);
});
