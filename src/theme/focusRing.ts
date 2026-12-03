import type { ViewStyle } from 'react-native';
import {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type AnimatedStyle,
} from 'react-native-reanimated';

/**
 * The focused field: a 1pt #37876C stroke with a 3pt ring of the same green at
 * 8% spread outside it — Figma's `0 0 0 3px rgba(55,135,108,0.08)`.
 */
const FOCUS_STROKE = '#37876C';
const FOCUS_RING = 'rgba(55,135,108,0.08)';
/** An invalid field wears the same treatment in red, focused or not. */
const ERROR_STROKE = '#B3261E';
const ERROR_RING = 'rgba(179,38,30,0.08)';
/**
 * Both the stroke and the ring fade up from the same green at zero alpha rather
 * than from transparent black, so neither greys off as it comes and goes.
 */
const REST = 'rgba(55,135,108,0)';
/** How far the ring spreads outside the field. */
export const RING_SPREAD = 3;
/**
 * The caret, and the wash behind selected text. iOS tints both from
 * `selectionColor`, and its default is the system blue — the one colour in a
 * focused field that was not ours.
 */
export const CARET = FOCUS_STROKE;
const FOCUS_MS = 160;
const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);

export type FocusRing = {
  /** For the view sitting outside the field, where a box-shadow spread would. */
  ringStyle: AnimatedStyle<ViewStyle>;
  /** For the field's own 1pt border. */
  strokeStyle: AnimatedStyle<ViewStyle>;
  focus: () => void;
  blur: () => void;
};

/**
 * The green stroke and spread ring a field wears while it holds focus.
 *
 * Lifted out of `FormField` so the search tab's field can wear the same thing:
 * the treatment is what tells the reader a field is live, and a second field
 * that announced itself differently would read as a different kind of control.
 * Focusing never nudges the layout — the border is always 1pt and merely
 * transparent at rest, and the ring is a sibling rather than a shadow.
 */
export function useFocusRing(invalid = false): FocusRing {
  /** 0 = at rest, 1 = focused. Drives the stroke and the ring together. */
  const p = useSharedValue(0);
  const to = (v: number) => p.set(withTiming(v, { duration: FOCUS_MS, easing: EASE_OUT }));

  // An invalid field shows its ring whether or not it holds focus: the point is
  // to mark it while they look elsewhere for what went wrong.
  const ringStyle = useAnimatedStyle(() => ({
    backgroundColor: invalid ? ERROR_RING : interpolateColor(p.get(), [0, 1], [REST, FOCUS_RING]),
  }));
  const strokeStyle = useAnimatedStyle(() => ({
    borderColor: invalid ? ERROR_STROKE : interpolateColor(p.get(), [0, 1], [REST, FOCUS_STROKE]),
  }));

  return { ringStyle, strokeStyle, focus: () => to(1), blur: () => to(0) };
}
