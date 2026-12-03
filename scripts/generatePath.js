/**
 * Build-time only — never runs on device.
 *
 * Extracts the Pacifico letterform outline for the word "loop" and writes it to
 * src/constants/loopAnimation.ts as LOOP_PATH_D / LOOP_PATH_LENGTH, plus the
 * viewBox the <Svg> should use.
 *
 * Run with:  node scripts/generatePath.js
 */

const fs = require('fs');
const path = require('path');
const opentype = require('opentype.js');

const WORD = 'loop';
const FONT_SIZE = 120;
// Baseline origin. y is the baseline, so ascenders sit above it and the `p`
// descender drops below; the viewBox is computed from the real bounding box.
const ORIGIN_X = 0;
const ORIGIN_Y = 120;
// Breathing room around the glyphs so a fat mask stroke never clips at the edge.
const PADDING = 40;

const FONT_PATH = path.join(__dirname, '..', 'assets', 'fonts', 'Pacifico-Regular.ttf');
const OUT_PATH = path.join(__dirname, '..', 'src', 'constants', 'loopAnimation.ts');

// ---------------------------------------------------------------------------
// Path length, measured by flattening every curve into short line segments.
// (SVG's getTotalLength() is browser-only, so we do the same job here.)
// ---------------------------------------------------------------------------

const SEGMENTS_PER_CURVE = 64;

const lerp = (a, b, t) => a + (b - a) * t;

function cubicAt(p0, p1, p2, p3, t) {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}

function quadAt(p0, p1, p2, t) {
  const u = 1 - t;
  return u * u * p0 + 2 * u * t * p1 + t * t * p2;
}

/** Total length of an opentype.js Path, following its command list. */
function measure(otPath) {
  let total = 0;
  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;

  const line = (nx, ny) => {
    total += Math.hypot(nx - x, ny - y);
    x = nx;
    y = ny;
  };

  for (const cmd of otPath.commands) {
    switch (cmd.type) {
      case 'M':
        x = startX = cmd.x;
        y = startY = cmd.y;
        break;
      case 'L':
        line(cmd.x, cmd.y);
        break;
      case 'C': {
        const [x0, y0] = [x, y];
        for (let i = 1; i <= SEGMENTS_PER_CURVE; i++) {
          const t = i / SEGMENTS_PER_CURVE;
          line(
            cubicAt(x0, cmd.x1, cmd.x2, cmd.x, t),
            cubicAt(y0, cmd.y1, cmd.y2, cmd.y, t),
          );
        }
        break;
      }
      case 'Q': {
        const [x0, y0] = [x, y];
        for (let i = 1; i <= SEGMENTS_PER_CURVE; i++) {
          const t = i / SEGMENTS_PER_CURVE;
          line(quadAt(x0, cmd.x1, cmd.x, t), quadAt(y0, cmd.y1, cmd.y, t));
        }
        break;
      }
      case 'Z':
        line(startX, startY);
        break;
      default:
        break;
    }
  }

  return total;
}

// ---------------------------------------------------------------------------

const font = opentype.parse(
  fs.readFileSync(FONT_PATH).buffer.slice(0) /* ArrayBuffer copy */,
);

const otPath = font.getPath(WORD, ORIGIN_X, ORIGIN_Y, FONT_SIZE);
const d = otPath.toPathData(3);

if (d.includes('NaN')) {
  console.error('✗ opentype.js emitted NaN coordinates — the path is unusable.');
  process.exit(1);
}

const subpaths = otPath.commands.filter((c) => c.type === 'M').length;
const bb = otPath.getBoundingBox();

const viewBox = {
  x: Math.floor(bb.x1 - PADDING),
  y: Math.floor(bb.y1 - PADDING),
  width: Math.ceil(bb.x2 - bb.x1 + PADDING * 2),
  height: Math.ceil(bb.y2 - bb.y1 + PADDING * 2),
};

// Round up so the dash always fully covers the path before the draw starts.
const length = Math.ceil(measure(otPath));

// ---------------------------------------------------------------------------
// Split into one path per letter.
//
// react-native-svg's <ClipPath> always fills with the even-odd rule on iOS, and
// Pacifico's letters physically overlap where they join — even-odd cancels those
// overlaps into notches. Emitting each letter as its own <Path> inside the
// clip makes the letters union instead, while even-odd still cuts each letter's
// own counters correctly.
//
// A contour whose bounding box sits inside the current letter's first contour is
// a counter (the hole in an o, the p's bowl and tail); anything else starts a
// new letter.
// ---------------------------------------------------------------------------

