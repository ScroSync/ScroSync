import {
  ArrowUpDown, ArrowUpRight, Ban, Bell, RotateCcw, Bookmark, BookmarkPlus, CalendarDays, ChartColumn, Check, ChevronDown, ChevronLeft,
  ChevronRight, ChevronUp, Circle, CircleCheck, CirclePause, CircleUser, Clapperboard, Clock, CloudOff, Download, Ellipsis, ExternalLink,
  CreditCard, EyeOff, FileDown, FileUp, Film, History, House, Inbox, Info, KeyRound, LayoutGrid, Library, Link, List, ListVideo,
  LockKeyhole, Mail, MonitorPlay, Pencil, Pin, Play, Plug, PlugZap, Plus, Popcorn, RefreshCw, Rows3, Search, Server,
  Settings, Share, ShieldCheck, SlidersHorizontal, Smartphone, Sparkles, Star, Stethoscope, Trash2, TriangleAlert, Tv,
  Upload, User, Users, WifiOff, X,
  type LucideIcon,
} from 'lucide-react-native';
import { View } from 'react-native';
import Animated, { LayoutAnimationConfig, ZoomIn } from 'react-native-reanimated';
import { useTheme } from './theme';

// Explicit map so only these icons are bundled. Names match design/figcraft/assets/icons (Lucide kebab-case).
const ICONS = {
  'arrow-up-down': ArrowUpDown, 'arrow-up-right': ArrowUpRight, ban: Ban, bell: Bell, bookmark: Bookmark, 'bookmark-plus': BookmarkPlus, 'calendar-days': CalendarDays,
  'chart-column': ChartColumn, check: Check, 'chevron-down': ChevronDown, 'chevron-left': ChevronLeft,
  'chevron-right': ChevronRight, 'chevron-up': ChevronUp, circle: Circle, 'rotate-ccw': RotateCcw, 'circle-check': CircleCheck, 'circle-pause': CirclePause,
  'circle-user': CircleUser, clapperboard: Clapperboard, clock: Clock, 'cloud-off': CloudOff, 'credit-card': CreditCard, download: Download,
  ellipsis: Ellipsis, 'external-link': ExternalLink, 'eye-off': EyeOff, 'file-down': FileDown, 'file-up': FileUp,
  film: Film, history: History, house: House, inbox: Inbox, info: Info, 'key-round': KeyRound, 'layout-grid': LayoutGrid,
  library: Library, link: Link, list: List, 'list-video': ListVideo, 'lock-keyhole': LockKeyhole, mail: Mail,
  'monitor-play': MonitorPlay, pencil: Pencil, pin: Pin, play: Play, plug: Plug, 'plug-zap': PlugZap, plus: Plus, popcorn: Popcorn,
  'refresh-cw': RefreshCw, 'rows-3': Rows3, search: Search, server: Server, settings: Settings, share: Share,
  'shield-check': ShieldCheck, 'sliders-horizontal': SlidersHorizontal, smartphone: Smartphone, sparkles: Sparkles,
  star: Star, stethoscope: Stethoscope, 'trash-2': Trash2, 'triangle-alert': TriangleAlert, tv: Tv, upload: Upload,
  user: User, users: Users, 'wifi-off': WifiOff, x: X,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 22, color, strokeWidth = 2, fill }: {
  name: IconName; size?: number; color?: string; strokeWidth?: number; fill?: boolean;
}) {
  const t = useTheme();
  const C = ICONS[name];
  const c = color ?? t.text;
  return <C size={size} color={c} strokeWidth={strokeWidth} fill={fill ? c : 'none'} accessibilityElementsHidden importantForAccessibility="no" />;
}

/** An outline icon that fills and gets a check when `on`. The check grows in only when the state changes on screen. */
export function StateIcon({ name, on, size = 22, color }: { name: 'bookmark' | 'circle'; on: boolean; size?: number; color?: string }) {
  const t = useTheme();
  return (
    <View>
      <Icon name={name} size={size} color={on ? t.link : color} fill={on} />
      <LayoutAnimationConfig skipEntering>
        {on ? (
          <Animated.View
            entering={ZoomIn.duration(180)}
            className="absolute inset-0 items-center justify-center"
            style={name === 'bookmark' ? { paddingBottom: size * 0.15 } : undefined}
          >
            <Icon name="check" size={size * 0.55} color={t.bg} strokeWidth={3.5} />
          </Animated.View>
        ) : null}
      </LayoutAnimationConfig>
    </View>
  );
}
