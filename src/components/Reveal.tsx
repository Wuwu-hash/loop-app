import { useEffect } from 'react';
import type { ViewStyle } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

/** How long one item takes to rise and fade in. */
export const REVEAL_MS = 380;
/** Gap between items, so a screen arrives as a cascade rather than all at once. */
export const REVEAL_STAGGER_MS = 60;
/** How far an item travels up as it fades in, in pt. */
const REVEAL_RISE = 12;
/** The same decelerating curve the onboarding cascade uses. */
const EASE_OUT = Easing.bezier(0.33, 1, 0.68, 1);

type Props = {
  /** Delay before this item starts, in ms — stagger siblings with this. */
  delayMs?: number;
  /** How long the rise-and-fade runs. Shorter reads as a refresh, not an entrance. */
  durationMs?: number;
  /** How far the item travels up, in pt. */
  riseBy?: number;
  /**
   * Change this to make the item play its rise-and-fade again. Lets a list
   * replay its entrance without being remounted — remounting drops every
   * child's decoded image with it, and re-decoding is what puts a hole in the
   * middle of a swap.
   */
  replay?: unknown;
  /** Full-width rows need this; the wrapper otherwise shrinks to its child. */
  stretch?: boolean;
  /**
   * Takes the item out of reach without taking it out of the tree — no touches,
   * and invisible to VoiceOver. For an item that is being hidden by collapsing
   * it rather than by unmounting it, which stays drawn (and so keeps its photos
   * decoded) and would otherwise still be read aloud and still be tappable.
   */
  inert?: boolean;
  style?: ViewStyle;
  children: React.ReactNode;
};

/**
 * One item of a screen's entrance: it rises a little and fades in.
 *
 * The profile-setup screens share this so they arrive with the same rhythm as
 * each other and as the onboarding cascade before them — the sign-up flow reads
 * as one continuous movement rather than three screens that each do their own
 * thing. Only transform and opacity animate, so it runs on the UI thread.
 *
 * Under "reduce motion" the rise is dropped and the item only fades.
 */
export function Reveal({
  delayMs = 0,
  durationMs = REVEAL_MS,
  riseBy = REVEAL_RISE,
  replay,
  stretch = false,
  inert = false,
  style,
  children,
}: Props) {
  const reduced = useReducedMotion();
  const p = useSharedValue(0);

  useEffect(() => {
    p.set(0);
    p.set(
      withDelay(
        delayMs,
        withTiming(1, { duration: durationMs, easing: EASE_OUT, reduceMotion: ReduceMotion.System }),
      ),
    );
  }, [delayMs, durationMs, replay, p]);

  const animated = useAnimatedStyle(() => ({
    opacity: p.get(),
    transform: reduced ? [] : [{ translateY: riseBy * (1 - p.get()) }],
  }));

  return (
    <Animated.View
      style={[stretch && { alignSelf: 'stretch' }, style, animated]}
      pointerEvents={inert ? 'none' : 'auto'}
      accessibilityElementsHidden={inert}
      importantForAccessibility={inert ? 'no-hide-descendants' : 'auto'}
    >
      {children}
    </Animated.View>
  );
}
