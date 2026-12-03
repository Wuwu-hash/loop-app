import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { PRESS_FILL, usePressFeedback } from '../theme/press';
import { FONTS, type } from '../theme/typography';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Variant = 'primary' | 'ghost';

type Props = {
  label: string;
  /** Sits after the label — the interest count, for instance. */
  suffix?: string;
  icon?: ReactNode;
  variant?: Variant;
  /** A primary button greys out and stops responding until this is true. */
  enabled?: boolean;
  onPress?: () => void;
  style?: ViewStyle;
};

/**
 * The 44pt action button the profile-setup screens share. Shorter than the
 * onboarding buttons and with a 14pt label, per the design.
 */
export function SetupButton({
  label,
  suffix,
  icon,
  variant = 'primary',
  enabled = true,
  onPress,
  style,
}: Props) {
  const ghost = variant === 'ghost';
  const live = ghost || enabled;
  const press = usePressFeedback(
    ghost ? PRESS_FILL.white : live ? PRESS_FILL.primary : PRESS_FILL.setupDisabled,
  );
  // Three label colours, not two: the design greys the inactive primary a shade
  // darker than the ghost button's text.
  const labelStyle = ghost ? styles.labelGhost : live ? styles.labelOn : styles.labelOff;

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={suffix ? `${label} ${suffix}` : label}
      accessibilityState={{ disabled: !live }}
      disabled={!live}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={onPress}
      pressRetentionOffset={16}
      style={[styles.button, ghost && styles.ghost, press.style, style]}
    >
      {icon}
      <Text style={labelStyle}>{label}</Text>
      {suffix ? <Text style={labelStyle}>{suffix}</Text> : null}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 44,
    borderRadius: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 0.5,
    elevation: 1,
  },
  ghost: { backgroundColor: '#FFFFFF' },
  labelOn: { ...type(14, FONTS.medium), color: '#FFFFFF' },
  labelOff: { ...type(14, FONTS.medium), color: '#747474' },
  labelGhost: { ...type(14, FONTS.medium), color: '#6F6F6F' },
});
