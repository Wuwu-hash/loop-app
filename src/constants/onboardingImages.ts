/**
 * The onboarding photo collage, from Figma node 1370:17342.
 *
 * These are the RAW photos, exactly as Figma stores them — untilted, unclipped,
 * no border. The card look is built in code so it matches the design node
 * property for property: a 3px #dbdbdb border, 20px radius, a
 * 0/1/1 rgba(0,0,0,0.16) drop shadow, and the card's own rotation.
 *
 * (The older `Onboarding images/` exports bake in the tilt and corners but NOT
 * the border or shadow, which is why they are not used here.)
 *
 * All geometry is in the design's own 390x844 frame: `cx`/`cy` are the card's
 * centre, `width`/`height` its unrotated size, `rotate` its angle in degrees.
 * Array order is paint order — later cards sit on top.
 */

export const DESIGN_WIDTH = 390;

/** Card chrome, in design units. Scaled with the rest of the frame. */
export const CARD_RADIUS = 20;
export const CARD_BORDER = 3;
export const CARD_BORDER_COLOR = '#DBDBDB';

export type OnboardingCard = {
  source: number;
  cx: number;
  cy: number;
  width: number;
  height: number;
  rotate: number;
};

export const ONBOARDING_CARDS: OnboardingCard[] = [
  { source: require('../../assets/figma-exports/Onboarding cards/frame-9.jpg'),  cx: 49.602,  cy: 47.613,  width: 157.995, height: 180.566, rotate: -12.94 },
  { source: require('../../assets/figma-exports/Onboarding cards/frame-11.jpg'), cx: 187,     cy: 25,      width: 140,     height: 160,     rotate: 0 },
  { source: require('../../assets/figma-exports/Onboarding cards/frame-13.jpg'), cx: 24.124,  cy: 219.688, width: 140,     height: 160,     rotate: -7.73 },
  { source: require('../../assets/figma-exports/Onboarding cards/frame-14.jpg'), cx: 164.034, cy: 191.194, width: 166.575, height: 190.371, rotate: -9.92 },
  { source: require('../../assets/figma-exports/Onboarding cards/frame-15.jpg'), cx: 313.809, cy: 210.499, width: 162.739, height: 185.988, rotate: 7.75 },
  { source: require('../../assets/figma-exports/Onboarding cards/frame-17.jpg'), cx: 54.219,  cy: 353.176, width: 140,     height: 160,     rotate: -20.09 },
  { source: require('../../assets/figma-exports/Onboarding cards/frame-18.jpg'), cx: 183.912, cy: 331.945, width: 140,     height: 160,     rotate: 0.78 },
  { source: require('../../assets/figma-exports/Onboarding cards/frame-19.jpg'), cx: 330.272, cy: 352.400, width: 159.649, height: 182.456, rotate: 15.48 },
  { source: require('../../assets/figma-exports/Onboarding cards/frame-10.jpg'), cx: 331.801, cy: 41.948,  width: 181.731, height: 207.692, rotate: 15.12 },
];

/** How far the collage reaches down the frame, in design units. */
export const COLLAGE_HEIGHT = 462;

/**
 * Stagger order: the collage fills in the way the screen is read, top-left to
 * bottom-right, so the whole entrance sweeps in one direction and the headline
 * and buttons below simply continue it.
 *
 * Ordering outward from the centre — which this used to do — puts every card at
 * an unpredictable distance from the last, so the eye jumps around the frame
 * instead of following a sweep. That is what read as "not smooth": the cards
 * never dropped a frame, they just arrived in no legible order.
 *
 * The x weight is what tilts the sweep into a diagonal rather than banding it
 * into strict rows. Derived from geometry, so moving a card re-orders it.
 */
const X_WEIGHT = 0.4;

export const POP_ORDER: number[] = ONBOARDING_CARDS.map((_, i) => i).sort((a, b) => {
  const reading = (c: OnboardingCard) => c.cy + c.cx * X_WEIGHT;
  return reading(ONBOARDING_CARDS[a]) - reading(ONBOARDING_CARDS[b]);
});
