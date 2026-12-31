import { Button, HStack, Image, Link, Rectangle, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import { accessibilityLabel, aspectRatio, buttonStyle, clipShape, clipped, containerBackground, font, foregroundStyle, frame, lineLimit, padding, resizable, widgetURL } from '@expo/ui/swift-ui/modifiers';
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
  const fill = { minWidth: 0, maxWidth: Infinity, minHeight: 0, maxHeight: Infinity };
  const first = due[0];
  if (!first) {
    return (
      <VStack spacing={4} modifiers={[padding({ all: 14 }), frame(fill), containerBackground(color.surface, 'widget')]}>
        <Text modifiers={[font({ size: 13, weight: 'bold' }), foregroundStyle(color.accent)]}>Up next</Text>
        <Text modifiers={[font({ size: 13 }), foregroundStyle(color.muted)]}>Shows you watch appear here.</Text>
      </VStack>
    );
  }
  if (small) {
    return (
      <ZStack alignment="bottomLeading" modifiers={[frame(fill), containerBackground(color.raised, 'widget'), widgetURL(first.url)]}>
        {first.wide ? <Image uiImage={first.wide} modifiers={[resizable(), aspectRatio({ contentMode: 'fill' }), frame(fill), clipped()]} /> : null}
        <Rectangle modifiers={[foregroundStyle({ type: 'linearGradient', colors: ['#00000000', '#000000D9'], startPoint: { x: 0.5, y: 0.3 }, endPoint: { x: 0.5, y: 1 } })]} />
        <HStack alignment="bottom" spacing={6} modifiers={[padding({ all: 12 })]}>
          <VStack alignment="leading" spacing={1}>
            <Text modifiers={[font({ size: 14, weight: 'bold' }), foregroundStyle('#FFFFFF'), lineLimit(2)]}>{first.title}</Text>
            <Text modifiers={[font({ size: 12, weight: 'medium' }), foregroundStyle('#FFFFFFCC'), lineLimit(1)]}>{first.next[0]!.label}</Text>
          </VStack>
          <Spacer minLength={0} />
          <Button onPress={() => check(first)} modifiers={[buttonStyle('plain'), accessibilityLabel(`Mark ${first.title} ${first.next[0]!.label} watched`)]}>
            <Image systemName="checkmark.circle.fill" size={30} color={color.accent} />
          </Button>
        </HStack>
      </ZStack>
    );
  }
  return (
    <VStack alignment="leading" spacing={8} modifiers={[padding({ horizontal: 16, vertical: 12 }), frame({ ...fill, alignment: 'leading' }), containerBackground(color.surface, 'widget')]}>
      <Text modifiers={[font({ size: 12, weight: 'bold' }), foregroundStyle(color.accent)]}>Up next</Text>
      {due.slice(0, 2).map((show) => (
        <HStack key={show.key} spacing={10}>
          <Link destination={show.url}>
            <HStack spacing={10}>
              {show.poster ? (
                <Image uiImage={show.poster} modifiers={[resizable(), aspectRatio({ contentMode: 'fill' }), frame({ width: 32, height: 48 }), clipShape('roundedRectangle', 6)]} />
              ) : (
                <Rectangle modifiers={[foregroundStyle(color.raised), frame({ width: 32, height: 48 }), clipShape('roundedRectangle', 6)]} />
              )}
              <VStack alignment="leading" spacing={2}>
                <Text modifiers={[font({ size: 15, weight: 'bold' }), foregroundStyle(color.text), lineLimit(1)]}>{show.title}</Text>
                <Text modifiers={[font({ size: 13 }), foregroundStyle(color.muted), lineLimit(1)]}>{show.next[0]!.label}</Text>
              </VStack>
            </HStack>
          </Link>
          <Spacer minLength={0} />
          <Button onPress={() => check(show)} modifiers={[buttonStyle('plain'), accessibilityLabel(`Mark ${show.title} ${show.next[0]!.label} watched`)]}>
            <Image systemName="circle" size={28} color={color.muted} />
          </Button>
        </HStack>
      ))}
    </VStack>
  );
}

const start = (small: boolean): WidgetProps => ({ small, shows: [], checked: [] });

export const WIDGETS = [
  { name: 'UpNext', small: false, widget: createWidget('UpNext', UpNext, start(false)) },
  { name: 'OneShow', small: true, widget: createWidget('OneShow', UpNext, start(true)) },
];
