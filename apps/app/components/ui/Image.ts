import { Image as ExpoImage } from 'expo-image';
import { Platform } from 'react-native';
import { withUniwind } from 'uniwind';

/**
 * expo-image that takes `className`. The web app applies classes by itself, and there the wrapper would drop `style`;
 * phones ignore classes without it.
 */
export const Image = Platform.OS === 'web' ? ExpoImage : (withUniwind(ExpoImage) as unknown as typeof ExpoImage);
