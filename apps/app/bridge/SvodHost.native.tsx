import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AppState, Modal, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import WebView, { type WebViewMessageEvent, type WebViewNavigation } from 'react-native-webview';
import bundle from '@scrosync/adapters/bundle';
import { PROVIDERS, SvodItemSchema } from '@scrosync/adapters';
import * as z from 'zod';
import { LegalLinks } from '@/components/LegalLinks';
import { Button, Icon, Row, Txt, useTheme, type IconName } from '@/components/ui';
import { TransportError, WATCHDOG_MS, pageScript, type BridgeMessage } from './protocol';
import { host, type Job } from './transport.native';

const LOGIN_PATH = /\/(login|signin|sign-in|auth)\b/i;

/** Mounted once at the root. Renders at most one hidden runner and the interactive login modal. */
export function SvodHost() {
  const { job, login } = useSyncExternalStore(host.subscribe, host.snapshot);
  return (
    <>
      {job ? <HiddenRunner key={job.id} job={job} /> : null}
      {login ? <LoginModal provider={login.provider} onDone={login.done} /> : null}
    </>
  );
}

function HiddenRunner({ job }: { job: Job }) {
  const config = PROVIDERS[job.req.provider]!;
  const ref = useRef<WebView<object>>(null);
  const started = useRef(false);
  const fail = (message: string, kind: TransportError['kind']) => host.settle(job.id, { error: new TransportError(message, kind) });
  const onHost = (url: string) => {
    try {
      return config.hosts.includes(new URL(url).hostname);
    } catch {
      return false;
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => fail('45 s watchdog', 'timeout'), WATCHDOG_MS);
    const sub = AppState.addEventListener('change', (s) => s !== 'active' && fail('app left the foreground', 'backgrounded'));
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job.id]);

  const onLoadEnd = (url: string) => {
    if (started.current) return;
    if (!onHost(url) || LOGIN_PATH.test(new URL(url).pathname)) return fail('redirected to sign-in', 'signed_out');
    started.current = true;
    ref.current?.injectJavaScript(pageScript(bundle, job.id, job.req, 'window.ReactNativeWebView.postMessage(JSON.stringify(m));'));
  };

  const onMessage = (e: WebViewMessageEvent) => {
    if (!onHost(e.nativeEvent.url)) return;
    let m: BridgeMessage;
    try {
      m = JSON.parse(e.nativeEvent.data);
    } catch {
      return;
    }
    if (m.invocationId !== job.id) return;
    if (m.type === 'chunk') {
      const items = z.array(SvodItemSchema).safeParse(m.items);
      if (items.success) job.onChunk(items.data);
      else fail('malformed chunk from page', 'page');
    } else if (m.type === 'done') host.settle(job.id, { result: m.result });
    else fail(m.message, m.security ? 'security' : 'page');
  };

  return (
    // Invariant 2: 1x1 px, opacity 0.01, no touches.
    <View className="absolute left-0 top-0 h-px w-px opacity-[0.01]" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <WebView<object>
        ref={ref}
        source={{ uri: config.startUrl }}
        // Genuine platform defaults: no userAgent override, no header changes (invariant 6).
        onLoadEnd={(e: { nativeEvent: { url: string } }) => onLoadEnd(e.nativeEvent.url)}
        onMessage={onMessage}
        onShouldStartLoadWithRequest={(r: WebViewNavigation) => onHost(r.url) || r.url === 'about:blank'}
        mediaPlaybackRequiresUserAction
        allowsInlineMediaPlayback={false}
        setSupportMultipleWindows={false}
        javaScriptCanOpenWindowsAutomatically={false}
      />
    </View>
  );
}

const notice = (name: string): [IconName, string, string][] => [
  ['history', 'What ScroSync reads', `The movies, episodes and videos you watched or started on ${name}, when, and how far you got. It uses the profile you pick.`],
  ['refresh-cw', 'How it reads', `It opens ${name} in a page you do not see, every 6 to 12 hours while the app is open. It never changes anything there.`],
  ['server', 'Where it goes', 'To your ScroSync server, so your other devices have it too. In Hybrid mode the server can read it. In Strict E2EE it is encrypted first. Trackers and media servers get it only if you connect them.'],
  ['search', 'Who else sees titles', 'This device asks Wikidata, Wikipedia and TVmaze about the titles, and TMDB if you added a token.'],
  ['lock-keyhole', 'What stays here', `Your sign-in. Your password goes only to ${name}, never to ScroSync.`],
  ['plug', 'How to stop', 'Tap Disconnect in You, Streaming services. Plays already in your library stay until you delete them.'],
];

/** Both stores want people to read this and agree before the app collects anything, so closing it means no. */
function ConnectNotice({ name, onAgree, onRefuse }: { name: string; onAgree: () => void; onRefuse: () => void }) {
  const t = useTheme();
  return (
    <>
      <ScrollView className="flex-1" contentContainerClassName="gap-5 px-5 pb-6 pt-6">
        <Txt variant="title" accessibilityRole="header">Connect {name}</Txt>
        {notice(name).map(([icon, title, body]) => (
          <Row key={title} className="flex-nowrap items-start gap-3">
            <Icon name={icon} size={22} color={t.link} />
            <View className="flex-1 gap-0.5">
              <Txt weight={700}>{title}</Txt>
              <Txt variant="sub" tone="muted">{body}</Txt>
            </View>
          </Row>
        ))}
        <Txt variant="sub" tone="muted">Connect only an account that is yours. ScroSync is not affiliated with {name}.</Txt>
        <LegalLinks />
      </ScrollView>
      <View className="gap-1 border-t border-border px-5 pt-3">
        <Button testID="connect-agree" label="Agree and continue" onPress={onAgree} className="self-stretch" />
        <Button label="Not now" kind="ghost" onPress={onRefuse} className="self-stretch" />
      </View>
    </>
  );
}

function LoginModal({ provider, onDone }: { provider: string; onDone: (agreed: boolean) => void }) {
  const config = PROVIDERS[provider]!;
  const insets = useSafeAreaInsets();
  const [agreed, setAgreed] = useState(false);
  return (
    <Modal visible animationType="slide" onRequestClose={() => onDone(agreed)}>
      <View className="flex-1 bg-bg" style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
        {agreed ? (
          <>
            <Row className="flex-nowrap justify-between border-b border-border px-4 py-2.5">
              <Txt variant="sub" className="flex-1">Sign in to {config.name}, pick your profile, then tap Done. ScroSync never sees your password.</Txt>
              <Button label="Done" size="sm" onPress={() => onDone(true)} />
            </Row>
            <WebView<object> source={{ uri: config.loginUrl }} style={{ flex: 1 }} setSupportMultipleWindows={false} />
          </>
        ) : (
          <ConnectNotice name={config.name} onAgree={() => setAgreed(true)} onRefuse={() => onDone(false)} />
        )}
      </View>
    </Modal>
  );
}
