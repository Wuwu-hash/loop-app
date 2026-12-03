import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackIcon } from './icons/BackIcon';
import { PRESS_FILL, usePressFeedback } from '../theme/press';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** The three steps of profile setup, shown as the bar beside the back button. */
export const SETUP_STEPS = 3;

type Props = {
  /** 1-based: which step is being filled in. */
  step: number;
  onBack: () => void;
};

/**
 * The header every profile-setup screen shares: a back button and a progress bar
 * per step. The bars are equal flex children rather than the design's fixed 89pt
 * so they divide whatever width the device gives them.
 */
export function SetupNav({ step, onBack }: Props) {
  const insets = useSafeAreaInsets();
  const press = usePressFeedback(PRESS_FILL.white);

  return (
    <View style={[styles.nav, { paddingTop: insets.top + 9 }]}>
      <AnimatedPressable
        accessibilityRole="button"
        accessibilityLabel="Go back"
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        onPress={onBack}
        hitSlop={8}
        style={[styles.back, press.style]}
      >
        <BackIcon size={22} />
      </AnimatedPressable>

      {Array.from({ length: SETUP_STEPS }, (_, i) => (
        <View key={i} style={[styles.bar, i < step && styles.barDone]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  nav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
  },
  back: {
    width: 40,
    height: 40,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 0.5,
    elevation: 1,
  },
  bar: { flex: 1, height: 6, borderRadius: 4, backgroundColor: '#E3E3E3' },
  barDone: { backgroundColor: '#37876C' },
});
