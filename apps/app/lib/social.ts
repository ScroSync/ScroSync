import { Platform } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { openAuthSessionAsync } from 'expo-web-browser';
import { sha256Hex, type SocialProof, type SocialProvider } from '@scrosync/core';

/** Why the provider was asked: the web app leaves the page meanwhile and has to know where to go on. */
export type Purpose = 'signIn' | 'delete';

interface Question {
  provider: SocialProvider;
  purpose: Purpose;
  state: string;
  nonce: string;
}

export const PROVIDER_NAME: Record<SocialProvider, string> = { GOOGLE: 'Google', APPLE: 'Apple' };
export const NOT_COMPLETED = 'The sign-in was not completed. Try again.';

const isWeb = Platform.OS === 'web';
const KEY = 'scrosync.socialSignIn';

/** The provider answers to the ScroSync server, which sends the answer on to this app (AuthController.callback). */
export function signInUrl(clientId: string, server: string, q: Question): string {
  const google = q.provider === 'GOOGLE';
  const params = {
    client_id: clientId,
    redirect_uri: `${server}/api/v1/auth/callback`,
    response_type: google ? 'id_token' : 'code id_token',
    response_mode: 'form_post',
    scope: google ? 'openid email' : 'email',
    state: q.state,
    nonce: sha256Hex(q.nonce),
    ...(google ? { prompt: 'select_account' } : {}),
  };
  // Not URLSearchParams: it writes a space as "+", which Apple refuses.
  const query = Object.entries(params).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
  return `${google ? 'https://accounts.google.com/o/oauth2/v2/auth' : 'https://appleid.apple.com/auth/authorize'}?${query}`;
}

/**
 * The proof in the address the provider's answer came back to, or null when it refused. Undefined when this app did not
 * ask: a link made by someone else must not sign this device in to their account.
 */
export function readAnswer(address: string, asked: Question | null): SocialProof | null | undefined {
  const answer = new URLSearchParams(address.slice(address.indexOf('#') + 1));
  if (!asked || answer.get('state') !== asked.state) return undefined;
  const idToken = answer.get('id_token');
  return idToken ? { provider: asked.provider, idToken, nonce: asked.nonce, code: answer.get('code') ?? undefined } : null;
}

/** Web: the answer this page was opened with. Read before the router starts, so the token leaves the address bar at once. */
let returned = isWeb ? readReturn() : null;

function readReturn(): { purpose: Purpose; proof: SocialProof | null } | null {
  if (!/[#&]state=/.test(location.hash)) return null;
  const asked = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Question | null;
  sessionStorage.removeItem(KEY);
  const proof = readAnswer(location.hash, asked);
  history.replaceState(history.state, '', location.pathname + location.search);
  return asked && proof !== undefined ? { purpose: asked.purpose, proof } : null;
}

export const hasReturned = (purpose: Purpose): boolean => returned?.purpose === purpose;

/** The answer to an earlier askProvider on web, once. Its proof is null when the user turned back. */
export function takeReturn(purpose: Purpose): { proof: SocialProof | null } | null {
  if (!hasReturned(purpose)) return null;
  const answer = returned;
  returned = null;
  return answer;
}

/** Opens the provider's own sign-in page. Null when the user closed it, and on web, where the answer comes with takeReturn. */
export async function askProvider(provider: SocialProvider, clientId: string, server: string, purpose: Purpose): Promise<SocialProof | null> {
  const question: Question = { provider, purpose, state: `${randomUUID()}.${isWeb ? 'web' : 'native'}`, nonce: randomUUID() };
  const url = signInUrl(clientId, server, question);
  if (isWeb) {
    sessionStorage.setItem(KEY, JSON.stringify(question));
    location.assign(url);
    return null;
  }
  const result = await openAuthSessionAsync(url, 'scrosync://login');
  if (result.type !== 'success') return null;
  const proof = readAnswer(result.url, question);
  if (!proof) throw new Error(NOT_COMPLETED);
  return proof;
}
