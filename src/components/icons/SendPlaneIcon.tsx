import { useEffect } from 'react';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

/** Generated from send_filled.svg — do not hand-edit the path data. */
const GLYPH = 'M108.033 21.5421C104.568 22.7729 20.5332 53.1704 18.649 53.8821C17.7798 54.1928 16.9813 54.6737 16.3002 55.2967C15.6191 55.9197 15.0691 56.6723 14.6824 57.5104C14.0057 58.8929 13.959 59.1496 14.0349 60.9404C14.1399 63.2679 14.7757 64.7204 16.2515 66.0038C17.0215 66.6746 47.0165 84.2329 47.3899 84.2329C47.4482 84.2329 54.314 77.4021 62.6557 69.0488C71.1549 60.5379 78.2774 53.5963 78.8665 53.2404C79.7532 52.7096 80.1849 52.6163 81.6665 52.6163C83.1657 52.6163 83.574 52.7096 84.5365 53.2754C87.2257 54.8563 88.2057 58.1171 86.8349 60.9346C86.4907 61.6521 81.8649 66.4296 71.0557 77.2271C65.9247 82.3201 60.8282 87.4477 55.7665 92.6096C55.7665 92.668 59.6749 99.493 64.4582 107.776C73.9432 124.215 74.3282 124.775 76.7257 125.62C78.3824 126.204 81.1182 126.07 82.5532 125.329C83.8977 124.604 85.0023 123.503 85.7324 122.161C85.9657 121.66 93.6249 100.665 102.748 75.5004L119.338 29.7496L119.344 27.7663C119.35 26.1329 119.251 25.5788 118.784 24.6338C118.228 23.45 117.353 22.4444 116.258 21.7294C115.163 21.0144 113.891 20.6183 112.583 20.5854C111.142 20.5213 110.612 20.6321 108.033 21.5421Z';

/** Where the plane comes in from, and how far off true it starts. */
const FROM_X = -20;
const FROM_Y = 20;
const FROM_SCALE = 0.8;
const FROM_ROTATE = -12;

/** The launch settles just under critical damping, like the onboarding cards. */
const LAUNCH_SPRING = {
  duration: 700,
  dampingRatio: 0.75,
  reduceMotion: ReduceMotion.System,
} as const;

/** The drift afterwards: small enough to read as hanging, not as bobbing. */
const FLOAT_PT = 3;
const FLOAT_MS = 1200;

/**
 * The plane flies in and then hangs there, drifting. The drift is the point:
 * without it the confirmation reads as a screen that has stopped, when what it
 * is saying is that something is still on its way.
 */
export function SendPlaneIcon({ size = 140, color = '#37876C' }: { size?: number; color?: string }) {
  const reduced = useReducedMotion();
  const launch = useSharedValue(0);
  const drift = useSharedValue(0);

  useEffect(() => {
    launch.set(0);
    launch.set(withSpring(1, LAUNCH_SPRING));

    if (reduced) return;
    drift.set(
      withRepeat(
        withSequence(
          withTiming(1, { duration: FLOAT_MS, easing: Easing.inOut(Easing.sin) }),
          withTiming(0, { duration: FLOAT_MS, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        false,
      ),
    );
  }, [launch, drift, reduced]);

  const style = useAnimatedStyle(() => {
    const t = launch.get();
    const rest = 1 - t;
    return {
      opacity: Math.min(1, t * 2),
      transform: reduced
        ? []
        : [
            { translateX: FROM_X * rest },
            // The drift is added to the launch so the two never fight: the
            // plane arrives, then keeps moving from wherever it landed.
            { translateY: FROM_Y * rest + (drift.get() - 0.5) * 2 * FLOAT_PT * t },
            { rotate: `${FROM_ROTATE * rest}deg` },
            { scale: FROM_SCALE + (1 - FROM_SCALE) * t },
          ],
    };
  });

  return (
    <Animated.View style={[{ width: size, height: size }, style]}>
      <Svg width={size} height={size} viewBox="0 0 140 140" fill="none">
        <Path fillRule="evenodd" clipRule="evenodd" d={GLYPH} fill={color} />
      </Svg>
    </Animated.View>
  );
}
