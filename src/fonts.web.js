// Made by makeFonts.mjs: Latin letters only, and only the icons this app uses. New icon: `npm run fonts`.
import createIconSet from '@expo/vector-icons/createIconSet';
import glyphs from '../assets/fonts/icons.json';

export const Icons = createIconSet(glyphs, 'icons', require('../assets/fonts/icons.woff2'));
export const FONTS = {
  ...Icons.font,
  Manrope_600SemiBold: require('../assets/fonts/Manrope_600SemiBold.woff2'),
  Manrope_700Bold: require('../assets/fonts/Manrope_700Bold.woff2'),
  Manrope_800ExtraBold: require('../assets/fonts/Manrope_800ExtraBold.woff2'),
  PlusJakartaSans_400Regular: require('../assets/fonts/PlusJakartaSans_400Regular.woff2'),
  PlusJakartaSans_500Medium: require('../assets/fonts/PlusJakartaSans_500Medium.woff2'),
  PlusJakartaSans_600SemiBold: require('../assets/fonts/PlusJakartaSans_600SemiBold.woff2'),
  PlusJakartaSans_700Bold: require('../assets/fonts/PlusJakartaSans_700Bold.woff2'),
  PlusJakartaSans_800ExtraBold: require('../assets/fonts/PlusJakartaSans_800ExtraBold.woff2'),
};
