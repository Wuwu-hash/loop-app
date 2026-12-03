import { useEffect } from 'react';
import { Image, StyleSheet } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import {
  CARD_BORDER,
  CARD_BORDER_COLOR,
  CARD_RADIUS,
  type OnboardingCard,
} from '../constants/onboardingImages';

/** Where the card starts: close enough that it never appears out of nothing. */
const START_SCALE = 0.9;
/** How far below its resting place the card starts, in pt. */
const START_OFFSET = 18;
/** The fade. Shorter than the spring so the card is solid while it settles. */
const FADE_MS = 320;
const EASE_OUT = Easing.bezier(0.33, 1, 0.68, 1);

type Props = {
  card: OnboardingCard;
  /** Design-space units per point — everything below is drawn at this scale. */
  scale: number;
  /** Delay before this card pops, in ms — stagger siblings with this. */
  delayMs?: number;
  /** How long the settle takes. */
  popMs: number;
  /** The spring's damping ratio: toward 1 calms it, toward 0.5 adds bounce. */
  bounce: number;
  /** Change this to play the entrance again; the dev timing panel drives it. */
  runId?: number;
};

/**
 * One onboarding photo card, popping smoothly into place.
 *
 * The card chrome is built here rather than baked into the image, so it matches
 * the Figma node exactly: the border colour doubles as the view's background and
 * the photo is inset by the border width, which keeps the drop shadow working —
 * on iOS a shadow and `overflow: 'hidden'` on the same view cancel each other.
 *
 * Only transform and opacity animate, so the whole thing runs on the UI thread
 * and never triggers layout. Under "reduce motion" the card keeps its designed
 * tilt and only fades: the rise and the overshoot are dropped.
 */
export function PopCard({ card, scale: s, delayMs = 0, popMs, bounce, runId = 0 }: Props) {
  const reduced = useReducedMotion();

  const width = card.width * s;
  const height = card.height * s;
  const border = CARD_BORDER * s;
  const radius = CARD_RADIUS * s;

  const progress = useSharedValue(0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    progress.set(0);
    opacity.set(0);

    progress.set(
      withDelay(
        delayMs,
        withSpring(1, {
          duration: popMs,
          dampingRatio: bounce,
          reduceMotion: ReduceMotion.System,
        }),
      ),
    );
    opacity.set(
      withDelay(
        delayMs,
        withTiming(1, { duration: FADE_MS, easing: EASE_OUT, reduceMotion: ReduceMotion.System }),
      ),
    );

    return () => {
      cancelAnimation(progress);
      cancelAnimation(opacity);
    };
  }, [delayMs, popMs, bounce, runId, opacity, progress]);

  const animatedStyle = useAnimatedStyle(() => {
    const p = progress.get();
    const rotate = `${card.rotate}deg`;
    return {
      opacity: opacity.get(),
      // Rise in screen space first, then the card's own tilt, then the pop.
      transform: reduced
        ? [{ rotate }]
        : [
            { translateY: START_OFFSET * (1 - p) },
            { rotate },
            { scale: START_SCALE + (1 - START_SCALE) * p },
          ],
    };
  });

  return (
    <Animated.View
      style={[
        styles.card,
        {
          width,
          height,
          left: card.cx * s - width / 2,
          top: card.cy * s - height / 2,
          borderRadius: radius,
          padding: border,
        },
        animatedStyle,
      ]}
    >
      {/* Sized explicitly rather than with `flex: 1`: the photo must be given a
          definite box for `cover` to crop against, exactly like the design's
          `absolute inset-0 object-cover`. */}
      <Image
        source={card.source}
        style={{
          width: width - border * 2,
          height: height - border * 2,
          borderRadius: radius - border,
        }}
        resizeMode="cover"
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    // The border is painted as the card's own background, with the photo inset
    // by `padding` — an opaque layer, which is what lets the shadow render.
    backgroundColor: CARD_BORDER_COLOR,
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 1,
    elevation: 2,
  },
});
