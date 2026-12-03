import { StyleSheet, Text } from 'react-native';

import { FONTS, NO_TRACKING, type } from '../theme/typography';

/**
 * The dot between a handle and a timestamp — Figma nodes 1832:25744 and
 * 1832:25917.
 *
 * Its own element rather than a character glued to the time, so the space
 * either side of it is set by the row's `gap` and stays the same whichever
 * side has words in it: a handle with a relation after it, or a bare one.
 */
export function Bullet() {
  return (
    <Text style={styles.dot} accessibilityElementsHidden importantForAccessibility="no">
      •
    </Text>
  );
}

/** What sits either side of it. Rows that hold a bullet use this as their gap. */
export const BULLET_GAP = 5;

const styles = StyleSheet.create({
  dot: { ...type(12, FONTS.medium), ...NO_TRACKING, color: '#6F6F6F' },
});
