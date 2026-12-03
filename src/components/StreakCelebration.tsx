import { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  ReduceMotion,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { StreakRays } from './StreakRays';
import { FlameIcon } from './icons/FlameIcon';
import { ShareStoryIcon } from './icons/ShareStoryIcon';
import { ME_AVATAR } from '../constants/feed';
import type { Chat } from '../constants/inbox';
import { PRESS_FILL, usePressFeedback } from '../theme/press';
import { FONTS, type } from '../theme/typography';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** The scrim the design lays over the conversation behind it. */
const SCRIM = 'rgba(47,50,55,0.3)';
const BLUR_INTENSITY = 20;

/* The sheet — Figma node 1832:26428. */
const PAD = 20;
const FLAME = 140;
const IN_MS = 460;
const OUT_MS = 300;
const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);
const EASE_IN = Easing.bezier(0.4, 0, 0.6, 1);

/*
  ── The flame ───────────────────────────────────────────────────────────────

  One asset, so there is no second layer to move against the first — the flicker
  has to come out of how the shape is transformed. Four motions, each on its own
  period and none of them a multiple of another, so they drift in and out of
  phase and never restart together: that beating is what reads as fire rather
  than as a looping animation.

  `DRAW` is the one doing most of the work. The flame stretches up and narrows
  by very nearly the same amount, so it keeps its volume and reads as drawing
  up rather than growing. Anchored at the base — a flame is attached to
  something, and scaling about the centre makes it hover.
*/
const DRAW_MS = 1900;
const DRAW = 0.045;
const LEAN_MS = 2600;
const LEAN_DEG = 1.4;
const SWAY_MS = 3100;
const SWAY = 1.6;
const BREATHE_MS = 1500;
const BREATHE = 0.06;

/*
  ── The rays ────────────────────────────────────────────────────────────────

  Slow, and slower than anything else on the screen. They are the backdrop: the
  moment they are quick enough to notice, they are competing with the words.
  Opacity carries almost all of it and the scale is barely there — a wide shape
  scaling visibly would read as the whole sheet moving.
*/
const RAY_MS = 4200;
/**
 * How strong the fan gets, and how far it drops.
 *
 * The exported gradient runs from a full-strength red at each wedge's point,
 * and the design only ever shows the faded end of it — the points sit off the
 * sheet, and what is left on it is a pink wash a few percent off the page's own
 * grey. Drawn at full strength the wedges read as five red shapes on a card and
 * swallow the flame, so the whole fan is held down here.
 */
const RAY_TOP = 0.39;
const RAY_LOW = 0.25;
const RAY_SCALE = 0.02;
/**
 * How much of that the lower fan gets.
 *
 * The two are the same asset, and in the design they do not read the same: the
 * upper fan is the bright one and the lower is a hint under the button. That is
 * geometry — each sits at a different point along its own gradient — but
 * distance alone does not close the gap, so the lower one is weighted down as
 * well. Measured against the design: its bands run at roughly a third of the
 * upper fan's strength.
 */
const RAY_UNDER = 0.49;

/*
  ── The confetti ────────────────────────────────────────────────────────────

  One burst, and then it is over. `BURST_MS` is the whole life of it: every
  piece leaves in the first fifth, slows as it goes, and is gone by the end.
  Nothing is spawned after that — the screen settles and stays settled, which
  is what tells the reader this was a moment rather than a background effect.
*/
const PIECES = 110;
const BURST_MS = 2400;
/**
 * The latest a piece may leave, as a fraction of the burst.
 *
 * Small on purpose. The whole point is that they go *together*: spread the
 * departures out and it stops being a burst and becomes a sprinkle.
 */
const MAX_LEAD = 0.03;

/** Sampled off the design's own confetti. */
const CONFETTI = [
  '#EE4F96',
  '#F1525C',
  '#F2C010',
  '#6DB04E',
  '#1470E6',
  '#A857A3',
  '#F58FB4',
  '#F2760C',
] as const;

type Fleck = {
  /** Where it starts, in pt from the flame's centre. A tight cluster. */
  x: number;
  y: number;
  /** Where it is thrown, in pt. */
  dx: number;
  dy: number;
  /** How far it falls back once the throw is spent. */
  fall: number;
  size: number;
  /** Its own aspect. Below about 0.5 it reads as a sliver rather than a chip. */
  ratio: number;
  spin: number;
  tilt: number;
  colour: string;
  lead: number;
};

