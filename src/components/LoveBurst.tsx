import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { HeartFilledIcon } from './icons/HeartFilledIcon';

/** The red the design reserves for something you have already liked. */
export const LIKED = '#D93B3B';

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

/** The icon's pop, out and back. The colour change is the real signal; this sits under it. */
const POP_OUT_MS = 130;
const POP_BACK_MS = 190;
const POP_SCALE = 1.16;

/** How many hearts leave the button. */
const PARTICLES = 6;
/** The whole burst, first heart to last. */
const BURST_MS = 720;
/** The latest a heart may leave, as a fraction of the burst. */
const MAX_LEAD = 0.16;
/** The heart's own size. Small enough to read as a spark, not a second icon. */
const HEART = 11;

type Spark = {
  /** Sideways drift at the top of the climb, in pt. Signed: left or right. */
  dx: number;
  /** How far up it gets, in pt. */
  rise: number;
  /** Final tilt, in degrees. */
  rot: number;
  /** Its size against the others. */
  scale: number;
  /** How late it leaves, as a fraction of the burst. */
  lead: number;
};

/**
 * One tap's worth of hearts.
 *
 * The fan is dealt out and only the jitter is rolled: each heart is handed its
 * own slice of the spread so they cannot all leave up one side, then knocked
 * off that angle by a random amount so no two taps throw the same six. Choosing
 * each angle at random instead clumps them, which is what reads as "the same
 * animation again" even when every number behind it is different.
 */
function spray(): Spark[] {
  return Array.from({ length: PARTICLES }, (_, i) => {
    const slice = (i + 0.5) / PARTICLES; // 0..1 across the fan
    const aim = (slice - 0.5) * 2 + (Math.random() - 0.5) * 0.45; // -1..1, left to right
    return {
      dx: aim * 26,
      // The ones going straight up go highest; the wide ones tire sooner.
      rise: 46 + (1 - Math.abs(aim)) * 22 + Math.random() * 12,
      rot: aim * 34 + (Math.random() - 0.5) * 16,
      scale: 0.72 + Math.random() * 0.42,
      lead: Math.random() * MAX_LEAD,
    };
  });
}

/**
 * One heart in flight.
 *
 * Its own component because `useAnimatedStyle` binds its result to a single
 * view — one style object handed to six views only ever drives the last of
 * them. Transform and opacity only, so the burst costs the page no layout.
 */
function Heart({ t, spark }: { t: SharedValue<number>; spark: Spark }) {
  const style = useAnimatedStyle(() => {
    // Its own clock: nothing happens until its lead is up, and then it has the
    // rest of the burst to itself. That is what staggers six hearts off one
    // value without six animations to keep in step.
    const local = interpolate(t.get(), [spark.lead, 1], [0, 1], Extrapolation.CLAMP);
    // `t` runs linear so the stagger stays honest; the ease-out lives here,
    // shaped into the climb rather than applied to the burst as a whole.
    const eased = interpolate(local, [0, 0.35, 0.7, 1], [0, 0.55, 0.83, 1]);

    return {
      opacity: interpolate(local, [0, 0.12, 0.62, 1], [0, 1, 0.85, 0], Extrapolation.CLAMP),
      transform: [
        { translateY: -spark.rise * eased },
        // Drifts wider as it climbs rather than running a straight ray, so the
        // group opens into a fan on the way up.
        { translateX: spark.dx * eased * (0.35 + 0.65 * local) },
        { rotate: `${spark.rot * local}deg` },
        {
          scale: interpolate(
            local,
            [0, 0.2, 0.7, 1],
            [0.4, spark.scale, spark.scale * 0.94, spark.scale * 0.6],
            Extrapolation.CLAMP,
          ),
        },
      ],
    };
  });

  return (
    <Animated.View style={[styles.spark, style]} pointerEvents="none">
      <HeartFilledIcon size={HEART} color={LIKED} />
    </Animated.View>
  );
}

/**
 * The love burst, and the way to throw one.
 *
 * It lives here rather than beside the button that needed it first, because two
 * buttons now throw it: the like under a post and the love under a story. The
 * design asks for the same celebration in both places, and a second copy of
 * these curves would be two things to keep in step and one of them would drift.
 *
 * `fire` is for the tap that turns a button *on*. `pop` is the icon's own
 * flinch, and belongs on every tap including the one that turns it off — a
 * correction should still feel pressed, it just should not be congratulated.
 */
export function useLoveBurst() {
  const reduced = useReducedMotion();
  /** 0 → 1 across the whole burst, linearly. Every heart is derived from it. */
  const t = useSharedValue(0);
  const scale = useSharedValue(1);
  /** The hearts currently in the air, and nothing at all between taps. */
  const [shot, setShot] = useState<Spark[] | null>(null);

  /**
   * Taking the hearts back out of the tree once the burst is over.
   *
   * The curves already bring every heart to opacity 0 before the end, so this
   * is the second of two guarantees rather than the only one — but it is the
   * one a later edit to those curves cannot get wrong. Once it has run there is
   * nothing left over the page: no heart, no faint copy, no transparent layer,
   * because the views are gone.
   */
  const clear = useCallback(() => setShot(null), []);

  const pop = useCallback(() => {
    if (reduced) return;
    scale.set(
      withSequence(
        withTiming(POP_SCALE, { duration: POP_OUT_MS, easing: EASE_OUT }),
        withTiming(1, { duration: POP_BACK_MS, easing: EASE_OUT }),
      ),
    );
  }, [reduced, scale]);

  const fire = useCallback(() => {
    if (reduced) return;
    setShot(spray());
    t.set(0);
    t.set(
      withTiming(1, { duration: BURST_MS, easing: Easing.linear }, (finished) => {
        'worklet';
        // Only a burst that ran to the end clears up after itself. A tap that
        // interrupts this one cancels it, and that callback must not pull the
        // hearts out from under the burst that replaced it.
        if (finished) runOnJS(clear)();
      }),
    );
  }, [clear, reduced, t]);

  const icon = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  return { fire, pop, icon, t, shot };
}

/**
 * The hearts themselves, anchored on a point.
 *
 * `left` and `top` are the centre of the icon they leave from, in the
 * coordinates of whatever this is rendered inside. It draws a zero-sized view
 * there, so the hearts hang off that one point and no layout around them can
 * ever feel the burst.
 *
 * Render it outside the button rather than within: a button drawn at less than
 * full opacity passes that on to its children, and a heart parented to one
 * leaves already faded.
 */
export function LoveBurst({
  t,
  shot,
  left,
  top,
}: {
  t: SharedValue<number>;
  shot: unknown[] | null;
  left: number;
  top: number;
}) {
  if (shot === null) return null;

  return (
    <View style={[styles.burst, { left, top }]} pointerEvents="none">
      {(shot as Spark[]).map((spark, i) => (
        <Heart key={i} t={t} spark={spark} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  burst: {
    position: 'absolute',
    width: 0,
    height: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spark: {
    position: 'absolute',
    marginLeft: -HEART / 2,
    marginTop: -HEART / 2,
  },
});
