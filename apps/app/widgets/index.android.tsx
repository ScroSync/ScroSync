import { Box, Column, Image, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import { background, clickable, cornerRadius, fillMaxSize, fillMaxWidth, height, openURL, padding, size } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import type { WidgetProps, WidgetShow } from '@/lib/widgets';

/** Runs outside the app, from its own source text: it can use what expo-widgets provides, and nothing else of this file. */
function UpNext({ small, shows, checked }: WidgetProps, { colorScheme }: WidgetEnvironment) {
  'widget';
  const dark = small || colorScheme !== 'light';
  const color = dark
    ? { surface: '#17171B', raised: '#232329', text: '#F4F4F5', muted: '#9A9AA3', accent: '#F5B841' }
    : { surface: '#FFFFFF', raised: '#ECEAE5', text: '#141416', muted: '#6A6A72', accent: '#A86A00' };
  const due = shows.filter((x) => x.next.length > 0);
  const check = (show: WidgetShow) => ({
    shows: shows.map((x) => (x.key === show.key ? Object.assign({}, x, { next: x.next.slice(1) }) : x)),
    checked: checked.concat({ key: show.next[0]!.key, at: new Date().toISOString() }),
  });
  // Widgets have no weights: the button lies over the end of a row that keeps this much free.
  const CHECK = 40;
  const button = (show: WidgetShow, back: string, front: string) => (
    <Box contentAlignment="center" modifiers={[size(CHECK, CHECK), cornerRadius(CHECK / 2), background(back), clickable(() => check(show))]}>
      <Text color={front} style={{ fontSize: 18, fontWeight: 'bold' }}>✓</Text>
    </Box>
  );
  const first = due[0];
  if (!first) {
    return (
      <Box contentAlignment="center" modifiers={[fillMaxSize(), cornerRadius(24), background(color.surface), openURL('scrosync:///')]}>
        <Column horizontalAlignment="center" modifiers={[padding(14, 14, 14, 14)]}>
          <Text color={color.accent} style={{ fontSize: 13, fontWeight: 'bold' }}>Up next</Text>
          <Text color={color.muted} style={{ fontSize: 13, textAlign: 'center' }}>Shows you watch appear here.</Text>
        </Column>
      </Box>
    );
  }
  if (small) {
    return (
      <Box contentAlignment="bottomStart" modifiers={[fillMaxSize(), cornerRadius(24), background(color.raised), openURL(first.url)]}>
        {first.wide ? <Image source={{ uri: first.wide }} contentScale="crop" modifiers={[fillMaxSize()]} /> : null}
        <Box contentAlignment="centerEnd" modifiers={[fillMaxWidth(), background('#000000A6'), padding(12, 8, 10, 8)]}>
          <Column modifiers={[fillMaxWidth(), padding(0, 0, CHECK + 6, 0)]}>
            <Text color="#FFFFFF" maxLines={2} style={{ fontSize: 14, fontWeight: 'bold' }}>{first.title}</Text>
            <Text color="#D4D4D8" maxLines={1} style={{ fontSize: 12 }}>{first.next[0]!.label}</Text>
          </Column>
          {button(first, color.accent, '#1A1200')}
        </Box>
      </Box>
    );
  }
  return (
    <Column verticalAlignment="center" modifiers={[fillMaxSize(), cornerRadius(24), background(color.surface), padding(16, 10, 14, 10)]}>
      <Text color={color.accent} style={{ fontSize: 12, fontWeight: 'bold' }}>Up next</Text>
      {due.slice(0, 2).map((show) => (
        <Column key={show.key} modifiers={[fillMaxWidth()]}>
          <Spacer modifiers={[height(8)]} />
          <Box contentAlignment="centerEnd" modifiers={[fillMaxWidth()]}>
            <Row verticalAlignment="center" modifiers={[fillMaxWidth(), padding(0, 0, CHECK + 6, 0), openURL(show.url)]}>
              {show.poster ? (
                <Image source={{ uri: show.poster }} contentScale="crop" modifiers={[size(30, 45), cornerRadius(6)]} />
              ) : (
                <Box modifiers={[size(30, 45), cornerRadius(6), background(color.raised)]} />
              )}
              <Column modifiers={[padding(10, 0, 0, 0)]}>
                <Text color={color.text} maxLines={1} style={{ fontSize: 15, fontWeight: 'bold' }}>{show.title}</Text>
                <Text color={color.muted} maxLines={1} style={{ fontSize: 13 }}>{show.next[0]!.label}</Text>
              </Column>
            </Row>
            {button(show, color.raised, color.muted)}
          </Box>
        </Column>
      ))}
    </Column>
  );
}

const start = (small: boolean): WidgetProps => ({ small, shows: [], checked: [] });

export const WIDGETS = [
  { name: 'UpNext', small: false, widget: createWidget('UpNext', UpNext, start(false)) },
  { name: 'OneShow', small: true, widget: createWidget('OneShow', UpNext, start(true)) },
];
