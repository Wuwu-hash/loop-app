/**
 * Hand-authored pen centreline for the Pacifico word "loop".
 *
 * WHY THIS EXISTS
 * ---------------
 * `scripts/generatePath.js` extracts the real Pacifico OUTLINE (LOOP_PATH_D),
 * but that path is 9 separate closed contours — one per letter plus one per
 * counter. SVG restarts `stroke-dasharray` at every subpath, so a dash reveal
 * over it uncovers all nine contours at the same time: the whole word crumbles
 * into view at once instead of being written. (Verified on device.)
 *
 * This path is the alternative: ONE continuous stroke that travels through the
 * word the way a hand would — up and round the `l` loop, round each `o`, then
 * the `p` bowl and its looped descender. It is never drawn; it is only ever the
 * mask that uncovers the real Pacifico <Text> underneath, so it does not have to
 * be a perfect skeleton — it just has to pass through every part of every glyph
 * in writing order, with a nib fat enough to cover the strokes.
 *
 * COORDINATE SPACE
 * ----------------
 * Same space as LOOP_PATH_D: Pacifico "loop" at font size 120, baseline y = 120.
 * Anchors were taken from the real glyph contours:
 *   l  outer x 7→55   y 7→121    loop counter x 21→40  y 19→82
 *   o  outer x 43→109 y 64→121   counter      x 58→77  y 77→108
 *   o  outer x 97→163 y 64→121   counter      x 112→131 y 77→108
 *   p  outer x 133→221 y 63→175  bowl counter x 170→186 y 76→109
 *                                tail counter x 144→155 y 114→163
 */

export const LOOP_PEN_PATH_D =
  // `l` — up the left of the ascender loop, over the top, down the right.
  'M36 120 C20 104 12 78 16 54 C20 28 28 12 34 12 C44 12 50 32 47 55 ' +
  'C44 82 44 100 44 108 C44 116 50 120 58 116 ' +
  // into the first `o`, anticlockwise from the left shoulder.
  'C56 108 50 94 54 84 C60 70 68 66 78 68 C94 70 102 80 100 94 ' +
  'C98 110 88 118 76 116 C64 114 56 106 58 98 ' +
  // connector into the second `o`, then round it the same way.
  'C68 114 94 120 106 104 C104 92 110 72 130 68 C148 66 156 82 154 94 ' +
  'C152 110 142 118 130 116 C118 114 110 106 112 98 ' +
  // connector up into the `p` stem, then round the bowl.
  'C124 116 142 112 148 92 C152 74 164 66 178 68 C194 70 198 82 196 94 ' +
  'C194 108 184 116 172 112 C160 108 154 100 152 94 ' +
  // down into the looped descender and out along the tail.
  'C154 112 160 124 158 140 C156 158 150 170 144 168 ' +
  'C138 166 137 148 141 132 C144 120 148 110 150 100';

/**
 * Flattened length of LOOP_PEN_PATH_D.
 * Regenerate with `node scripts/measurePath.js` after editing the path.
 */
export const LOOP_PEN_PATH_LENGTH = 963;
