import { Children, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  ActivityIndicator, PanResponder, Platform, Pressable, ScrollView, Switch, TextInput, View,
  type StyleProp, type TextInputProps, type ViewStyle,
} from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { cn } from '@/lib/cn';
import { Icon, type IconName } from './Icon';
import { Txt } from './Text';
import { useTheme } from './theme';

type ButtonKind = 'primary' | 'secondary' | 'ghost' | 'outline' | 'danger' | 'glass';

const BUTTON_BG: Record<ButtonKind, string> = {
  primary: 'bg-accent',
  danger: 'bg-danger',
  secondary: 'bg-surface-2 border border-border-strong',
  ghost: 'bg-transparent',
  outline: 'bg-transparent border border-border',
  glass: 'bg-[#FFFFFF26] border border-[#FFFFFF33]',
};

const BUTTON_TONE = {
  primary: 'onAccent',
  danger: 'onDanger',
  secondary: 'text',
  ghost: 'link',
  outline: 'link',
  glass: 'white',
} as const;

/** No label = round icon button. `glass` is for buttons on artwork. */
export function Button({ label, onPress, kind = 'primary', size, icon, disabled, busy, className, style, accessibilityLabel, testID }: {
  label?: string; onPress: () => void; kind?: ButtonKind; size?: 'md' | 'sm'; icon?: IconName; disabled?: boolean; busy?: boolean;
  className?: string; style?: StyleProp<ViewStyle>; accessibilityLabel?: string; testID?: string;
}) {
  const t = useTheme();
  const fg = { primary: t.onAccent, danger: t.onDanger, secondary: t.text, ghost: t.link, outline: t.link, glass: '#FFFFFF' }[kind];
  const sizeClass = size === 'sm' ? (label ? 'h-9 min-w-9 px-3.5' : 'h-9 w-9') : (label ? 'h-[52px] min-w-[52px] px-5' : 'h-[52px] w-[52px]');
  const classes = cn(
    'flex-row items-center justify-center gap-1.5 rounded-pill active:opacity-80',
    sizeClass,
    BUTTON_BG[kind],
    disabled && 'opacity-45',
    className,
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      testID={testID}
      accessibilityState={{ disabled: disabled || busy, busy }}
      onPress={onPress}
      disabled={disabled || busy}
      style={style}
      className={classes}
    >
      {busy ? <ActivityIndicator color={fg} /> : icon ? <Icon name={icon} size={size === 'sm' ? 18 : 20} color={fg} fill={icon === 'play'} /> : null}
      {label ? <Txt tone={BUTTON_TONE[kind]} weight={700} center numberOfLines={size === 'sm' ? 1 : 2} className={cn('shrink', size === 'sm' ? 'text-[14px]' : 'text-[16px]')}>{label}</Txt> : null}
    </Pressable>
  );
}

// react-native-web leaves accessibilityState out, so on/off buttons also set aria-pressed.
export function Chip({ label, active, onPress, icon, menu, accessibilityLabel }: {
  label: string; active?: boolean; onPress: () => void; icon?: IconName; /** Opens a choice, shown by an arrow. */ menu?: boolean; accessibilityLabel?: string;
}) {
  const t = useTheme();
  const fg = active ? t.onAccent : t.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected: !!active }}
      aria-pressed={!!active}
      onPress={onPress}
      className={cn('h-9 flex-row items-center justify-center gap-1.5 rounded-pill border px-3.5 active:opacity-80', active ? 'border-accent bg-accent' : 'border-border-strong bg-surface-2')}
    >
      {icon ? <Icon name={icon} size={15} color={fg} /> : null}
      <Txt weight={active ? 700 : 500} tone={active ? 'onAccent' : 'text'} className="text-[14px]">{label}</Txt>
      {menu ? <Icon name="chevron-down" size={15} color={fg} /> : null}
    </Pressable>
  );
}

/** Horizontally scrolling row of chips, edge to edge. Keeps the chip at index `active` in view. */
export function Chips({ children, active }: { children: ReactNode; active: number }) {
  const still = useReducedMotion();
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const viewport = useRef(0);
  const spots = useRef<{ x: number; width: number }[]>([]);
  const center = (animated: boolean) => {
    const spot = spots.current[active];
    if (spot && viewport.current) scroller.current?.scrollTo({ x: Math.max(0, spot.x - (viewport.current - spot.width) / 2), animated });
  };
  useEffect(() => center(!still), [active]); // eslint-disable-line react/exhaustive-deps -- only a new choice scrolls
  return (
    <ScrollView
      ref={scroller}
      horizontal
      showsHorizontalScrollIndicator={false}
      className="-mx-5 grow-0"
      contentContainerClassName="gap-2 px-5"
      onLayout={(e) => {
        viewport.current = e.nativeEvent.layout.width;
        center(false);
      }}
    >
      {Children.map(children, (chip, i) => (
        <View
          onLayout={(e) => {
            spots.current[i] = e.nativeEvent.layout;
            if (i === active) center(false);
          }}
        >
          {chip}
        </View>
      ))}
    </ScrollView>
  );
}

