import type { Widget } from 'expo-widgets';
import type { WidgetProps } from '@/lib/widgets';

/**
 * The home screen widgets, by the names in app.json. There are none on web.
 * This file ends in .tsx like the ones for the phones: Metro would take an index.ts before them.
 */
export const WIDGETS: { name: string; small: boolean; widget: Widget<WidgetProps> }[] = [];
