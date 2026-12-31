import { Platform } from 'react-native';
import * as Crypto from 'expo-crypto';
import {
  ApiClient,
  ApiError,
  Library,
  LocalStore,
  SyncEngine,
  fromBase64,
  keysFromMaster,
  parseCanonicalKey,
  showKeyOf,
  toBase64,
  type Account,
  type Keys,
  type Metadata,
  type SqlDriver,
} from '@scrosync/core';
import { openDriver } from './driver';
import { METADATA_MAX_AGE_MS } from './compliance';
import { HOSTED_SERVER } from '@/lib/links';
import { MetadataUnavailableError } from '@/lib/metadataRetry';
import { refreshMetadata } from './metadata';
import { TMDB_TOKEN } from './metadataKeys';
import { secrets } from './secrets';

// noble's randomBytes needs crypto.getRandomValues, which Hermes does not provide by itself.
const g = globalThis as { crypto?: { getRandomValues?: unknown; randomUUID?: unknown } };
g.crypto ??= {};
g.crypto.getRandomValues ??= Crypto.getRandomValues;
g.crypto.randomUUID ??= Crypto.randomUUID;

export const isWeb = Platform.OS === 'web';
export const REFRESH_KEY = 'refreshToken';
export const MASTER_KEY = 'secret:e2eeMaster';

export interface Services {
  store: LocalStore;
  api: ApiClient;
  engine: SyncEngine;
  library: Library;
  serverUrl: string;
  deviceId: string;
  keys: () => Keys | null;
  setMasterKey: (master: Uint8Array | null) => Promise<void>;
  /** Throws once this session ended. Call it right before writing anything outside the store. */
  assertLive: () => void;
}

/** One sign-in on this device. After it ends, its late work fails instead of reaching the next account. */
interface Session {
  over: boolean;
  store: LocalStore;
}

let database: Promise<SqlDriver> | null = null;
let session: Session | null = null;

function openDatabase(): Promise<SqlDriver> {
  database ??= openDriver()
    .then(async (db) => {
      await new LocalStore(db).init();
      return db;
    })
    .catch((e) => {
      database = null; // a later try can work: the other tab may be closed by then
      throw e;
    });
  return database;
}

function assertLive(own: Session): void {
  if (own.over) throw new ApiError(401, 'UNAUTHORIZED');
}

function newSession(database: SqlDriver): Session {
  const guarded = (db: SqlDriver): SqlDriver => ({
    exec: async (sql) => {
      assertLive(own);
      await db.exec(sql);
    },
    run: async (sql, params) => {
      assertLive(own);
      await db.run(sql, params);
    },
    all: (sql, params) => db.all(sql, params),
    tx: (fn) =>
      db.tx(async (inner) => {
        assertLive(own);
        return fn(guarded(inner));
      }),
  });
  const own: Session = { over: false, store: new LocalStore(guarded(database)) };
  return own;
}

/** Everything created before this can no longer write, call the server or change tokens. The library itself stays. */
export function endSession(): void {
  if (session) session.over = true;
  session = null;
}

const sameEmail = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const sameServer = (a: string, b: string) => {
  const key = (url: string) => (URL.canParse(url) ? new URL(url).href : url).replace(/\/+$/, '');
  return key(a) === key(b);
};

/**
 * Whether the library on this device belongs to this account; null when it belongs to nobody. A wrong "no" deletes a
 * library, so either proof is enough: the account id, or the same email on the same server.
 */
export async function ownsLibrary(s: Pick<Services, 'store' | 'serverUrl'>, account: Account): Promise<boolean | null> {
  const [email, server, id] = await Promise.all(['account', 'accountServer', 'accountId'].map((k) => s.store.getMeta(k)));
  if (email == null) return null;
  return id === account.id || (sameEmail(email!, account.email) && (server == null || sameServer(server, s.serverUrl)));
}

/** Syncs only when the server says the session belongs to the owner of this library, whatever token was stored. */
class OwnerSyncEngine extends SyncEngine {
  constructor(store: LocalStore, api: ApiClient, opts: ConstructorParameters<typeof SyncEngine>[2], private isOwner: (a: Account) => Promise<boolean>) {
    super(store, api, opts);
  }

  override async account(): Promise<Account> {
    const account = await super.account();
    if (!(await this.isOwner(account))) throw new ApiError(401, 'UNAUTHORIZED');
    return account;
  }
}

export async function defaultServerUrl(): Promise<string> {
  return (await secrets.get('serverUrl')) ?? process.env.EXPO_PUBLIC_SERVER_URL ?? (isWeb ? globalThis.location.origin : __DEV__ ? 'http://localhost:8080' : HOSTED_SERVER);
}