/**
 * One burst's worth of confetti.
 *
 * Every piece starts in a tight knot at the flame and is thrown outward from
 * it. That is the whole difference between a burst and a scatter, and getting
 * it wrong was what made the first attempt read as confetti that had always
 * been there: the pieces began spread across the band they were meant to *end*
 * in, so there was nothing to watch them do.
 *
 * Every piece leaves within ~70ms of the others and lands somewhere in an
 * ellipse around the flame, so a single instant of departures opens into the
 * design's wide cloud. The pieces start over the flame, but they are moving
 * fast enough there that they read as the pop rather than as clutter on it.
 *
 * Sizes are the design's own range, 4.5 to 8.4, and the aspect goes down to a
 * third so some of them are slivers rather than every one a chip.
 */
/** Where the pieces leave from: a tight knot around the flame's middle. */
const KNOT_IN = 14;
const KNOT_OUT = 30;
/**
 * How far out a piece lands, before gravity takes it — measured along its own
 * direction, then stretched wider than tall.
 *
 * The flame's centre sits only ~100pt below the top of the sheet, and the sheet
 * clips. Thrown further up than that, the top half of the burst is cut off at
 * the sheet's edge and what is left reads as a band rather than a burst. So the
 * cloud is an ellipse: it reaches most of the sheet's width but stops short of
 * its top edge, which is where the design puts it.
 */
const REACH_MIN = 48;
const REACH_MAX = 112;
const REACH_X = 1.55;
const REACH_Y = 0.82;

function burst(): Fleck[] {
  return Array.from({ length: PIECES }, () => {
    /*
      Every direction, weighted up. Most of the design's confetti is above and
      beside the flame, with a few pieces spilling below it.
    */
    const upper = Math.random() < 0.8;
    const angle = upper
      ? -Math.PI * (Math.random() * 1.0) // anywhere across the top half
      : Math.PI * (0.08 + Math.random() * 0.84); // a few down past the flame
    const knot = KNOT_IN + Math.random() * (KNOT_OUT - KNOT_IN);
    // Square-rooted so the landing spots fill the ellipse rather than ring it.
    const reach = REACH_MIN + Math.sqrt(Math.random()) * (REACH_MAX - REACH_MIN);

    const x = Math.cos(angle) * knot;
    const y = Math.sin(angle) * knot * REACH_Y;
    const toX = Math.cos(angle) * reach * REACH_X;
    const toY = Math.sin(angle) * reach * REACH_Y;

    return {
      x,
      y,
      dx: toX - x,
      dy: toY - y,
      fall: 24 + Math.random() * 70,
      size: 4.5 + Math.random() * 3.9,
      ratio: 0.34 + Math.random() * 0.8,
      spin: (Math.random() < 0.5 ? -1 : 1) * (200 + Math.random() * 620),
      tilt: Math.random() * 360,
      colour: CONFETTI[Math.floor(Math.random() * CONFETTI.length)],
      lead: Math.random() * MAX_LEAD,
    };
  });
}

/**
 * The consistency celebration — Figma node 1832:26428.
 *
 * A sheet over the conversation that earned it: the flame, the line, and a way
 * to share it. It knows nothing about streaks except the number it is handed —
 * see `constants/streak.ts`, which is the only thing a backend replaces.
 *
 * Three things move, and the point of the timing is that they do not move
 * together. The flame flickers continuously and owns the screen; the confetti
 * bursts once, a beat later, and settles; the rays breathe underneath both,
 * slowly enough to be felt rather than watched. Every period is a different
 * length, so nothing on the screen ever lines up twice.
 */
