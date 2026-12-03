import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { PRESS_FILL, usePressFeedback } from '../theme/press';
import { FONTS, type } from '../theme/typography';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = {
  icon: ReactNode;
  label: string;
  /** `primary` is the filled green button; `secondary` is the grey pair. */
  variant?: 'primary' | 'secondary';
  onPress?: () => void;
  style?: ViewStyle;
};

export function AuthButton({ icon, label, variant = 'secondary', onPress, style }: Props) {
  const primary = variant === 'primary';
  // The fill lives on the animated style so it can lighten under the finger,
  // which is why neither `primary` nor `secondary` sets a backgroundColor.
  const press = usePressFeedback(primary ? PRESS_FILL.primary : PRESS_FILL.secondary);

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={onPress}
      pressRetentionOffset={16}
      style={[
        styles.button,
        primary ? styles.primary : styles.secondary,
        press.style,
        style,
      ]}
    >
      {icon}
      <Text style={primary ? styles.labelPrimary : styles.labelSecondary}>
        {label}
      </Text>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 48,
    borderRadius: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 15,
  },
  primary: {},
  secondary: {
    // The design's 0 1px 0.5px shadow. Android gets it via elevation.
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 0.5,
    elevation: 1,
  },
  labelPrimary: { ...type(16, FONTS.medium), color: '#FFFFFF' },
  labelSecondary: { ...type(16, FONTS.medium), color: 'rgba(18,18,18,0.8)' },
});