const SCORES = Array.from({ length: 10 }, (_, i) => i + 1);

/** A rating from 1 to 10 in one row: tap or drag. Tapping the current rating clears it. */
export function Rating({ value, onChange }: { value: number | null | undefined; onChange: (n: number | null) => void }) {
  const strip = useRef<ComponentRef<typeof View>>(null);
  const box = useRef({ x: 0, width: 1 });
  const measure = () => strip.current?.measureInWindow((x, _y, width) => void (box.current = { x, width }));
  // The dragged number shows until the saved one arrives.
  const [draft, setDraft] = useState<number | null>(null);
  const [saved, setSaved] = useState(value);
  if (value !== saved) {
    setSaved(value);
    setDraft(null);
  }
  const drop = useRef((_n: number) => undefined as void);
  useEffect(() => {
    drop.current = (n) => n !== value && onChange(n);
  });
  const [drag] = useState(() => {
    const at = (x: number) => Math.min(10, Math.max(1, Math.ceil(((x - box.current.x) / box.current.width) * 10)));
    return PanResponder.create({
      // Sideways only, so that taps reach the numbers and the page still scrolls.
      onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderGrant: measure,
      onPanResponderMove: (_, g) => setDraft(at(g.moveX)),
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: (_, g) => drop.current(at(g.moveX)),
      onPanResponderTerminate: () => setDraft(null),
    });
  });
  const shown = draft ?? value ?? 0;
  return (
    <View className="gap-2">
      <Txt variant="headline" tone={shown ? 'text' : 'muted'}>{shown ? `${shown}/10` : 'Not rated'}</Txt>
      <View ref={strip} onLayout={measure} {...drag.panHandlers} className="touch-pan-y select-none flex-row rounded-pill bg-surface-2">
        {SCORES.map((n) => (
          <Pressable
            key={n}
            onPress={() => onChange(n === value ? null : n)}
            accessibilityRole="button"
            accessibilityLabel={`Rate ${n} out of 10`}
            accessibilityState={{ selected: n === value }}
            aria-pressed={n === value}
            className={cn('h-11 flex-1 items-center justify-center rounded-pill active:opacity-80', n === shown && 'bg-accent')}
          >
            <Txt weight={n === shown ? 800 : 500} tone={n === shown ? 'onAccent' : n < shown ? 'link' : 'text'} className="text-[14px]">{n}</Txt>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function Segmented({ items, value, onChange }: { items: string[]; value: number; onChange: (i: number) => void }) {
  return (
    <View className="h-[42px] flex-row rounded-pill border border-border-strong bg-surface p-[3px]" accessibilityRole="tablist">
      {items.map((it, i) => {
        const on = i === value;
        return (
          <Pressable
            key={it}
            testID={`segment-${it}`}
            onPress={() => onChange(i)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            className={cn('flex-1 items-center justify-center rounded-pill px-1 active:opacity-80', on && 'bg-track')}
          >
            <Txt weight={on ? 700 : 500} tone={on ? 'text' : 'muted'} numberOfLines={1} className="text-[14px]">{it}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (on: boolean) => void }) {
  const t = useTheme();
  // The web version has its own colours for "on".
  const web = Platform.OS === 'web' ? { activeThumbColor: '#FFFFFF' } : {};
  // React Native puts a switch at the top of its row on iOS.
  return <Switch style={{ alignSelf: 'center' }} accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ false: t.border, true: t.accent }} ios_backgroundColor={t.border} thumbColor="#FFFFFF" {...web} />;
}

/** Labelled input. `hideLabel` keeps the label for screen readers only (search boxes); `right` is a trailing slot (clear button). */
export function Field({ label, icon, hideLabel, right, className, multiline, ...props }: TextInputProps & {
  label: string; icon?: IconName; hideLabel?: boolean; right?: ReactNode;
}) {
  const t = useTheme();
  return (
    <View className="gap-1.5">
      {hideLabel ? null : <Txt variant="sub" tone="muted" weight={600} className="ml-1">{label}</Txt>}
      <View
        className={
          multiline
            ? 'min-h-20 flex-row items-start gap-2.5 rounded-2xl border border-border bg-surface-2 px-3.5 py-3'
            : 'h-12 flex-row items-center gap-2.5 rounded-2xl border border-border bg-surface-2 px-3.5'
        }
      >
        {icon ? <Icon name={icon} size={20} color={t.muted} /> : null}
        <TextInput
          placeholderTextColor={t.muted}
          accessibilityLabel={label}
          multiline={multiline}
          {...props}
          className={cn('flex-1 self-stretch font-manrope-medium text-[16px] text-text', className)}
        />
        {right}
      </View>
    </View>
  );
}
