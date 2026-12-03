import type { Stage } from '../../App';

/**
 * Which screen a launch or a reload lands on.
 *
 * 'home' while the feed and the search tab are being built, so a save does not
 * cost a walk through onboarding, the email sheet and three setup screens
 * every time. Nothing about that journey has been removed or disconnected —
 * set this to 'onboarding' and the whole flow runs as it always did, handing
 * off to the feed at the end.
 */
export const START_AT: Stage = 'onboarding';

/**
 * Flip this to true and the streak celebration comes up over the first
 * conversation you open, whatever its streak stands at.
 *
 * The feature does not need it — a conversation whose mock streak has reached
 * `STREAK_MILESTONE` celebrates on its own, and two of them are set there, so
 * opening @munnaa is the demonstration. This is for showing the screen without
 * having to remember which chat that is.
 */
export const CELEBRATE_STREAK = false;

/**
 * Flip this to true, save, and the onboarding collage becomes draggable on the
 * device: drag a card to move it, use the toolbar to tilt and resize it, then
 * tap LOG to print a paste-ready `ONBOARDING_CARDS` array to the Metro console.
 *
 * Paste that over the array in `src/constants/onboardingImages.ts` and flip this
 * back to false. Nothing here ships — the editor is only ever mounted when this
 * is true, and `__DEV__` gates it as well.
 */
export const EDIT_COLLAGE = false;

/**
 * Flip this to true and the onboarding entrance goes on sliders: one per beat,
 * REPLAY to watch the change, LOG to print the values back out. Paste that over
 * `ONBOARDING_TIMING` in `src/constants/onboardingTiming.ts`.
 */
export const TUNE_TIMING = false;

/**
 * The card image names, in the same order as `ONBOARDING_CARDS`. A `require` is
 * an opaque number at runtime, so the editor cannot recover the path it came
 * from — it has to be told. Keep this in step with the array if cards are added
 * or reordered; the editor checks the lengths match and says so if they drift.
 */
export const CARD_SOURCE_NAMES = [
  'frame-9.jpg',
  'frame-11.jpg',
  'frame-13.jpg',
  'frame-14.jpg',
  'frame-15.jpg',
  'frame-17.jpg',
  'frame-18.jpg',
  'frame-19.jpg',
  'frame-10.jpg',
];
