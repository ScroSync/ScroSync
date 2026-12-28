import { expect, it } from 'vitest';
import { sha256Hex } from '@scrosync/core';
import { NOT_COMPLETED, askProvider, readAnswer } from '../lib/social';
import { device } from './device';

const SERVER = 'https://api.example.test';

it('asks Google, and takes only the answer to its own question', async () => {
  let asked = new URLSearchParams();
  device.authPage = (url) => {
    expect(url).toMatch(/^https:\/\/accounts\.google\.com\//);
    asked = new URL(url).searchParams;
    return `scrosync://login#id_token=a.b.c&state=${asked.get('state')}`;
  };
  const proof = await askProvider('GOOGLE', 'client', SERVER, 'signIn');
  expect(proof).toMatchObject({ provider: 'GOOGLE', idToken: 'a.b.c' });
  expect(asked.get('nonce')).toBe(sha256Hex(proof!.nonce)); // the page never sees the secret itself
  expect(asked.get('redirect_uri')).toBe(`${SERVER}/api/v1/auth/callback`);
  expect(asked.get('state')).toMatch(/\.native$/);

  device.authPage = () => 'scrosync://login#id_token=a.b.c&state=someone-else.native';
  await expect(askProvider('GOOGLE', 'client', SERVER, 'signIn')).rejects.toThrow(NOT_COMPLETED);
  device.authPage = () => null;
  expect(await askProvider('GOOGLE', 'client', SERVER, 'signIn')).toBeNull();
});

it('asks Apple the way it accepts, and passes its one-time code on', async () => {
  let url = '';
  device.authPage = (u) => ((url = u), null);
  await askProvider('APPLE', 'client', SERVER, 'signIn');
  expect(url).toContain('response_type=code%20id_token&');
  expect(url).not.toContain('+');

  device.authPage = (u) => `scrosync://login#id_token=a.b.c&code=c%2F1&state=${new URL(u).searchParams.get('state')}`;
  expect(await askProvider('APPLE', 'client', SERVER, 'delete')).toMatchObject({ idToken: 'a.b.c', code: 'c/1' }); // the server revokes with it
});

it('ignores an answer nobody asked for', () => {
  const asked = { provider: 'GOOGLE', purpose: 'signIn', state: 's1.web', nonce: 'n' } as const;
  expect(readAnswer('#id_token=evil&state=s1.web', null)).toBeUndefined();
  expect(readAnswer('#id_token=evil&state=other', asked)).toBeUndefined();
  expect(readAnswer('#error=access_denied&state=s1.web', asked)).toBeNull();
  expect(readAnswer('#id_token=a.b.c&state=s1.web', asked)).toEqual({ provider: 'GOOGLE', idToken: 'a.b.c', nonce: 'n' });
});
