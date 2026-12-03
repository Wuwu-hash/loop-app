import { Pressable, StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';

import { CountFlip, useChipRoom } from './CountFlip';
import { PRESS_FILL, usePressFeedback } from '../theme/press';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * One action pill — comment, like, repost, save, share.
 *
 * It lives here rather than inside `PostCard` because the post detail screen's
 * comments wear the identical chip, down to the 80% fill and the half-point
 * shadow. Two copies of it would drift the first time one of those numbers
 * changed.
 *
 * Without a count it prints nothing, which is how the design draws a pill whose
 * count is zero — no nought — but it keeps the room a digit would have taken,
 * so it is exactly as wide as the chip beside it that does have a number.
 */
export function ActionPill({
  label,
  count,
  counts = true,
  onPress,
  children,
}: {
  label: string;
  count?: number;
  /**
   * Whether this is a chip that carries a number at all. Share is the one that
   * does not — there is nothing to count — so it alone collapses to its icon.
   * Every other chip holds a digit's worth of room open even when it has no
   * number to print, so the row stays even and nothing moves when one arrives.
   */
  counts?: boolean;
  onPress?: () => void;
  children: React.ReactNode;
}) {
  const press = usePressFeedback(PRESS_FILL.white);
  /** A chip with no number keeps the width of one that has, icon centred. */
  const { room, probe } = useChipRoom(count === undefined && counts);

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={onPress}
      style={[styles.action, { paddingHorizontal: CHIP_PAD_H + room }, press.style]}
    >
      {probe}
      {children}
      {count === undefined ? null : <CountFlip value={count} />}
    </AnimatedPressable>
  );
}

/** The row a group of pills sits in, shared by the post and every comment. */
export const actionRow = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  group: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});

/**
 * Where the icon's centre sits inside the chip, measured from the chip's own
 * top-left. The like burst launches from exactly this point, and it reads it
 * from here rather than restating 10 and 6 so the two cannot drift apart if the
 * padding ever changes.
 */
export const CHIP_PAD_H = 10;
export const CHIP_PAD_V = 6;
export const CHIP_ICON = 16;

/** The chip's own look, shared with the like pill, which needs its own root. */
export const chipStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 5,
  paddingHorizontal: CHIP_PAD_H,
  paddingVertical: CHIP_PAD_V,
  borderRadius: 50,
  backgroundColor: '#FFFFFF',
  // The design draws most of these at 80%, so the ground reads through them
  // rather than sitting as solid white chips on a grey page.
  opacity: 0.8,
  shadowColor: '#000',
  shadowOpacity: 0.1,
  shadowOffset: { width: 0, height: 1 },
  shadowRadius: 0.5,
  elevation: 1,
} as const;

const styles = StyleSheet.create({
  action: chipStyle,
});