function subpathBounds(cmds) {
  const xs = [];
  const ys = [];
  for (const c of cmds) {
    for (const k of ['x', 'x1', 'x2']) if (c[k] !== undefined) xs.push(c[k]);
    for (const k of ['y', 'y1', 'y2']) if (c[k] !== undefined) ys.push(c[k]);
  }
  return { x1: Math.min(...xs), x2: Math.max(...xs), y1: Math.min(...ys), y2: Math.max(...ys) };
}

const contours = [];
for (const cmd of otPath.commands) {
  if (cmd.type === 'M') contours.push([]);
  if (contours.length) contours[contours.length - 1].push(cmd);
}

const inside = (inner, outer) =>
  inner.x1 >= outer.x1 && inner.x2 <= outer.x2 && inner.y1 >= outer.y1 && inner.y2 <= outer.y2;

const letters = [];
for (const contour of contours) {
  const bounds = subpathBounds(contour);
  const current = letters[letters.length - 1];
  if (current && inside(bounds, current.bounds)) {
    current.contours.push(contour);
  } else {
    letters.push({ bounds, contours: [contour] });
  }
}

/** Re-serialise a group of contours into one `d` string. */
function toPathData(groups) {
  const p = new opentype.Path();
  p.commands = groups.flat();
  return p.toPathData(3);
}

const letterPaths = letters.map((l) => toPathData(l.contours));

const file = `/**
 * GENERATED by scripts/generatePath.js — do not edit by hand.
 * Re-run \`node scripts/generatePath.js\` after changing the word or font size.
 *
 * Word: "${WORD}"  ·  Font: Pacifico-Regular  ·  Font size: ${FONT_SIZE}
 * Subpaths (separate pen-down contours): ${subpaths}
 */

/** Pacifico glyph outline for "${WORD}", used ONLY as the reveal mask stroke. */
export const LOOP_PATH_D =
  '${d}';

/** Flattened length of LOOP_PATH_D, for strokeDasharray / strokeDashoffset. */
export const LOOP_PATH_LENGTH = ${length};

/**
 * The same outline split into one entry per letter (l, o, o, p).
 * Use these as separate <Path> children of a <ClipPath> — see the note in
 * scripts/generatePath.js about even-odd notching at the letter joins.
 */
export const LOOP_LETTER_PATHS = [
${letterPaths.map((p) => `  '${p}',`).join('\n')}
];

/** viewBox that fits the glyphs plus padding for a wide mask stroke. */
export const LOOP_VIEW_BOX = '${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}';

/** Baseline origin the glyphs were laid out from — reuse for the visible <Text>. */
export const LOOP_ORIGIN = { x: ${ORIGIN_X}, y: ${ORIGIN_Y} } as const;

/** Font size the path was generated at — the visible <Text> must match. */
export const LOOP_FONT_SIZE = ${FONT_SIZE};
`;

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
fs.writeFileSync(OUT_PATH, file);

console.log(`✓ wrote ${path.relative(process.cwd(), OUT_PATH)}`);
console.log(`  word          "${WORD}" @ ${FONT_SIZE}px`);
console.log(`  bounding box  x ${bb.x1.toFixed(1)}→${bb.x2.toFixed(1)}  y ${bb.y1.toFixed(1)}→${bb.y2.toFixed(1)}`);
console.log(`  viewBox       ${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`);
console.log(`  path length   ${length}`);
console.log(`  subpaths      ${subpaths}  ${subpaths > 1 ? '← see note below' : ''}`);

if (subpaths > 1) {
  console.log('');
  console.log('  NOTE: the path has more than one subpath. opentype.js returns the');
  console.log('  filled glyph OUTLINE (one contour per letter, plus one per counter');
  console.log('  such as the holes in "o" and "p") — not a single continuous');
  console.log('  handwriting centreline. The dash reveal still runs through them in');
  console.log('  order, so the word fills in left to right, but the pen traces each');
  console.log('  letter\'s perimeter rather than the stroke a hand would make.');
}
