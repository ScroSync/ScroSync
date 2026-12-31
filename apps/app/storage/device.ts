import type { AlertSettings } from '@/lib/alerts';
import type { Services } from './services';

/** Notifications and home screen widgets exist only in the phone app. */
export async function collectChecks(_s: Services): Promise<void> {}
export async function refreshDevice(_s: Services): Promise<void> {}
export async function clearDevice(): Promise<void> {}
export async function saveAlerts(_s: Services, _want: AlertSettings): Promise<boolean> {
  return false;
}
