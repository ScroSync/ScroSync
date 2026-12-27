import { useRef } from 'react';
import { Platform, View } from 'react-native';
import Svg, { Path, Rect, Text } from 'react-native-svg';
import { fromBase64, type Stats } from '@scrosync/core';
import { Button, useToast } from '@/components/ui';
import { DARK } from '@/components/ui/theme';
import { errorText } from '@/lib/errors';
import { saveFile } from '@/storage/files';

const W = 360;
const H = 450;
const PAD = 28;
// The fallback fonts and the weight are for the web, where an SVG saved as an image cannot use the page's fonts.
const MEDIUM = { fontFamily: 'Manrope_500Medium, system-ui, sans-serif' };
const BOLD = { fontFamily: 'Manrope_800ExtraBold, system-ui, sans-serif', fontWeight: Platform.OS === 'web' ? 800 : undefined };

/**
 * One year as a picture: hours, days watched and totals. It always uses the dark brand colours, because it leaves the
 * app, and it never names a title or the account.
 */
export function RecapCard({ year, stats }: { year: number; stats: Stats }) {
  const svg = useRef<Svg>(null);
  const toast = useToast();
  const hours = Math.round(stats.minutes / 60).toLocaleString('en');
  const days = Object.keys(stats.heatmap).length;
  const count = (n: number, one: string) => `${n.toLocaleString('en')} ${one}${n === 1 ? '' : 's'}`;

  // A row per month and a dot per day. A round line cap on a line without length draws a dot.
  const dots = { on: '', off: '' };
  for (let m = 0; m < 12; m++) {
    for (let d = 1; d <= new Date(Date.UTC(year, m + 1, 0)).getUTCDate(); d++) {
      const day = `${year}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      dots[stats.heatmap[day] ? 'on' : 'off'] += `M${(50 + (d - 1) * 9.33).toFixed(2)} ${174 + m * 12}h0.01`;
    }
  }
  const totals: [string, string][] = [
    [stats.episodes.toLocaleString('en'), stats.episodes === 1 ? 'episode' : 'episodes'],
    [stats.movies.toLocaleString('en'), stats.movies === 1 ? 'movie' : 'movies'],
    [String(stats.longestDailyStreak), stats.longestDailyStreak === 1 ? 'day best streak' : 'days best streak'],
  ];

  const share = () =>
    svg.current?.toDataURL(
      (png) => void saveFile(`scrosync-${year}.png`, fromBase64(png), 'image/png').catch((e) => toast({ message: `Image not saved. ${errorText(e)}` })),
      // Native draws at the size and density of the screen.
      Platform.OS === 'web' ? { width: W * 3, height: H * 3 } : undefined,
    );

  return (
    <View className="gap-3">
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${year} in review: ${hours} hours watched on ${count(days, 'day')}. ${count(stats.episodes, 'episode')}, ${count(stats.movies, 'movie')}, best streak ${count(stats.longestDailyStreak, 'day')}.`}
        style={{ aspectRatio: W / H }}
        className="w-full max-w-[420px] self-center overflow-hidden rounded-card web:[font-synthesis:none]"
      >
        <Svg ref={svg} width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
          {/* Larger than the card, so that rounding to pixels leaves no light edge in the image. */}
          <Rect x={-2} y={-2} width={W + 4} height={H + 4} fill={DARK.surface} />
          <Text x={PAD} y={46} fill={DARK.accent} {...BOLD} fontSize={13} letterSpacing={1.2}>{`${year} IN REVIEW`}</Text>
          <Text x={PAD - 3} y={110} fill={DARK.text} {...BOLD} fontSize={60}>{`${hours} h`}</Text>
          <Text x={PAD} y={138} fill={DARK.muted} {...MEDIUM} fontSize={16}>{`watched on ${count(days, 'day')}`}</Text>
          {'JFMAMJJASOND'.split('').map((letter, m) => (
            <Text key={m} x={PAD} y={177.5 + m * 12} fill={DARK.muted} {...MEDIUM} fontSize={10}>{letter}</Text>
          ))}
          <Path d={dots.off} stroke={DARK.border} strokeWidth={7} strokeLinecap="round" />
          <Path d={dots.on} stroke={DARK.accent} strokeWidth={7} strokeLinecap="round" />
          {totals.map(([value], i) => (
            <Text key={i} x={PAD + i * 102} y={362} fill={DARK.text} {...BOLD} fontSize={26}>{value}</Text>
          ))}
          {totals.map(([, label], i) => (
            <Text key={i} x={PAD + i * 102} y={381} fill={DARK.muted} {...MEDIUM} fontSize={12}>{label}</Text>
          ))}
          <Text x={PAD} y={424} fill={DARK.accent} {...BOLD} fontSize={14}>ScroSync</Text>
        </Svg>
      </View>
      <Button
        kind="secondary"
        icon={Platform.OS === 'web' ? 'download' : 'share'}
        label={Platform.OS === 'web' ? 'Save image' : 'Share image'}
        className="self-stretch"
        onPress={share}
      />
    </View>
  );
}
