import { Platform } from 'react-native';

/**
 * Cairo is bundled with the app and loaded once at start.
 * On web the same font is loaded by @font-face in the page, so nothing to do there.
 */
export function useAppFonts(): [boolean, Error | null] {
  if (Platform.OS === 'web') return [true, null];
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { useFonts } = require('expo-font');
  return useFonts({ Cairo: require('../assets/fonts/Cairo.ttf') });
}
