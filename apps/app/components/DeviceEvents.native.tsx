import { useEffect } from 'react';
import { router } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { addUserInteractionListener } from 'expo-widgets';
import { useServices } from '@/storage/ServicesProvider';

// Shown also while the app is open: an episode that comes out then is news all the same.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

/** Opens the title of a tapped notification, and sends widget checks at once while the app is alive. */
export function DeviceEvents() {
  const s = useServices();
  useEffect(() => {
    if (!s.signedIn) return;
    const open = (r: Notifications.NotificationResponse | null) => {
      const key = r?.notification.request.content.data?.key;
      if (typeof key !== 'string') return;
      Notifications.clearLastNotificationResponse(); // or the next launch would open it again
      router.push({ pathname: '/item/[key]', params: { key } });
    };
    open(Notifications.getLastNotificationResponse()); // the tap that started the app
    const taps = Notifications.addNotificationResponseReceivedListener(open);
    const checks = addUserInteractionListener(() => void s.sync());
    return () => {
      taps.remove();
      checks.remove();
    };
  }, [s.store, s.signedIn]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
