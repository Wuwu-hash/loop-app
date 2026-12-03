import { useCallback, useMemo, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

/** The emoji the reply bar offers, as exported from Figma node 1832:25689. */
export const STORY_EMOJI = [
  require('../../assets/feed/story/emoji-joy.png'),
  require('../../assets/feed/story/emoji-scream.png'),
  require('../../assets/feed/story/emoji-party.png'),
];

/* ── The shape of the burst ─────────────────────────────────────────────── */

/** The one in the middle. Large enough to be the thing on screen for a moment,
    still well short of the width of a phone — this plays over a story somebody
    is in the middle of watching. */
const HERO = 124;
/**
 * How many pieces it comes apart into. Enough to read as a scatter rather than
 * a handful, few enough that fourteen images entering and leaving inside three
 * quarters of a second never becomes the frame's problem.
 */
const PIECES = 14;

/**
 * The whole thing, end to end. Short on purpose: this fires in the middle of a
 * story that is still being read, so it has to be over before it is in the way.
 * Under "reduce motion" the hero appears and goes without ever coming apart.
 */
const BURST_MS = 1600;
const REDUCED_MS = 420;

/* The beats, as fractions of `BURST_MS`. They are phases of one timeline rather
   than a chain of animations, so an emoji tapped mid-burst restarts cleanly
   instead of landing in the middle of somebody else's sequence. */
/** Up to full size — ~110ms, fast enough to feel like a response to the tap. */
const POP_END = 0.07;
/**
 * The hold. The emoji arrives and is simply *there* for a beat before anything
 * else happens to it — which is the whole difference between a reaction the
 * reader sees and one they only catch the end of. ~160ms.
 */
const HOLD_END = 0.17;
/** The shake, ~370ms of it. */
const SHAKE_END = 0.4;
/** The hero coming apart, and the pieces leaving it. */
const BREAK_END = 0.48;
/**
 * Everything is finished and gone by here, with room to spare before the
 * timeline ends. Nothing is allowed to still be fading at `t = 1` — see the
 * note on a piece's own clock below.
 */
const ALL_DONE = 0.94;

/**
 * The shake: four cycles, decaying, in degrees and points.
 *
 * Twice the swing it had. At 7° over three cycles this read as a jitter — the
 * kind of wobble that looks like a rendering fault rather than a thing being
 * shaken. Twelve degrees with six points of travel is unmistakably deliberate,
 * and the decay keeps it from tipping into a cartoon rattle: it is strongest on
 * the first swing and has damped itself out by the time the break begins.
 */
const SHAKE_CYCLES = 4;
const SHAKE_DEG = 12;
const SHAKE_PT = 6;

/** How far a piece travels, before its own variation. */
const SPREAD_MIN = 108;
const SPREAD_MAX = 232;
/** A piece's size, as a fraction of the hero. */
const PIECE_MIN = 0.26;
const PIECE_MAX = 0.48;
/** The drift downward over the flight, so the scatter falls away rather than
    hanging in a ring. Small — this is a hint of weight, not a physics sim. */
const SETTLE = 34;

type Shard = {
  dx: number;
  dy: number;
  size: number;
  spin: number;
  delay: number;
  /**
   * How much of the room left for it this piece actually uses, 0→1. Not a
   * duration: the clock it drives is scaled to the time remaining before
   * `ALL_DONE`, so a piece that sets off late is given a shorter flight rather
   * than one that runs past the end of the timeline.
   */
  life: number;
};

/**
 * One burst's worth of pieces.
 *
 * Every piece is given its own angle, distance, size, spin and head start, and
 * a fresh set is drawn for each tap. That is the whole difference between a
 * burst and a starburst: a ring of evenly spaced, identically sized copies
 * reads as a graphic, where the same fourteen images with a few points of
 * variation each read as one thing breaking apart.
 *
 * The angles are spaced evenly and then jittered rather than drawn at random.
 * Fourteen independent random angles clump — three pieces overlap on one side
 * and the other side is empty — which looks like a mistake rather than chance.
 */
function spray(): Shard[] {
  const rand = (a: number, b: number) => a + Math.random() * (b - a);

  return Array.from({ length: PIECES }, (_, i) => {
    // Evenly spaced, then nudged by up to half a slot either way. The upward
    // bias is a quarter turn back, so the scatter opens above the middle and
    // has somewhere to fall to.
    const slot = (Math.PI * 2) / PIECES;
    const angle = -Math.PI / 2 + i * slot + rand(-slot / 2, slot / 2);
    const distance = rand(SPREAD_MIN, SPREAD_MAX);

    return {
      dx: Math.cos(angle) * distance,
      dy: Math.sin(angle) * distance,
      size: HERO * rand(PIECE_MIN, PIECE_MAX),
      spin: rand(-130, 130),
      delay: rand(0, 0.08),
      life: rand(0.84, 1),
    };
  });
}

/** Eased out by hand: `t` runs linearly so each phase can carry its own curve. */
function easeOut(u: number) {
  'worklet';
  return 1 - (1 - u) * (1 - u) * (1 - u);
}

/**
 * The state of the burst, owned by whoever draws the reply bar.
 *
 * `fire` is called straight from the tap and returns immediately — the
 * reaction itself registers on that same call, so nothing the reader has
 * chosen is waiting on an animation to finish.
 */
export function useEmojiBurst() {
  const reduced = useReducedMotion();
  /** 0 → 1 across the whole burst, linearly. Nothing else drives any of it. */
  const t = useSharedValue(0);
  /**
   * Which emoji, and a fresh spray for it. One render per tap — a discrete
   * thing the reader did, not a per-frame cost — and then React is out of it
   * for the rest of the burst.
   */
  const [shot, setShot] = useState<{ emoji: number; pieces: Shard[] } | null>(null);

  /**
   * Taking the pieces back out of the tree once the burst is over.
   *
   * The timing above already brings every piece to opacity 0 well before the
   * end, so this is the second of two guarantees rather than the only one — but
   * it is the one that cannot be got wrong by a future edit to the curves. Once
   * this has run there is nothing left to linger: no particle, no faint copy,
   * no transparent layer over the story, because the views are gone.
   */
  const clear = useCallback(() => setShot(null), []);

  const fire = useCallback(
    (emoji: number) => {
      setShot({ emoji, pieces: spray() });
      t.set(0);
      t.set(
        withTiming(
          1,
          {
            duration: reduced ? REDUCED_MS : BURST_MS,
            easing: Easing.linear,
          },
          (finished) => {
            'worklet';
            // Only a burst that ran to the end clears up after itself. A tap
            // that interrupts this one cancels it — and that callback must not
            // pull the pieces out from under the burst that replaced it.
            if (finished) runOnJS(clear)();
          },
        ),
      );
    },
    [clear, reduced, t],
  );

  return { t, shot, fire };
}

/**
 * The reaction, played over the story: the tapped emoji appears in the middle,
 * shivers, and comes apart into small copies of itself that spread and fade.
 *
 * It is mounted for the life of the viewer and sits at zero opacity between
 * bursts rather than being mounted per tap. Fifteen images arriving in the tree
 * at the instant the animation is meant to start is the one way to make a 120ms
 * pop late; the pieces are already laid out, and `t` only moves them.
 *
 * Never takes a touch — the story underneath stays tappable throughout.
 */
export function EmojiBurst({
  t,
  shot,
}: {
  t: SharedValue<number>;
  shot: { emoji: number; pieces: Shard[] } | null;
}) {
  const reduced = useReducedMotion();
  const source = shot ? STORY_EMOJI[shot.emoji] : STORY_EMOJI[0];

  /**
   * The one in the middle: up to size, a shiver, then gone as the pieces leave.
   *
   * The shake is a decaying sine rather than a chain of keyframes, which is
   * what keeps it reading as a shiver — it is strongest the instant the emoji
   * lands and has damped itself out by the time the break starts, so there is
   * no seam between the two.
   */
  const hero = useAnimatedStyle(() => {
    const p = t.get();

    if (reduced) {
      // No travel, no spin, no coming apart: it appears, holds, and goes.
      return {
        opacity: interpolate(p, [0, 0.2, 0.7, 1], [0, 1, 1, 0], Extrapolation.CLAMP),
        transform: [{ scale: 1 }],
      };
    }

    // Overshoots by a little on the way in, which is the only bounce in this —
    // it reads as the emoji arriving with some force behind the tap. It then
    // holds flat at 1 through the hold and the shake, so the shake is the only
    // thing moving, and only swells again as it comes apart.
    const scale = interpolate(
      p,
      [0, POP_END * 0.8, POP_END, SHAKE_END, BREAK_END],
      [0.35, 1.08, 1, 1, 1.34],
      Extrapolation.CLAMP,
    );

    // Nothing happens to it until the hold is over — that pause is the phase.
    const shake = interpolate(p, [HOLD_END, SHAKE_END], [0, 1], Extrapolation.CLAMP);
    // Full strength the moment it lands, nothing left by the end of the window.
    const decay = 1 - shake;
    const wave = Math.sin(shake * Math.PI * 2 * SHAKE_CYCLES) * decay;

    return {
      opacity: interpolate(
        p,
        [0, POP_END * 0.6, SHAKE_END, BREAK_END],
        [0, 1, 1, 0],
        Extrapolation.CLAMP,
      ),
      transform: [
        { translateX: wave * SHAKE_PT },
        { rotate: `${wave * SHAKE_DEG}deg` },
        { scale },
      ],
    };
  });

  return (
    <View style={styles.stage} pointerEvents="none">
      <Animated.Image source={source} style={[styles.hero, hero]} />

      {/* Drawn from the spray the tap produced. The count is fixed, so the
          views are stable across bursts and only their numbers change. */}
      {!reduced &&
        shot?.pieces.map((piece, i) => (
          <BurstPiece key={i} t={t} piece={piece} source={source} />
        ))}
    </View>
  );
}

/**
 * One piece of the burst.
 *
 * Its own component because `useAnimatedStyle` binds its result to a single
 * view — one style object handed to fourteen views only ever drives the last
 * of them.
 */
function BurstPiece({
  t,
  piece,
  source,
}: {
  t: SharedValue<number>;
  piece: Shard;
  source: number;
}) {
  const box = useMemo(
    () => ({ width: piece.size, height: piece.size, marginLeft: -piece.size / 2, marginTop: -piece.size / 2 }),
    [piece.size],
  );

  const style = useAnimatedStyle(() => {
    /**
     * The piece's own clock: it leaves as the hero breaks, a beat after its
     * neighbours, and is finished and gone before `ALL_DONE`.
     *
     * The span is measured against the room actually left rather than against a
     * fixed slice of the timeline, and that is the fix for a real bug: with a
     * fixed span, a piece that set off late ran past `t = 1`, its own clock
     * never reached the end of its fade, and it was left frozen on screen at
     * partial opacity until the next tap. Scaling to the room remaining means
     * every piece reaches opacity 0 with time to spare, however late it left.
     */
    const start = BREAK_END + piece.delay;
    const u = interpolate(
      t.get(),
      [start, start + (ALL_DONE - start) * piece.life],
      [0, 1],
      Extrapolation.CLAMP,
    );

    // Fast out of the middle, slowing as it goes — the way anything thrown
    // does, and the reason the scatter settles instead of stopping dead.
    const travel = easeOut(u);

    return {
      // Up fast, then held at full strength for most of the flight so the
      // pieces are actually travelling rather than dissolving as they go, and
      // only let go over the last third. Ends at a hard 0.
      opacity: interpolate(u, [0, 0.08, 0.66, 1], [0, 1, 1, 0], Extrapolation.CLAMP),
      transform: [
        { translateX: travel * piece.dx },
        // The drift is on the square of the flight, so it is nothing at the
        // start and only tells near the end.
        { translateY: travel * piece.dy + u * u * SETTLE },
        { rotate: `${travel * piece.spin}deg` },
        // Starts a touch small, since it is coming out of the middle of
        // something, and shrinks again as it fades.
        { scale: interpolate(u, [0, 0.2, 1], [0.6, 1, 0.78], Extrapolation.CLAMP) },
      ],
    };
  });

  return <Animated.Image source={source} style={[styles.piece, box, style]} />;
}

const styles = StyleSheet.create({
  // Everything hangs off the middle of the screen, so a piece's offsets are
  // read straight off its angle with nothing to correct for.
  stage: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Absolute so the hero and the pieces share one origin rather than being
  // laid out in a column. Sized explicitly: these are 72px exports RN reads as
  // 1x, so without both dimensions they lay themselves out at 72pt.
  hero: {
    position: 'absolute',
    width: HERO,
    height: HERO,
  },
  piece: { position: 'absolute' },
});