export function StreakCelebration({
  chat,
  streak,
  onClose,
  onShare,
}: {
  chat: Chat;
  streak: number;
  onClose: () => void;
  onShare?: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotion();

  const [mounted, setMounted] = useState(true);
  /** The flecks in the air. Made once — a second roll would be a second burst. */
  const flecks = useMemo(() => (reduced ? [] : burst()), [reduced]);

  /** The sheet coming up, and the scrim with it. */
  const shown = useSharedValue(0);
  /** 0 → 1 across the burst, linearly, so every fleck can stagger off it. */
  const t = useSharedValue(0);
  /** The four flame motions and the rays' breath. */
  const draw = useSharedValue(0);
  const lean = useSharedValue(0);
  const sway = useSharedValue(0);
  const breathe = useSharedValue(0);
  const rays = useSharedValue(0);

  useEffect(() => {
    shown.set(
      withTiming(1, { duration: IN_MS, easing: EASE_OUT, reduceMotion: ReduceMotion.System }),
    );
    if (reduced) return;

    // Each on its own clock. `-1` is forever, `true` reverses, so every one of
    // these is a there-and-back that never snaps home.
    const loop = (v: SharedValue<number>, ms: number, delay = 0) =>
      v.set(
        withDelay(
          delay,
          withRepeat(withTiming(1, { duration: ms, easing: Easing.inOut(Easing.sin) }), -1, true),
        ),
      );

    loop(draw, DRAW_MS);
    loop(lean, LEAN_MS, 240);
    loop(sway, SWAY_MS, 90);
    loop(breathe, BREATHE_MS, 420);
    loop(rays, RAY_MS);

    // A beat after the sheet has arrived: confetti thrown at a screen that is
    // still moving reads as part of the transition rather than as a reaction
    // to it.
    t.set(0);
    t.set(withDelay(260, withTiming(1, { duration: BURST_MS, easing: Easing.linear })));
  }, [breathe, draw, lean, rays, reduced, shown, sway, t]);

  const close = () => {
    shown.set(
      withTiming(
        0,
        { duration: OUT_MS, easing: EASE_IN, reduceMotion: ReduceMotion.System },
        (done) => {
          'worklet';
          if (done) runOnJS(setMounted)(false);
        },
      ),
    );
    // The caller is told straight away; the sheet is only seeing itself out.
    onClose();
  };

  const scrimStyle = useAnimatedStyle(() => ({ opacity: shown.get() }));
  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: height * (1 - shown.get()) }],
  }));

  const flameStyle = useAnimatedStyle(() => {
    const up = DRAW * draw.get();
    return {
      opacity: 1 - BREATHE * breathe.get(),
      transform: [
        { translateX: SWAY * (sway.get() - 0.5) * 2 },
        { rotate: `${LEAN_DEG * (lean.get() - 0.5) * 2}deg` },
        { scaleY: 1 + up },
        // Narrows by very nearly what it gains in height, so it keeps its bulk.
        { scaleX: 1 - up * 0.85 },
      ],
    };
  });

  const rayStyle = useAnimatedStyle(() => {
    const p = rays.get();
    return {
      opacity: RAY_LOW + (RAY_TOP - RAY_LOW) * p,
      transform: [{ scale: 1 + RAY_SCALE * p }],
    };
  });

  /*
    The lower fan breathes on the same value read backwards, so the two are
    always out of phase: one is brightening while the other dims. It is a
    fraction of a shade either way and you would never catch it, but it stops
    the whole background pulsing as one object.
  */
  const rayUnderStyle = useAnimatedStyle(() => {
    const p = 1 - rays.get();
    return {
      opacity: (RAY_LOW + (RAY_TOP - RAY_LOW) * p) * RAY_UNDER,
      transform: [{ scale: 1 + RAY_SCALE * p }],
    };
  });

  if (!mounted) return null;

  const rayWidth = width * 1.55;
  /*
    Centred on the sheet. Left without an inset an absolute view starts at the
    sheet's padding, which put the fan's middle ~130pt right of centre — the
    wedges have to converge on the title, not beside it.
  */
  const rayLeft = (width - rayWidth) / 2;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <AnimatedPressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss"
        onPress={close}
        style={[StyleSheet.absoluteFill, scrimStyle]}
      >
        <BlurView
          intensity={BLUR_INTENSITY}
          tint="dark"
          blurMethod="dimezisBlurView"
          style={StyleSheet.absoluteFill}
        />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: SCRIM }]} />
      </AnimatedPressable>

      {/* Claims its own touches, so a tap on the sheet cannot reach the scrim
          behind it and dismiss the thing being read. */}
      <Animated.View style={[styles.dock, sheetStyle]} onStartShouldSetResponder={() => true}>
        <View style={styles.grabber} />

        <View style={[styles.sheet, { paddingBottom: Math.max(PAD, insets.bottom + 10) }]}>
          {/* Behind everything, and taking no touches. The fan is wider than
              the sheet and bleeds off both sides, as the design has it. */}
          <Animated.View
            style={[styles.rays, styles.raysTop, { left: rayLeft }, rayStyle]}
            pointerEvents="none"
          >
            <StreakRays width={rayWidth} />
          </Animated.View>
          <Animated.View
            style={[styles.rays, styles.raysBottom, { left: rayLeft }, rayUnderStyle]}
            pointerEvents="none"
          >
            <StreakRays width={rayWidth} flip />
          </Animated.View>

          <View style={styles.body}>
            <View style={styles.flameWrap}>
              <Animated.View style={flameStyle}>
                <FlameIcon size={FLAME} />
              </Animated.View>

              {/* Over the flame, so a fleck can pass in front of it. */}
              <View style={styles.confetti} pointerEvents="none">
                {flecks.map((fleck, i) => (
                  <Fleck key={i} fleck={fleck} t={t} />
                ))}
              </View>
            </View>

            <View style={styles.words}>
              <Text style={styles.title}>It&rsquo;s giving consistency!</Text>

              <View style={styles.line}>
                <View style={styles.faces}>
                  <Image source={ME_AVATAR} style={[styles.face, styles.faceBack]} />
                  <Image source={chat.avatar} style={styles.face} />
                </View>
                <Text style={styles.blurb}>You and {chat.handle} have been</Text>
              </View>
              <Text style={styles.blurb}>vibing for {streak} days straight</Text>
            </View>
          </View>

          <ShareButton onPress={onShare} />
        </View>
      </Animated.View>
    </View>
  );
}

