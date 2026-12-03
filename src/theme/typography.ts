import type { TextStyle } from 'react-native';

/**
 * Inter Display. Registered under these exact names in App.tsx — React Native
 * matches `fontFamily` against the file's PostScript name, so weight is chosen
 * by picking a family here, not with `fontWeight`.
 */
export const FONTS = {
  regular: 'InterDisplay-Regular',
  medium: 'InterDisplay-Medium',
  semibold: 'InterDisplay-SemiBold',
  bold: 'InterDisplay-Bold',
} as const;

/**
 * Tracking. Every text node in the Figma file tracks at -2% of its own size —
 * -0.6 at 30, -0.4 at 20, -0.32 at 16, -0.28 at 14 — so it is derived from the
 * size rather than listed per style, and no call site needs to restate it.
 */
export const TRACKING_RATIO = -0.02;

export function tracking(size: number): number {
  return size * TRACKING_RATIO;
}

/**
 * The home feed opts out of tracking entirely — spread it after a `type(...)`
 * to reset the letter spacing that call just derived. It is a separate spread
 * rather than an argument so the exception stays visible at the call site, and
 * so the onboarding and setup screens keep the file's -2% untouched.
 */
export const NO_TRACKING = { letterSpacing: 0 } as const;

/** Build a text style so size and tracking can never drift apart. */
export function type(
  size: number,
  family: (typeof FONTS)[keyof typeof FONTS] = FONTS.regular,
  lineHeight?: number,
): TextStyle {
  return {
    fontFamily: family,
    fontSize: size,
    letterSpacing: tracking(size),
    ...(lineHeight ? { lineHeight } : null),
  };
}
