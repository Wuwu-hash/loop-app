/**
 * Build-time only. Measures the flattened length of LOOP_PEN_PATH_D and
 * rewrites LOOP_PEN_PATH_LENGTH in src/constants/loopPenPath.ts.
 *
 * Run with:  node scripts/measurePath.js
 */

const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, '..', 'src', 'constants', 'loopPenPath.ts');
const SEGMENTS = 64;

const source = fs.readFileSync(FILE, 'utf8');

// Pull the concatenated string literals out of the LOOP_PEN_PATH_D declaration.
const decl = source.match(/LOOP_PEN_PATH_D\s*=([\s\S]*?);/);
if (!decl) throw new Error('LOOP_PEN_PATH_D not found');
const d = [...decl[1].matchAll(/'([^']*)'/g)].map((m) => m[1]).join('');

/** Parse an SVG path limited to the commands we author: M and C (absolute). */
function commands(dStr) {
  const tokens = dStr.match(/[MC][^MC]*/g) ?? [];
  return tokens.map((t) => ({
    type: t[0],
    nums: (t.slice(1).match(/-?\d*\.?\d+/g) ?? []).map(Number),
  }));
}

const cubicAt = (p0, p1, p2, p3, t) => {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
};

let total = 0;
let x = 0;
let y = 0;

for (const cmd of commands(d)) {
  if (cmd.type === 'M') {
    [x, y] = cmd.nums;
    continue;
  }
  // A C command may carry several chained curves.
  for (let i = 0; i + 5 < cmd.nums.length; i += 6) {
    const [x1, y1, x2, y2, ex, ey] = cmd.nums.slice(i, i + 6);
    let px = x;
    let py = y;
    for (let s = 1; s <= SEGMENTS; s++) {
      const t = s / SEGMENTS;
      const nx = cubicAt(x, x1, x2, ex, t);
      const ny = cubicAt(y, y1, y2, ey, t);
      total += Math.hypot(nx - px, ny - py);
      px = nx;
      py = ny;
    }
    x = ex;
    y = ey;
  }
}

const length = Math.ceil(total);
const updated = source.replace(
  /export const LOOP_PEN_PATH_LENGTH = \d+;/,
  `export const LOOP_PEN_PATH_LENGTH = ${length};`,
);
fs.writeFileSync(FILE, updated);

console.log(`✓ LOOP_PEN_PATH_LENGTH = ${length}`);