const LOCAL_NAME = /^[^.]+$|\.(local|localhost|lan|home|internal|arpa|test|ts\.net)$/;
const LOCAL_ADDRESS = /^(127|10|192\.168|169\.254|172\.(1[6-9]|2\d|3[01])|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\.[\d.]+$|^\[(::1|f[cd]|fe[89ab])/;

/** http:// is fine inside a home network or a VPN. Over the internet it would show the password and the library to others. */
export function isUnsafeAddress(url: string): boolean {
  const host = /^http:\/\/(\[[^\]]*\]|[^/:?#]*)/i.exec(url)?.[1]?.toLowerCase();
  return host != null && !(host.startsWith('[') || /^[\d.]+$/.test(host) ? LOCAL_ADDRESS : LOCAL_NAME).test(host);
}

/** Headless-safe: used by the React tree and by the native background task alike. */
export async function createServices(onSignedOut?: () => void, server?: string): Promise<Services> {
  const db = await openDatabase();
  const own = (session ??= newSession(db));
  const { store } = own;
  const serverUrl = server?.replace(/\/+$/, '') || (await defaultServerUrl());
  let deviceId = await secrets.get('deviceId');
  if (!deviceId) {
    deviceId = `${Platform.OS}-${Crypto.randomUUID()}`;
    await secrets.set('deviceId', deviceId);
  }
  const masterB64 = await secrets.get(MASTER_KEY);
  let keys: Keys | null = masterB64 ? keysFromMaster(fromBase64(masterB64)) : null;
  const api = new ApiClient({
    baseUrl: serverUrl,
    web: isWeb,
    fetch: async (...request: Parameters<typeof fetch>) => {
      assertLive(own);
      // Android lets the app use http:// anywhere, because its settings cannot name address ranges. iOS refuses by itself.
      if (!isWeb && isUnsafeAddress(serverUrl)) throw new Error('This server address is not encrypted. Use one that starts with https://.');
      return fetch(...request);
    },
    loadRefreshToken: () => secrets.get(REFRESH_KEY),
    // The token slot is shared: an answer that arrives late must not touch the next account's token.
    saveRefreshToken: async (t) => {
      if (!own.over) await secrets.set(REFRESH_KEY, t);
    },
    onSignedOut: () => {
      if (!own.over) onSignedOut?.();
    },
  });
  const engine = new OwnerSyncEngine(store, api, { deviceId, keys: () => keys }, async (account) => {
    if (await ownsLibrary({ store, serverUrl }, account)) return true;
    if (!own.over) onSignedOut?.();
    return false;
  });
  return {
    store,
    api,
    engine,
    library: new Library(store),
    serverUrl,
    deviceId,
    keys: () => keys,
    assertLive: () => assertLive(own),
    async setMasterKey(master) {
      assertLive(own);
      keys = master ? keysFromMaster(master) : null;
      await secrets.set(MASTER_KEY, master ? toBase64(master) : null);
      await engine.unlockNotes();
    },
  };
}

const DAY = 86_400_000;
const BUSY = 10 * 60_000;
const WAITING = 'metadataWaiting';

/** Titles not to ask about yet, with the time they may be asked again. A new TMDB token knows more titles, so it starts over. */
async function waitingTitles(s: Services, version: string | null): Promise<Record<string, number>> {
  const saved = JSON.parse((await s.store.getMeta(WAITING)) ?? 'null') as { version: string | null; until: Record<string, number> } | null;
  return saved?.version === version ? Object.fromEntries(Object.entries(saved.until).filter(([, until]) => until > Date.now())) : {};
}

/** Little changes after a show has ended or a film has been out for three months. With a TMDB token, only a copy from TMDB counts. */
const settled = (m: Metadata, hasToken: boolean) =>
  (m.mediaType === 'tv' ? /^(ended|cancell?ed)$/i.test(m.status ?? '') : Date.now() - Date.parse(m.releaseDate ?? '') > 90 * DAY) &&
  (!hasToken || !!m.posterPath?.startsWith('/'));

/**
 * Fetches metadata on-device for library titles that lack it or whose copy is old: missing ones first, then the oldest
 * copies. A copy lasts a day, or 30 days for a settled title, so that ended shows do not hold back the airing ones.
 */
export async function ensureMetadata(s: Services, limit = 25): Promise<void> {
  await s.store.purgeMetadataCache(METADATA_MAX_AGE_MS);
  const wanted = new Set<string>();
  for (const st of await s.store.states()) {
    if (st.deleted) continue;
    const key = showKeyOf(st.canonicalKey) ?? st.canonicalKey;
    if (parseCanonicalKey(key)?.scheme === 'tmdb') wanted.add(key);
  }
  const copies = new Map((await s.store.allDocs<Metadata>('media_metadata_cache')).map((d) => [d.key, d.data]));
  const at = (key: string) => copies.get(key)?.refreshedAt ?? '';
  const version = await s.store.getMeta('metadataKeysVersion');
  const hasToken = !!(await secrets.get(TMDB_TOKEN));
  const lasts = (key: string) => (copies.has(key) && settled(copies.get(key)!, hasToken) ? 30 * DAY : DAY);
  const waiting = await waitingTitles(s, version);
  const due = [...wanted].filter((key) => !waiting[key] && !(Date.now() - Date.parse(at(key)) < lasts(key))).sort((a, b) => at(a).localeCompare(at(b)));
  let refused = 0;
  const unsent = await s.store.outboxSize();
  try {
    for (const key of due.slice(0, limit)) {
      // Without a TMDB token this takes a second per title. A change made meanwhile goes first; the sync that sends it carries on here.
      if ((await s.store.outboxSize()) > unsent) return;
      const p = parseCanonicalKey(key)!;
      try {
        const meta = await refreshMetadata(s, key, p.kind === 'movie' ? 'movie' : 'tv', Number(p.id));
        if (!meta) waiting[key] = Date.now() + DAY; // no database knows it
        else if (meta.refreshedAt === at(key)) waiting[key] = Date.now() + BUSY; // TMDB failed and the old copy stayed
      } catch (e) {
        if (!(e instanceof MetadataUnavailableError)) throw e;
        // One title the databases refuse must not hold back the rest; three refusals mean they are busy for everyone.
        waiting[key] = Date.now() + BUSY;
        if (++refused === 3) return; // the next sync carries on from here
      }
    }
  } finally {
    await s.store.setMeta(WAITING, JSON.stringify({ version, until: waiting }));
  }
}
