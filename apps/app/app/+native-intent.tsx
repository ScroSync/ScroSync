import { Platform } from 'react-native';
import { clearInitialURL, getLinkingURL } from 'expo-linking';

/**
 * Android ends apps in the background but keeps their place in the task list. When a widget or a link then starts the app again,
 * React Native loses the address; expo-linking still has it. Cleared once used, or a later start would open the same page again.
 */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  if (Platform.OS !== 'android') return path;
  const url = getLinkingURL();
  clearInitialURL();
  return (initial && url) || path;
}
