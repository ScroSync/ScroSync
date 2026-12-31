import type { ReactNode } from 'react';
import { Image } from './Image';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from './Icon';
import { Fade, posterUri } from './Surfaces';
import { useTheme } from './theme';
import { goBack } from './Screen';

export function Poster({ path, size = 64, radius }: { path?: string | null; size?: number; radius?: number }) {
  const t = useTheme();
  const uri = posterUri(path, size > 160 ? 'w500' : 'w185');
  const style = {
    width: size,
    height: size * 1.5,
    borderRadius: radius ?? (size < 64 ? 10 : 14),
    backgroundColor: t.surface2,
    overflow: 'hidden' as const,
  };
  if (uri) return <Image source={{ uri }} style={style} className="border border-border-strong" contentFit="cover" cachePolicy="memory-disk" accessibilityIgnoresInvertColors />;
  return (
    <View style={style} className="items-center justify-center border border-border-strong">
      <Icon name="film" size={Math.min(28, size / 2.5)} color={t.muted} />
    </View>
  );
}

/** 16:9 episode still, with the same fallback as Poster. `blur` hides what happens in it. */
export function Still({ path, width = 112, blur }: { path?: string | null; width?: number; blur?: boolean }) {
  const t = useTheme();
  const uri = posterUri(path, 'w300');
  const style = {
    width,
    height: (width * 9) / 16,
    borderRadius: 10,
    backgroundColor: t.surface2,
    overflow: 'hidden' as const,
  };
  if (uri) return <Image source={{ uri }} style={style} blurRadius={blur ? 14 : 0} className="border border-border-strong" contentFit="cover" cachePolicy="memory-disk" accessibilityIgnoresInvertColors />;
  return (
    <View style={style} className="items-center justify-center border border-border-strong">
      <Icon name="tv" size={20} color={t.muted} />
    </View>
  );
}

/** What a wide picture is made of: the artwork without lettering, or the poster of a title that has none. */
export interface Wide {
  backdropPath?: string | null;
  posterPath?: string | null;
}

function WideImage({ art, size, blurPoster }: { art?: Wide; size: 'w780' | 'w1280'; blurPoster?: boolean }) {
  const uri = posterUri(art?.backdropPath ?? art?.posterPath, size);
  // One pixel short, or a rounded edge would show it as a line under the fade.
  if (!uri) return <View className="absolute inset-0 bottom-px bg-[#232329]" />;
  return (
    <Image
      source={{ uri }}
      blurRadius={blurPoster && !art?.backdropPath ? 24 : 0}
      className="absolute inset-0 bottom-px"
      contentFit="cover"
      contentPosition={{ top: '25%', left: '50%' }}
      cachePolicy="memory-disk"
      accessibilityIgnoresInvertColors
    />
  );
}

/**
 * Wide picture with a dark foot, the same in both themes. Children sit on the foot: wrap text in a View without pointer
 * events, so that a tap on it reaches the picture.
 */
export function Artwork({ art, height = 236, onPress, accessibilityLabel, children }: {
  art?: Wide; height?: number; onPress: () => void; accessibilityLabel: string; children?: ReactNode;
}) {
  return (
    <View style={{ height }} className="overflow-hidden rounded-card border border-border-strong bg-[#0A0D14]">
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel} className="absolute inset-0 active:opacity-90">
        <WideImage art={art} size="w780" />
        <Fade color="#0A0D14" stops={[[0.2, 0], [0.7, 0.8], [1, 0.95]]} />
      </Pressable>
      <View pointerEvents="box-none" className="absolute bottom-4 left-4 right-4">{children}</View>
    </View>
  );
}

function HeroButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} className="h-[42px] w-[42px] items-center justify-center rounded-full border border-[#FFFFFF1F] bg-[#00000073] active:opacity-80">
      <Icon name={icon} size={21} color="#FFFFFF" />
    </Pressable>
  );
}

/** Top of a title page: the wide picture fades into the page and the poster stands in front of it. Children go next to the poster. Use as <Screen hero>. */
export function PosterHero({ art, onShare, children }: { art?: Wide; onShare: () => void; children?: ReactNode }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  return (
    <View style={{ height: insets.top + (width < 700 ? 372 : 440) }}>
      <WideImage art={art} size="w1280" blurPoster />
      <View className="absolute left-0 right-0 top-0 h-[140px] rotate-180">
        <Fade color="#06101F" stops={[[0, 0], [1, 0.6]]} />
      </View>
      {/* Dark text needs a lighter page behind it than white text needs a dark one. */}
      <Fade color={t.bg} stops={t.mode === 'dark' ? [[0.35, 0], [0.7, 0.77], [0.98, 1]] : [[0.3, 0], [0.5, 0.85], [0.68, 0.98], [1, 1]]} />
      <View className="absolute left-4 right-4 flex-row justify-between" style={{ top: insets.top + 8 }}>
        <HeroButton icon="chevron-left" label="Back" onPress={goBack} />
        <HeroButton icon="share" label="Share" onPress={onShare} />
      </View>
      <View className="absolute bottom-0 w-full max-w-[900px] flex-row items-end gap-[18px] self-center px-5">
        <Poster path={art?.posterPath} size={132} />
        <View className="min-w-0 flex-1 items-start gap-1 pb-1">{children}</View>
      </View>
    </View>
  );
}
