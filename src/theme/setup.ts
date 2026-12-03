import { StyleSheet } from 'react-native';

import { FONTS, type } from './typography';

/**
 * How far an action sits above the keyboard when one is up.
 *
 * Shared because the sign-up sheet and the setup screens both do this and the
 * reader walks straight from one to the other: two different gaps would read as
 * the button moving between steps. Each screen already reserves the home
 * indicator under its button, so the lift is the keyboard's height *less* what
 * that padding already covers — see `keyboardLift`.
 */
export const KEY_GAP = 20;

/**
 * How far to raise a bar so its button clears the keys by `KEY_GAP`.
 *
 * Not simply the keyboard's height: a bar lifted by that much puts its bottom
 * edge on the keyboard, and whatever padding it carries for the home indicator
 * then shows as a gap far larger than the design asks for. Raising it by less
 * lets the keys cover that padding — which is empty — and the button lands
 * where it should. Nought when there is no keyboard to clear.
 */
export function keyboardLift(keyboardHeight: number, paddingBottom: number): number {
  'worklet';
  return Math.max(0, keyboardHeight + KEY_GAP - paddingBottom);
}

/**
 * What the three profile-setup screens share: the ground they sit on, the
 * heading pair below the nav, and the full-width action. Kept in one place so
 * the screens can't drift apart from each other.
 */
export const setup = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F4F4F4' },
  // The nav ends 16 above the heading pair in every setup frame: the progress
  // bar sits at y=69 and is 40 tall, and the heading starts at y=125.
  header: { marginTop: 16, paddingHorizontal: 20, gap: 2, maxWidth: 350 },
  title: { ...type(24, FONTS.semibold, 38), color: '#121212' },
  subtitle: { ...type(16, FONTS.medium, 24), color: '#585858' },
  wide: { alignSelf: 'stretch' },
});