/**
 * One fleck in flight.
 *
 * Its own component because `useAnimatedStyle` binds to a single view — one
 * style handed to ninety of them drives only the last. Thrown hard, slowed by a
 * curve that is nearly all its deceleration, then allowed to fall back a little
 * as it fades: the settle is the second half of the same motion rather than a
 * separate animation played after it.
 */
function Fleck({ fleck, t }: { fleck: Fleck; t: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const local = interpolate(t.get(), [fleck.lead, 1], [0, 1], Extrapolation.CLAMP);
    // A pop: most of the throw is spent in the first ~350ms, then it coasts.
    const thrown = interpolate(local, [0, 0.14, 0.4, 1], [0, 0.78, 0.95, 1]);

    return {
      opacity: interpolate(local, [0, 0.03, 0.65, 1], [0, 1, 0.95, 0], Extrapolation.CLAMP),
      transform: [
        { translateX: fleck.dx * thrown },
        // Up on the throw, and then gravity has the rest of it.
        {
          translateY:
            fleck.dy * thrown + fleck.fall * interpolate(local, [0.2, 1], [0, 1], Extrapolation.CLAMP),
        },
        { rotate: `${fleck.tilt + fleck.spin * local}deg` },
        { scale: interpolate(local, [0, 0.08, 1], [0.3, 1, 0.9], Extrapolation.CLAMP) },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        styles.fleck,
        {
          // The container is centred on the flame, so these are offsets from
          // its middle rather than a place in a band.
          marginLeft: fleck.x,
          marginTop: fleck.y,
          width: fleck.size,
          height: fleck.size * fleck.ratio,
          backgroundColor: fleck.colour,
        },
        style,
      ]}
      pointerEvents="none"
    />
  );
}

/** The sheet's one action. */
function ShareButton({ onPress }: { onPress?: () => void }) {
  const press = usePressFeedback(PRESS_FILL.white);

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel="Share to story"
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={onPress}
      pressRetentionOffset={16}
      style={[styles.share, press.style]}
    >
      <ShareStoryIcon size={22} />
      <Text style={styles.shareLabel}>Share to story</Text>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', gap: 8 },
  grabber: { width: 64, height: 6, borderRadius: 12, backgroundColor: '#D9D9D9' },
  sheet: {
    alignSelf: 'stretch',
    backgroundColor: '#F4F4F4',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 36,
    paddingHorizontal: PAD,
    gap: 49,
    // The rays run past the sheet's own bounds and must not show outside them.
    overflow: 'hidden',
  },

  rays: { position: 'absolute', alignItems: 'center' },
  /*
    Measured against the design rather than guessed.

    Each wedge's gradient is strongest at its point and fades over most of its
    length, so where the fan is placed decides how much of that fade lands on
    the sheet. Both were too far out: the top fan's bands died by y≈90 where the
    design carries them to y≈150, and the bottom fan was so low that only its
    weakest tail was on the sheet at all — which is why it looked like it was
    missing. The point sits just off each edge now, and the fade runs inward.
  */
  raysTop: { top: -90 },
  /*
    Further out than the top fan. Flipped, the wedges' points are at its bottom
    edge, and at -30 those points were *on* the sheet — which put the strongest
    part of the gradient across the lower half and turned the fan into a broad
    salmon mass under the button. The design keeps only the pale tail down here.
  */
  raysBottom: { bottom: -140 },

  body: { alignItems: 'center', gap: 21 },
  // Sized to the flame so the confetti can be positioned as fractions of it,
  // which is what keeps the burst around the flame at any screen width.
  flameWrap: { width: FLAME, height: FLAME, alignItems: 'center', justifyContent: 'center' },
  /*
    Centred on the flame and zero-sized: every fleck hangs off the one point it
    was thrown from. It has to overflow — the pieces travel well past the
    flame's own box — and the sheet's `overflow: hidden` is what finally clips
    them.
  */
  confetti: {
    position: 'absolute',
    left: '50%',
    top: '46%',
    width: 0,
    height: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fleck: { position: 'absolute', borderRadius: 1 },

  words: { alignItems: 'center', gap: 8 },
  title: { ...type(28, FONTS.semibold, 38), color: '#121212', textAlign: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  faces: { flexDirection: 'row', alignItems: 'flex-end' },
  face: { width: 24, height: 24, borderRadius: 12 },
  faceBack: { marginRight: -11 },
  blurb: { ...type(16, FONTS.medium, 22), color: '#585858', textAlign: 'center' },

  share: {
    height: 48,
    borderRadius: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    alignSelf: 'stretch',
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 0.5,
    elevation: 1,
  },
  shareLabel: { ...type(16, FONTS.medium), color: '#121212' },
});
