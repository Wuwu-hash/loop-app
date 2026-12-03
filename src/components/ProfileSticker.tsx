import { useMemo, useRef } from 'react';
import { Image, PanResponder, Platform, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import type { Sticker } from '../constants/profile';

/**
 * How far the finger may wander before this counts as a drag.
 *
 * Small — smaller than the save pill's ten — because there is nothing else here
 * competing for the touch. A sticker has no tap of its own, so the only
 * question is whether the reader meant to pick it up, and they plainly did.
 */
const SLOP = 3;

/**
 * iOS shapes a view's shadow to what is drawn in it, so the sticker's shadow
 * follows the mascot. A browser draws `box-shadow` around the whole square
 * box instead, so the web build uses a drop-shadow filter, which follows the
 * image's own outline the way iOS does.
 */
const WEB = Platform.OS === 'web';

/** What picking one up does. */
const LIFT = 1.12;
const LIFT_MS = 140;
const TILT_DEG = 5;

/**
 * Coming home.
 *
 * A spring, and a loose one: this is the one moment the interaction is allowed
 * to be playful, and a sticker that snapped back on a timing curve would feel
 * like the layout correcting itself rather than a thing being let go of. It
 * overshoots slightly and settles.
 */
const HOME = { damping: 12, stiffness: 140, mass: 0.9 } as const;

/**
 * A sticker on a profile, which the reader can pick up and move around.
 *
 * It never goes anywhere. The drag is a toy: the sticker follows the finger,
 * leans into the direction of travel, and springs back to where it started the
 * moment it is released. Nothing is written down, which is deliberate — this is
 * not an editor, and a profile whose stickers stayed where they were dropped
 * would be a layout the reader had accidentally rearranged.
 *
 * Driven by `PanResponder` rather than a gesture library, which is the house
 * pattern here and means the same code answers a finger on the device and a
 * mouse in the simulator — a press, a move and a release are the same three
 * events either way.
 */
export function ProfileSticker({
  sticker,
  top,
  scrollY,
}: {
  sticker: Sticker;
  top: number;
  /** How far the profile has scrolled: the sticker rides along with it. */
  scrollY?: SharedValue<number>;
}) {
  /** Where it has been dragged to, relative to its resting place. */
  const dx = useSharedValue(0);
  const dy = useSharedValue(0);
  /** 0 at rest, 1 while it is being held. */
  const held = useSharedValue(0);
  /** Which way it is being pulled, for the lean. Smoothed, not per-event. */
  const lean = useSharedValue(0);

  const from = useRef({ x: 0, y: 0 });

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_e, g) => Math.hypot(g.dx, g.dy) > SLOP,
        // Once it is in hand it stays in hand — the scroll view under it may not
        // take the gesture back half way through a drag.
        onPanResponderTerminationRequest: () => false,

        onPanResponderGrant: (_e, g) => {
          // Backdated by however far the finger has already travelled, so it
          // does not jump the slop distance the instant it is picked up.
          from.current = { x: dx.get() - g.dx, y: dy.get() - g.dy };
          held.set(withTiming(1, { duration: LIFT_MS, easing: Easing.out(Easing.quad) }));
        },

        onPanResponderMove: (_e, g) => {
          dx.set(from.current.x + g.dx);
          dy.set(from.current.y + g.dy);
          // Leans the way it is being pulled, clamped so a fast flick does not
          // spin it. Eased into rather than set, which is what stops the tilt
          // juddering on every touch event.
          lean.set(withTiming(Math.max(-1, Math.min(1, g.vx * 1.6)), { duration: 120 }));
        },

        onPanResponderRelease: () => {
          dx.set(withSpring(0, HOME));
          dy.set(withSpring(0, HOME));
          held.set(withTiming(0, { duration: 220, easing: Easing.out(Easing.quad) }));
          lean.set(withTiming(0, { duration: 260 }));
        },

        // Lost the gesture rather than finished it. Same journey home: whatever
        // took the touch away, the sticker's place is not the reader's to keep.
        onPanResponderTerminate: () => {
          dx.set(withSpring(0, HOME));
          dy.set(withSpring(0, HOME));
          held.set(withTiming(0, { duration: 220, easing: Easing.out(Easing.quad) }));
          lean.set(withTiming(0, { duration: 260 }));
        },
      }),
    [dx, dy, held, lean],
  );

  const style = useAnimatedStyle(() => {
    const h = held.get();
    return {
      transform: [
        { translateX: dx.get() },
        { translateY: dy.get() },
        { scale: 1 + (LIFT - 1) * h },
        { rotate: `${lean.get() * TILT_DEG}deg` },
      ],
      // Lifted off the page a little while it is in hand.
      ...(WEB
        ? {
            filter: `drop-shadow(0px 4px ${(4 + 10 * h) / 2}px rgba(18,18,18,${0.1 + 0.16 * h}))`,
          }
        : { shadowOpacity: 0.1 + 0.16 * h, shadowRadius: 4 + 10 * h }),
    };
  });

  /*
    Stuck to the profile, so it scrolls away with it. It still lives outside
    the scroll view (a drag stays a drag, never a scroll), so it is moved by
    the scroll offset instead of being carried by the content.
  */
  const ride = useAnimatedStyle(() => ({
    transform: [{ translateY: -(scrollY ? scrollY.get() : 0) }],
  }));

  return (
    <Animated.View
      style={[styles.spot, { left: sticker.x, top, width: sticker.size, height: sticker.size }, ride]}
      {...pan.panHandlers}
    >
      <Animated.View
        accessibilityRole="image"
        accessibilityLabel={`${sticker.label} sticker. Drag to play with it.`}
        style={[styles.sticker, style]}
      >
        <Image source={sticker.image} style={styles.image} resizeMode="contain" />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  /*
    The resting place. The box is where the design puts it and never moves; the
    sticker inside it is what travels, so `left`/`top` stay put however far it
    is dragged and there is always something for it to spring back to.
  */
  spot: { position: 'absolute' },
  sticker: {
    width: '100%',
    height: '100%',
    ...(WEB
      ? {}
      : { shadowColor: '#121212', shadowOffset: { width: 0, height: 4 }, elevation: 6 }),
  },
  image: { width: '100%', height: '100%' },
});
