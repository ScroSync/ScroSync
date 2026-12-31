import { Linking, Platform } from 'react-native';
import { openBrowserAsync } from 'expo-web-browser';

/** Opens a web page over the app, with the app one tap away. In a browser it is a new tab. */
export const openPage = (url: string) => void (Platform.OS === 'web' ? Linking.openURL(url) : openBrowserAsync(url)).catch(() => undefined);

/** The country a phone or browser is set to, as in "en-IN". */
export function deviceCountry(): string {
  const locales = [Intl.DateTimeFormat().resolvedOptions().locale, ...(globalThis.navigator?.languages ?? [])];
  return locales.map((l) => /-([A-Z]{2})\b/.exec(l)?.[1]).find(Boolean) ?? 'US';
}
