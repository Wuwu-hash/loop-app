import { Fragment, useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { FONTS, NO_TRACKING, type } from '../theme/typography';

/** The count's type, shared so every pill's number matches every other's. */
export const countStyle = {
  ...type(13, FONTS.medium),
  ...NO_TRACKING,
  color: '#121212',
} as const;

/** The count's line box. Fixed, so every layer of it stacks on one baseline. */
const LINE_H = 16;
/** How long a digit takes to change. Short — it is a digit, not an event. */
const FLIP_MS = 260;
/**
 * The out-of-focus copy of a digit, as four copies of the glyph offset around
 * where it belongs. Summed, their overlap is solid and their edges are not,
 * which at 13pt is a convincing enough blur.
 *
 * It is done this way because the two ways that ought to work do not: `filter:
 * [{ blur }]` is accepted and simply never reaches the screen, and a text
 * shadow cast at zero offset behind a transparent glyph draws nothing at all —
 * the digit vanishes rather than softening. Both were tried on device.
 */
const SMEAR = 1.1;
const SMEAR_AT = [
  [-SMEAR, -SMEAR],
  [SMEAR, -SMEAR],
  [-SMEAR, SMEAR],
  [SMEAR, SMEAR],
] as const;
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

/**
 * One face of a changing digit: the one leaving, or the one arriving.
 *
 * Both read the same curve, from opposite ends — `leaving` is the whole
 * difference between them. Written once rather than twice so a digit cannot
 * fade out on one schedule and back in on another.
 *
 * The digit is drawn twice, sharp and blurred, and the two are cross-faded
 * against each other. `filter` is fixed on the blurred copy rather than
 * animated: a blur radius inside `useAnimatedStyle` is dropped on the floor
 * here — it renders, but never actually blurs — so the radius is a constant
 * and only opacity moves, which is the one thing that is reliably animatable.
 *
 * Its share of the face grows as the face fades:
 *
 *     sharp = (1 - p)²        blurred = (1 - p)p
 *
 * which sum to `1 - p`. So the face's total ink is the plain fade it would have
 * had, and all the blur does is take that ink over as the digit leaves — it
 * softens on the way out rather than dimming and softening twice over.
 */
function Face({
  t,
  leaving,
  blurred,
  text,
  place,
  tint,
}: {
  t: SharedValue<number>;
  leaving: boolean;
  blurred: boolean;
  text: string;
  place: ViewStyle;
  tint: TextStyle | null;
}) {
  /** 0 settled and sharp, 1 gone and out of focus. */
  const sharp = useAnimatedStyle(() => {
    const p = leaving ? t.get() : 1 - t.get();
    return { opacity: (1 - p) * (blurred ? 1 - p : 1) };
  });
  const soft = useAnimatedStyle(() => {
    const p = leaving ? t.get() : 1 - t.get();
    return { opacity: blurred ? (1 - p) * p : 0 };
  });

  return (
    <>
      <Animated.View style={[styles.face, place, sharp]} pointerEvents="none">
        <Text style={[styles.digit, tint]}>{text}</Text>
      </Animated.View>
      <Animated.View style={[styles.face, place, soft]} pointerEvents="none">
        {SMEAR_AT.map(([dx, dy], i) => (
          <Text
            key={i}
            style={[
              styles.digit,
              styles.soft,
              tint,
              { transform: [{ translateX: dx }, { translateY: dy }] },
            ]}
          >
            {text}
          </Text>
        ))}
      </Animated.View>
    </>
  );
}

/**
 * A counter that changes only the digits that actually changed.
 *
 * 90 → 91 moves the 0 and leaves the 9 alone: an unchanged digit is not a
 * layer at all here, just one plain glyph with nothing animating over or under
 * it. Only when the number gains or loses a digit — 99 → 100 — does the whole
 * count change together, because at that point every column has moved and
 * pretending otherwise would animate each digit into the wrong neighbour.
 *
 * The change itself is a blur and a fade: the old digit softens as it goes, the
 * new one sharpens as it arrives. No roll, no bounce, nothing travelling.
 *
 * Figures are tabular, so one digit's advance describes them all — which is
 * what lets the digits be placed by column, and what keeps a count changing
 * from nudging the pills beside it along. The one width that does change,
 * gaining a digit, is animated rather than jumped for the same reason.
 */
export function CountFlip({ value, color }: { value: number; color?: string }) {
  const reduced = useReducedMotion();
  /** What the two layers draw: the number being left, and the one arriving. */
  const [pair, setPair] = useState({ from: value, to: value });
  /** One digit's advance, measured once. */
  const [digitW, setDigitW] = useState(0);
  /** 0 → 1 across one change. Starts settled, so the first render does not move. */
  const t = useSharedValue(1);
  /** The box's width, which only moves when the count gains or loses a digit. */
  const w = useSharedValue(0);

  const from = String(pair.from);
  const to = String(pair.to);
  /**
   * The count takes the icon's colour rather than keeping its own, so a liked
   * pill reads as one object gone red and not as a red icon beside a black
   * number. It switches on the tap, like the icon does — the digits crossfade
   * inside the new colour rather than crossfading the colour as well.
   */
  const tint = color ? { color } : null;

  /**
   * Back to one plain number once the change is over.
   *
   * Without this a counter that has ever changed keeps both its faces mounted
   * for good, the old one merely invisible — five text nodes per changed digit
   * sitting in every card of the feed. Settling returns it to exactly what it
   * looks like: static text.
   */
  const settle = useCallback((settled: number) => setPair({ from: settled, to: settled }), []);

  useEffect(() => {
    if (value === pair.to) return;
    // Deliberately not inside a `setPair` updater: React runs updaters in the
    // render phase, and a shared value written there is the one thing
    // Reanimated warns about. In the effect body it lands after the commit.
    t.set(0);
    t.set(
      withTiming(1, { duration: FLIP_MS, easing: EASE_OUT }, (done) => {
        'worklet';
        // Only a change that ran to the end settles. One that was interrupted
        // has already been replaced, and must not pull the rug from under it.
        if (done) runOnJS(settle)(value);
      }),
    );
    setPair({ from: pair.to, to: value });
  }, [value, pair.to, settle, t]);

  useEffect(() => {
    if (!digitW) return;
    const target = digitW * to.length;
    // The first width is where the counter starts, not somewhere it grows to.
    if (w.get() === 0) w.set(target);
    else w.set(withTiming(target, { duration: FLIP_MS, easing: EASE_OUT }));
  }, [digitW, to.length, w]);

  const box = useAnimatedStyle(() => ({ width: w.get() }));

  // Until a digit has been measured there is no column to place anything in, so
  // the count is drawn as plain text and measures itself. Tabular figures make
  // that identical to the laid-out version, so the swap on the first layout
  // pass is invisible.
  if (!digitW) {
    return (
      <View style={styles.box}>
        <Text
          style={[styles.digit, tint]}
          onLayout={(e) => setDigitW(e.nativeEvent.layout.width / to.length)}
        >
          {to}
        </Text>
      </View>
    );
  }

  return (
    <Animated.View style={[styles.box, box]}>
      {from.length === to.length ? (
        to.split('').map((digit, i) => {
          const was = from[i];
          const column = { left: i * digitW, width: digitW };

          if (was === digit) {
            return (
              <Text key={i} style={[styles.digit, styles.still, tint, column]}>
                {digit}
              </Text>
            );
          }

          return (
            <Fragment key={i}>
              <Face t={t} leaving blurred={!reduced} text={was} place={column} tint={tint} />
              <Face
                t={t}
                leaving={false}
                blurred={!reduced}
                text={digit}
                place={column}
                tint={tint}
              />
            </Fragment>
          );
        })
      ) : (
        <>
          <Face t={t} leaving blurred={!reduced} text={from} place={styles.whole} tint={tint} />
          <Face
            t={t}
            leaving={false}
            blurred={!reduced}
            text={to}
            place={styles.whole}
            tint={tint}
          />
        </>
      )}
    </Animated.View>
  );
}

/**
 * The gap the chip puts between its icon and its number — `chipStyle`'s own,
 * restated here because the padding below is worked out from it and this module
 * cannot import from `ActionPill` without the two requiring each other.
 */
const CHIP_GAP = 5;

/**
 * A digit's advance, once anything has measured one. Module-level on purpose:
 * every chip in the app sets its count in the same face at the same size, so
 * the first one to measure answers for all of them and the rest are free.
 */
let measured = 0;
/** Close enough to the real advance that the first frame does not visibly move. */
const GUESS = 7.5;

/**
 * How much wider than its padding a chip with no number has to be, each side,
 * to come out the same width as a chip that has one — and to keep its icon in
 * the middle while it does.
 *
 * A chip is 10 + icon + 5 + digit + 10 across. Take the digit away and the
 * chip must still measure that, with the icon centred, so each side carries
 * half of what the number and its gap would have taken.
 *
 * The digit is measured rather than written down: it is a figure in whatever
 * face and size the count is set in, and a constant here would be a second
 * place to remember when either changes. The probe is absolutely positioned,
 * so it measures itself without taking any room of its own.
 */
export function useChipRoom(bare: boolean) {
  const [room, setRoom] = useState(measured || GUESS);

  const probe =
    bare && !measured ? (
      <Text
        style={[styles.digit, styles.probe]}
        accessibilityElementsHidden
        importantForAccessibility="no"
        onLayout={(e) => {
          measured = (CHIP_GAP + e.nativeEvent.layout.width) / 2;
          setRoom(measured);
        }}
      >
        0
      </Text>
    ) : null;

  return { room: bare ? room : 0, probe };
}

const styles = StyleSheet.create({
  box: { height: LINE_H },
  // Out of the flow entirely: it is there to be measured, not to be seen or to
  // take up room.
  probe: { position: 'absolute', opacity: 0 },
  // Tabular figures: without them one digit changing changes the count's width,
  // which nudges every pill to the right of it along.
  digit: {
    ...countStyle,
    lineHeight: LINE_H,
    fontVariant: ['tabular-nums'] as const,
  },
  still: { position: 'absolute', top: 0, textAlign: 'center' },
  face: { position: 'absolute', top: 0, alignItems: 'center' },
  /*
    One of the four copies that together stand in for a blur. Each is faint on
    its own; where they overlap they build back up to the digit's own weight.
  */
  soft: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    textAlign: 'center',
    opacity: 0.5,
  },
  whole: { left: 0, right: 0 },
});
