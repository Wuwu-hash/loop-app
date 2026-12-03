import { DISCOVER_LEFT, DISCOVER_RIGHT, type Discovery } from './search';

/**
 * The canvas behind a search carousel — Figma node 1832:28504.
 *
 * Three columns of 140, eight apart, each card twelve under the last: every
 * number here is read off the design's own frames rather than chosen. The
 * columns are ragged and do not line up, which is the whole look — so they are
 * kept as three independent strips rather than flattened into rows.
 */
export const COL_W = 140;
export const COL_GAP = 8;
export const ROW_GAP = 12;

/** The corner every card wears, and the ground showing between them. */
export const CARD_RADIUS = 12;
export const CANVAS_GROUND = '#FFFFFF';

/**
 * Card heights, column by column, off the design.
 *
 * Column one runs 905 tall, two 869, three 857 — they are deliberately
 * different lengths, and that is what keeps the three from ever repeating in
 * step with one another as the canvas wraps.
 */
const HEIGHTS: readonly number[][] = [
  [169, 130, 174, 192, 192],
  [130, 224, 119, 174, 174],
  [226, 157, 119, 155, 152],
];

/**
 * What fills them.
 *
 * The search grid's own tiles, which already carry a handle, a body and a
 * picture — so a card here opens a real post through `postFor` rather than
 * needing a second set of content written for it. There are twelve and the
 * design draws fifteen slots, so three come round again; on a canvas that
 * repeats anyway, that is not a thing the reader can notice.
 */
const POOL: Discovery[] = [...DISCOVER_LEFT, ...DISCOVER_RIGHT];

export type CanvasCard = {
  /** Unique across the whole canvas, so repeats are still distinct views. */
  key: string;
  item: Discovery;
  y: number;
  height: number;
};

export type CanvasColumn = {
  x: number;
  /**
   * How tall this column is before it comes round again — its own height plus
   * one gap, so the wrap is spaced exactly like every other join in it.
   */
  period: number;
  cards: CanvasCard[];
};

/** The three strips, laid out once. The canvas repeats this, it does not extend it. */
export const CANVAS_COLUMNS: CanvasColumn[] = HEIGHTS.map((heights, col) => {
  let y = 0;
  const cards = heights.map((height, row) => {
    const card: CanvasCard = {
      key: `c${col}-${row}`,
      item: POOL[(col * heights.length + row) % POOL.length],
      y,
      height,
    };
    y += height + ROW_GAP;
    return card;
  });

  return { x: col * (COL_W + COL_GAP), period: y, cards };
});

/**
 * How wide the whole set is before it comes round again: the three columns and
 * a gap after the last, so the seam between one copy and the next is the same
 * eight points as the seams inside it.
 */
export const CANVAS_W = CANVAS_COLUMNS.length * (COL_W + COL_GAP);
