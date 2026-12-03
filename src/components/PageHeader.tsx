import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated from 'react-native-reanimated';

import { BackIcon } from './icons/BackIcon';
import { PRESS_FILL, usePressFeedback } from '../theme/press';
import { FONTS, NO_TRACKING, type } from '../theme/typography';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** The page's inset, shared with everything the header sits over. */
const PAD = 20;
/** The header row's clearance below the status bar (Figma: y=68 under a 60pt bar). */
const HEADER_TOP = 8;
const HEADER_H = 40;

/**
 * The title bar a page inside the feed wears — Figma nodes 1832:25728 and
 * 1987:22464, which draw it identically.
 *
 * Three columns, not an absolutely positioned title: the button, the title
 * taking everything left, and a spacer the button's own width. Equal ends mean
 * the middle column is centred on the screen, which is where the design puts
 * the title — and it gets there by arithmetic the layout cannot resolve two
 * ways.
 *
 * It was absolute at first, filling the header and centring inside it. That put
 * the title ~25pt high on device: an absolute child here measures against the
 * whole header box, padding included, so it centred on the padding rather than
 * on the button row.
 */
export function PageHeader({
  title,
  onBack,
  trailing,
  gap = PAD,
}: {
  title: string;
  onBack: () => void;
  /**
   * A control on the right, if the page has one. It replaces the spacer rather
   * than sitting beside it, and must be the back button's own 40pt — the title
   * is centred by the two ends being equal, and anything else here would move
   * it off the middle of the screen.
   */
  trailing?: React.ReactNode;
  /**
   * How much room is left under the row before the page's own content starts.
   * The gutter by default, which is what most pages want.
   */
  gap?: number;
}) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.header, { paddingTop: insets.top + HEADER_TOP, paddingBottom: gap }]}>
      <BackButton onPress={onBack} />
      <Text style={styles.title}>{title}</Text>
      {trailing === undefined ? <View style={styles.spacer} /> : trailing}
    </View>
  );
}

/** The header's own round button, for a page that needs a second one. */
export function HeaderButton({
  label,
  onPress,
  children,
}: {
  label: string;
  onPress?: () => void;
  children: React.ReactNode;
}) {
  const press = usePressFeedback(PRESS_FILL.white);

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={onPress}
      hitSlop={8}
      style={[styles.back, press.style]}
    >
      {children}
    </AnimatedPressable>
  );
}

/** The back button — the one control here that has to be findable by touch. */
function BackButton({ onPress }: { onPress: () => void }) {
  const press = usePressFeedback(PRESS_FILL.white);

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel="Back"
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={onPress}
      // A 40pt button is just under the 44pt minimum, so the touch area is
      // widened rather than the circle.
      hitSlop={8}
      style={[styles.back, press.style]}
    >
      <BackIcon size={22} />
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: PAD,
  },
  back: {
    width: HEADER_H,
    height: HEADER_H,
    borderRadius: HEADER_H / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 0.5,
    elevation: 1,
  },
  title: {
    ...type(16, FONTS.medium),
    ...NO_TRACKING,
    color: '#121212',
    flex: 1,
    textAlign: 'center',
  },
  /** The button's twin on the right, so the title's column is centred. */
  spacer: { width: HEADER_H },
});
