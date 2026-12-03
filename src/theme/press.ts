import {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

/**
 * How far a control sinks under a finger. Deep enough to feel like the surface
 * gives way rather than just acknowledging the tap.
 */
export const PRESS_SCALE = 0.955;
/** Press goes down fast and comes back slower, the way a real key does. */
export const PRESS_IN_MS = 90;
export const PRESS_OUT_MS = 220;
export const PRESS_EASE = Easing.bezier(0.23, 1, 0.32, 1);

/**
 * The press states of a control: it sinks, and its fill lifts towards white so
 * the surface reads as catching the light where the finger lands.
 *
 * `fill` is optional — pass the resting and pressed colours to animate the
 * background, or leave it out for controls that only need the scale.
 */
export function usePressFeedback(fill?: { from: string; to: string }) {
  const pressed = useSharedValue(0);

  const style = useAnimatedStyle(() => {
    const p = pressed.get();
    return {
      transform: [{ scale: 1 - (1 - PRESS_SCALE) * p }],
      ...(fill ? { backgroundColor: interpolateColor(p, [0, 1], [fill.from, fill.to]) } : null),
    };
  });

  return {
    style,
    onPressIn: () =>
      pressed.set(withTiming(1, { duration: PRESS_IN_MS, easing: PRESS_EASE })),
    onPressOut: () =>
      pressed.set(withTiming(0, { duration: PRESS_OUT_MS, easing: PRESS_EASE })),
    pressed: pressed as SharedValue<number>,
  };
}

/**
 * A fill and the lighter version of it to show under a finger. Kept here rather
 * than beside each button so every control lightens by the same amount.
 */
export const PRESS_FILL = {
  primary: { from: '#37876C', to: '#4C9C81' },
  secondary: { from: '#ECECEC', to: '#F7F7F7' },
  disabledLike: { from: '#D9D9D9', to: '#E8E8E8' },
  /** The setup screens' inactive Continue, a shade lighter than the sheet's. */
  setupDisabled: { from: '#E3E3E3', to: '#EDEDED' },
  /** An unpicked interest chip has no fill, so pressing tints the ground. */
  chip: { from: 'rgba(244,244,244,0)', to: 'rgba(55,135,108,0.08)' },
  // White cannot lighten, so a white surface registers a press by tinting a
  // shade down instead. Everything else lifts towards white.
  white: { from: '#FFFFFF', to: '#F2F2F2' },
} as const;
