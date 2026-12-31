import { SvodItemSchema, type RunResult, type SvodItem } from '@scrosync/adapters';
import * as z from 'zod';
import { TransportError, WATCHDOG_MS, type Transport } from './protocol';

const Ping = z.object({ ok: z.literal(true), version: z.string(), granted: z.array(z.string()) });

// The extension puts a content script on this page (apps/extension/src/content.ts); it answers window.postMessage.
const BRIDGE_REQUEST = '__scrosyncBridgeRequest';
const BRIDGE_MESSAGE = '__scrosyncBridgeMessage';
interface Pending {
  resolve: (value: unknown) => void;
  reject: (e: Error) => void;
  timer: ReturnType<typeof setTimeout>;
  onChunk?: (items: SvodItem[]) => void;
}
const pending = new Map<string, Pending>();
let listening = false;

function newId() {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  return c?.randomUUID?.() ?? `bridge-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function settle(id: string, fn: (p: Pending) => void) {
  const p = pending.get(id);
  if (!p) return;
  pending.delete(id);
  clearTimeout(p.timer);
  fn(p);
}

function ensureBridgeListener() {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  window.addEventListener('message', (e) => {
    if (e.source !== window || e.origin !== globalThis.location.origin) return;
    const m = e.data as {
      [BRIDGE_MESSAGE]?: boolean;
      id?: unknown;
      kind?: string;
      value?: unknown;
      error?: string;
      items?: unknown[];
      result?: RunResult;
      message?: string;
      security?: boolean;
    } | null;
    if (!m || m[BRIDGE_MESSAGE] !== true || typeof m.id !== 'string') return;
    const id = m.id;
    if (m.kind === 'chunk') {
      const p = pending.get(id);
      if (!p) return;
      const items = z.array(SvodItemSchema).safeParse(m.items);
      if (items.success) p.onChunk?.(items.data);
      else settle(id, (x) => x.reject(new TransportError('malformed chunk', 'page')));
    } else if (m.kind === 'reply') {
      settle(id, (p) => (m.error ? p.reject(new TransportError(m.error, 'unavailable')) : p.resolve(m.value)));
    } else if (m.kind === 'done') {
      settle(id, (p) => p.resolve(m.result));
    } else if (m.kind === 'error') {
      const message = String(m.message ?? 'extension error');
      settle(id, (p) => p.reject(new TransportError(message, m.security ? 'security' : message.startsWith('NOT_GRANTED') ? 'not_granted' : 'page')));
    }
  });
}

function bridgeSend(msg: { type: 'ping' | 'grant' | 'revoke'; provider?: string }): Promise<unknown> {
  ensureBridgeListener();
  if (typeof window === 'undefined') return Promise.reject(new TransportError('ScroSync extension not installed', 'unavailable'));
  const id = newId();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new TransportError('ScroSync extension not installed', 'unavailable'));
    }, 1200);
    pending.set(id, { resolve, reject, timer });
    window.postMessage({ [BRIDGE_REQUEST]: true, id, ...msg }, globalThis.location.origin);
  });
}

function bridgeRun(req: Parameters<Transport['run']>[0], onChunk: (items: SvodItem[]) => void): Promise<RunResult> {
  ensureBridgeListener();
  if (typeof window === 'undefined') return Promise.reject(new TransportError('ScroSync extension not installed', 'unavailable'));
  const id = newId();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new TransportError('extension watchdog', 'timeout'));
    }, WATCHDOG_MS + 15_000);
    pending.set(id, { resolve: (v) => resolve(v as RunResult), reject, onChunk, timer });
    window.postMessage({ [BRIDGE_REQUEST]: true, id, type: 'run', req }, globalThis.location.origin);
  });
}

export const transport: Transport = {
  kind: 'extension',
  async status() {
    try {
      const r = Ping.parse(await bridgeSend({ type: 'ping' }));
      return { available: true, granted: r.granted, detail: `extension ${r.version}` };
    } catch (e) {
      return { available: false, granted: [], detail: e instanceof Error ? e.message : String(e) };
    }
  },
  run: bridgeRun,
  async connect(provider) {
    await bridgeSend({ type: 'grant', provider });
    return true;
  },
  async disconnect(provider) {
    await bridgeSend({ type: 'revoke', provider });
  },
};
