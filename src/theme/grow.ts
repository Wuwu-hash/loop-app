import {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

/**
 * The grow — what a chip does when you turn it on.
 *
 * Deliberately not the like's pop: that one is a sharp 1.16 out and back under
 * a burst of hearts, over almost before it is seen. Reposting and saving are
 * quieter things — you are putting something aside, not applauding it — so this
 * opens wider and takes its time coming back, on a spring that overshoots once
 * and settles. Read side by side they are different gestures, which is the
 * point: the feed has four of these buttons in a row and they should not all
 * celebrate the same way.
 *
 * Turning it off is a correction: straight back, no bounce, no ceremony.
 */
const GROW = 1.3;
const GROW_MS = 170;
const GROW_EASE = Easing.bezier(0.23, 1, 0.32, 1);
const SETTLE = { damping: 9, stiffness: 190, mass: 0.6 } as const;
const UNDO_MS = 150;

export function useGrow() {
  const scale = useSharedValue(1);
  const reduced = useReducedMotion();

  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  const play = (on: boolean) => {
    if (reduced) return;
    scale.set(
      on
        ? withSequence(
            withTiming(GROW, { duration: GROW_MS, easing: GROW_EASE }),
            withSpring(1, SETTLE),
          )
        : withTiming(1, { duration: UNDO_MS, easing: GROW_EASE }),
    );
  };

  return { style, play };
}
