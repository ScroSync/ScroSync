const SCRIPT = 'own-servers';
type Ext = Pick<typeof globalThis.chrome, 'permissions' | 'scripting' | 'storage'>;

/** Match patterns cannot hold a port everywhere, so this allows the host; the worker compares the whole origin. */
const patternOf = (origin: string) => {
  const u = new URL(origin);
  return `${u.protocol}//${u.hostname}/*`;
};

/** The origin of the server address a user typed, or null. The web app needs https, except on this computer. */
export function serverOrigin(text: string): string | null {
  const typed = text.trim();
  try {
    const u = new URL(/^[a-z]+:\/\//i.test(typed) ? typed : `https://${typed}`);
    const local = u.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(u.hostname);
    // A star would ask for every site.
    return (u.protocol === 'https:' || local) && !u.hostname.includes('*') ? u.origin : null;
  } catch {
    return null;
  }
}

/** Origins of the ScroSync servers the user added on the options page. */
export async function ownServers(ext: Pick<Ext, 'storage'>): Promise<string[]> {
  return ((await ext.storage.local.get('servers')) as { servers?: string[] }).servers ?? [];
}

/** Puts the app bridge on those servers. Chrome forgets registered scripts when the extension updates. */
export async function registerServers(ext: Ext) {
  const matches = [...new Set((await ownServers(ext)).map(patternOf))];
  const old = await ext.scripting.getRegisteredContentScripts({ ids: [SCRIPT] });
  if (old.length) await ext.scripting.unregisterContentScripts({ ids: [SCRIPT] });
  if (matches.length) await ext.scripting.registerContentScripts([{ id: SCRIPT, matches, js: ['content.js'], runAt: 'document_start' }]);
}

/** Must be called right from a click: the browser asks the user for access to this one address. */
export async function addServer(ext: Ext, origin: string): Promise<boolean> {
  if (!(await ext.permissions.request({ origins: [patternOf(origin)] }))) return false;
  await ext.storage.local.set({ servers: [...new Set([...(await ownServers(ext)), origin])] });
  await registerServers(ext);
  return true;
}

export async function removeServer(ext: Ext, origin: string) {
  const left = (await ownServers(ext)).filter((o) => o !== origin);
  await ext.storage.local.set({ servers: left });
  await registerServers(ext);
  // Another server may use the same host with another port.
  if (!left.some((o) => patternOf(o) === patternOf(origin))) await ext.permissions.remove({ origins: [patternOf(origin)] });
}
