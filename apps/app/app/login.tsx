import { useEffect, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { Link, Redirect } from 'expo-router';
import type { SocialProof, SocialProvider } from '@scrosync/core';
import { LegalLinks } from '@/components/LegalLinks';
import { SocialButton } from '@/components/SocialButton';
import { Button, Field, Icon, Illustration, Screen, Segmented, Txt, useTheme } from '@/components/ui';
import { TRIAL_TERMS } from '@/lib/billing';
import { errorCode, errorText } from '@/lib/errors';
import { HOSTED_SERVER } from '@/lib/links';
import { NOT_COMPLETED, PROVIDER_NAME, askProvider, hasReturned, takeReturn } from '@/lib/social';
import type { Credentials } from '@/storage/account';
import { useServices } from '@/storage/ServicesProvider';

export default function Login() {
  const s = useServices();
  const t = useTheme();
  const [initialServer] = useState(s.serverUrl); // s.serverUrl is the typed one after a failed sign-in
  const [server, setServer] = useState(initialServer);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState(0);
  const [advanced, setAdvanced] = useState(false);
  const [clientIds, setClientIds] = useState<Partial<Record<SocialProvider, string>>>({});
  const [linking, setLinking] = useState<SocialProof | null>(null); // waits for the password of the account it belongs to

  const run = async (fn: () => Promise<void>) => {
    if (busy) return; // the keyboard's Enter does not know the disabled button
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  const signIn = (c: Credentials) => run(() => s.signIn(server.trim(), c));
  const submit = (register: boolean) => signIn({ email: email.trim(), password, register });
  const signInWith = async (social: SocialProof) => {
    try {
      await s.signIn(initialServer, { social });
    } catch (e) {
      if (errorCode(e) !== 'LINK_NEEDS_PASSWORD') throw e;
      setPassword('');
      setLinking(social);
    }
  };

  useEffect(() => {
    void s.api.socialClientIds().then(setClientIds, () => undefined); // offline: email and password are still there
    const back = takeReturn('signIn');
    if (back) void run(() => (back.proof ? signInWith(back.proof) : Promise.reject(new Error(NOT_COMPLETED))));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (s.signedIn) return <Redirect href={hasReturned('delete') ? '/settings' : s.created ? '/setup' : '/'} />;

  if (linking) {
    const name = PROVIDER_NAME[linking.provider];
    const connect = () => void signIn({ social: linking, password });
    return (
      <Screen hero={<Illustration name="welcome" />}>
        <Txt variant="largeTitle">Connect {name}</Txt>
        <Txt tone="muted">You already have a ScroSync account with this email. Enter its password once. After that, {name} is enough.</Txt>
        <Field testID="link-password" label="ScroSync password" icon="lock-keyhole" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" textContentType="password" onSubmitEditing={connect} />
        <Link href="/reset-password" accessibilityRole="link">
          <Txt tone="link" weight={600}>Forgot password?</Txt>
        </Link>
        {error ? <Txt tone="danger">{error}</Txt> : null}
        <Button testID="link-submit" label="Connect and sign in" onPress={connect} disabled={busy || !password} busy={busy} />
        <Button kind="ghost" label="Back" disabled={busy} onPress={() => { setLinking(null); setPassword(''); setError(null); }} />
      </Screen>
    );
  }

  const isDefaultServer = server.trim() === initialServer;
  // The provider answers to this app's own server, so a typed one has email and password only.
  // On iOS, App Store rule 4.8 does not allow Google without a private option such as Apple.
  const offered = isDefaultServer && (Platform.OS !== 'ios' || clientIds.APPLE);
  const providers = offered ? (['GOOGLE', 'APPLE'] as const).filter((p) => clientIds[p]) : [];

  return (
    <Screen hero={<Illustration name="welcome" />}>
      <Txt variant="largeTitle">ScroSync</Txt>
      <Txt tone="muted">Everything you watch, in one place.</Txt>
      {providers.map((p) => (
        <SocialButton
          key={p}
          provider={p}
          disabled={busy}
          onPress={() =>
            void run(async () => {
              const proof = await askProvider(p, clientIds[p]!, initialServer, 'signIn');
              if (proof) await signInWith(proof);
            })
          }
        />
      ))}
      {providers.length > 0 ? <Txt variant="sub" tone="muted" center>or with your email</Txt> : null}
      <Segmented items={['Create account', 'Sign in']} value={mode} onChange={setMode} />
      <Field testID="login-email" label="Email" icon="mail" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="username" />
      <Field
        testID="login-password"
        label={mode === 0 ? 'Password (12+ characters)' : 'Password'}
        icon="lock-keyhole"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="password"
        textContentType="password"
        onSubmitEditing={() => void submit(mode === 0)}
      />
      <Pressable
        testID="login-advanced"
        onPress={() => setAdvanced(!advanced)}
        accessibilityRole="button"
        accessibilityLabel="Advanced"
        accessibilityState={{ expanded: advanced }}
        className="flex-row items-center gap-2 py-1 active:opacity-70"
      >
        <Icon name="server" color={t.link} size={18} />
        <Txt tone="link" weight={600}>Advanced</Txt>
        <Icon name={advanced ? 'chevron-down' : 'chevron-right'} color={t.link} size={18} />
        <View className="flex-1" />
        <Txt variant="sub" tone="muted">{isDefaultServer ? 'Server: default' : server}</Txt>
      </Pressable>
      {advanced ? <Field testID="login-server-url" label="Server URL" icon="server" value={server} onChangeText={setServer} autoCapitalize="none" autoCorrect={false} keyboardType="url" selectTextOnFocus /> : null}
      {mode === 1 ? (
        <Link href="/reset-password" testID="login-forgot" accessibilityRole="link">
          <Txt tone="link" weight={600}>Forgot password?</Txt>
        </Link>
      ) : null}
      {error ? <Txt tone="danger">{error}</Txt> : null}
      <Button
        testID="login-submit"
        label={mode === 0 ? 'Create account' : 'Sign in'}
        onPress={() => void submit(mode === 0)}
        disabled={busy || !email || (mode === 0 ? password.length < 12 : !password)}
        busy={busy}
      />
      {/* In both modes, because Google and Apple create an account from either. */}
      {server.trim() === HOSTED_SERVER ? (
        <>
          <Txt variant="sub" tone="muted">{TRIAL_TERMS}</Txt>
          <Txt variant="sub" tone="muted">By creating an account you agree to the terms of use. The privacy policy says what we store.</Txt>
          <LegalLinks />
        </>
      ) : null}
      <Txt variant="sub" tone="muted">
        This application uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB. TV data from TVmaze and Wikipedia summaries are licensed under CC BY-SA 4.0; Wikidata data is CC0.
      </Txt>
    </Screen>
  );
}
