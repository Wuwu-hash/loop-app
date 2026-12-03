/**
 * The rhythm of the onboarding entrance: one sweep down the screen, from the
 * first card to the legal line under the buttons.
 *
 * These live together rather than beside the components they drive because they
 * are only meaningful relative to each other — a card stagger that reads well
 * against a 620ms pop reads as a stutter against a 300ms one. The dev timing
 * panel edits this shape live; see `src/dev/TimingPanel.tsx`.
 */
export type OnboardingTiming = {
  /** Beat before the first card pops, so the screen is settled when it starts. */
  leadInMs: number;
  /** Gap between each card's pop. */
  cardStaggerMs: number;
  /** How long one card takes to settle. */
  cardPopMs: number;
  /**
   * The spring's damping ratio. Just under 1 lets the card pass its final size
   * once and come back — that single overshoot is what reads as "pop" rather
   * than "grow". Toward 1 calms it; toward 0.5 adds bounce.
   */
  cardBounce: number;
  /** The headline's slide-and-sharpen. */
  headlineMs: number;
  /** How long one button takes to rise and fade in. */
  buttonMs: number;
  /** Gap between each button in the cascade. */
  buttonStaggerMs: number;
};

export const ONBOARDING_TIMING: OnboardingTiming = {
  leadInMs: 30,
  cardStaggerMs: 50,
  cardPopMs: 500,
  cardBounce: 0.98,
  headlineMs: 190,
  buttonMs: 480,
  buttonStaggerMs: 25,
};

/** What each field in the dev timing panel may reach, and how finely it steps. */
export const TIMING_RANGES: Record<
  keyof OnboardingTiming,
  { label: string; min: number; max: number; step: number }
> = {
  leadInMs: { label: 'Lead-in', min: 0, max: 1200, step: 10 },
  cardStaggerMs: { label: 'Card gap', min: 0, max: 300, step: 5 },
  cardPopMs: { label: 'Card pop', min: 150, max: 1400, step: 10 },
  cardBounce: { label: 'Card bounce', min: 0.4, max: 1, step: 0.02 },
  headlineMs: { label: 'Headline', min: 150, max: 1600, step: 10 },
  buttonMs: { label: 'Button', min: 150, max: 1400, step: 10 },
  buttonStaggerMs: { label: 'Button gap', min: 0, max: 400, step: 5 },
};
