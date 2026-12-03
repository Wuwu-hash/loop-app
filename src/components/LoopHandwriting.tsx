import { useEffect, useRef, useState } from 'react';
import { Animated, Easing } from 'react-native';
import Svg, { ClipPath, Defs, Path } from 'react-native-svg';

import { LOOP_LETTER_PATHS, LOOP_VIEW_BOX } from '../constants/loopAnimation';
import { LOOP_PEN_PATH_D, LOOP_PEN_PATH_LENGTH } from '../constants/loopPenPath';

/**
 * Width of the pen nib. It only has to be fat enough to reach the outer edges
 * of the letterforms as it travels — the glyph clip trims whatever spills over,
 * so erring wide is safe. Too thin and the letters arrive hollow in the middle,
 * and the thin strokes joining the letters get missed.
 */
const STROKE_WIDTH = 46;

const DURATION_MS = 2000;

type Props = {
  color?: string;
  /** Rendered width in pt. Height follows the generated viewBox's aspect. */
  width?: number;
  /** Delay before the pen starts, in ms. */
  delayMs?: number;
  /** Fires once the wordmark has finished being written. */
  onDone?: () => void;
};

/**
 * "loop" in Pacifico, written on by an invisible pen.
 *
 * Composition — inverted from the obvious approach, for reasons below:
 *   - the CLIP is the real Pacifico glyph outline, so it carries the exact
 *     letterforms including the counters in the o's and p;
 *   - the VISIBLE ink is a fat pen stroke travelling along the word's writing
 *     centreline, grown by retracting strokeDashoffset from full length to 0.
 *
 * Because the glyph is the clip, ink can only ever land inside a real Pacifico
 * letterform: the shape is exact at every frame and solid the moment it
 * appears. Nothing fades, and nothing is wiped rectangularly.
 *
 * Two react-native-svg behaviours on iOS forced this shape, both verified on
 * device — change them at your peril:
 *   1. <Mask> instead of <ClipPath> freezes the element it is applied to. The
 *      Animated driver kept streaming values but the masked path never
 *      re-rendered, so the reveal snapped from empty to finished.
 *   2. The obvious arrangement — glyph visible, masked by the dashed pen
 *      stroke — floods the counters of the o's and p with ink.
 *   3. A clip's children are merged into one path and filled even-odd, so the
 *      places where Pacifico's letters overlap cancel out and leave notches in
 *      the ink. Hence one clip per letter, and the pen stroke painted once per
 *      letter, which makes the overlaps union at paint time instead.
 *
 * Why plain RN Animated + state rather than Reanimated `animatedProps`:
 * react-native-svg does not re-render when a prop is driven off the UI thread,
 * so the reveal snapped to finished there too. Mirroring the value into React
 * state re-renders the <Svg> each frame. The tree is tiny, so this is cheap
 * enough for a one-shot splash animation.
 */
export function LoopHandwriting({ color = '#FFFFFF', width = 260, delayMs = 250, onDone }: Props) {
  const [, , vbWidth, vbHeight] = LOOP_VIEW_BOX.split(' ').map(Number);
  const height = (width * vbHeight) / vbWidth;

  const [dashOffset, setDashOffset] = useState(LOOP_PEN_PATH_LENGTH);
  const driver = useRef(new Animated.Value(LOOP_PEN_PATH_LENGTH)).current;

  useEffect(() => {
    const sub = driver.addListener(({ value }) => setDashOffset(value));

    driver.setValue(LOOP_PEN_PATH_LENGTH);
    const animation = Animated.timing(driver, {
      toValue: 0,
      duration: DURATION_MS,
      delay: delayMs,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start(({ finished }) => {
      if (finished) onDone?.();
    });

    return () => {
      animation.stop();
      driver.removeListener(sub);
    };
  }, [driver, delayMs, onDone]);

  return (
    <Svg width={width} height={height} viewBox={LOOP_VIEW_BOX}>
      <Defs>
        {/* One clip per letter, deliberately NOT combined into a single
            <ClipPath>: react-native-svg merges a clip's children into one path
            and fills it even-odd, so where Pacifico's letters overlap at the
            joins the overlap cancels and leaves a notch in the ink. */}
        {LOOP_LETTER_PATHS.map((d, i) => (
          <ClipPath key={i} id={`glyph-${i}`}>
            <Path d={d} />
          </ClipPath>
        ))}
      </Defs>

      {/* The same pen stroke painted once per letter, each clipped to that
          letter alone, so the overlaps union at paint time. */}
      {LOOP_LETTER_PATHS.map((_, i) => (
        <Path
          key={i}
          d={LOOP_PEN_PATH_D}
          stroke={color}
          fill="none"
          strokeWidth={STROKE_WIDTH}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={LOOP_PEN_PATH_LENGTH}
          strokeDashoffset={dashOffset}
          clipPath={`url(#glyph-${i})`}
        />
      ))}
    </Svg>
  );
}
