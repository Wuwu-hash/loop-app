import { useCallback, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';

import { CHIP_ICON, CHIP_PAD_H, chipStyle } from './ActionPill';
import { CountFlip, useChipRoom } from './CountFlip';
import { RefreshIcon } from './icons/RefreshIcon';
import { useGrow } from '../theme/grow';
import { PRESS_FILL, usePressFeedback } from '../theme/press';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** The app's green, worn by a post you have put your name to. */
export const REPOSTED = '#37876C';

/**
 * The repost pill — the chip every other action wears, with a state.
 *
 * Its own component rather than an `ActionPill` with props, for the reason
 * `LikePill` is: the count has to move with the tap, the glyph and the number
 * both take the colour, and the icon needs a transform of its own inside a chip
 * that is already animating its own fill under a finger.
 */
export function RepostPill({
  reposts,
  reposted: initiallyReposted = false,
}: {
  reposts?: number;
  reposted?: boolean;
}) {
  const press = usePressFeedback(PRESS_FILL.white);
  const grow = useGrow();
  const [reposted, setReposted] = useState(initiallyReposted);

  /**
   * What the chip prints, if anything. A chip with no number is one whose count
   * is nought — the design prints no noughts — so reposting something nobody
   * had reposted yet puts a 1 there rather than leaving it bare. Undoing it
   * empties the chip again. See `LikePill`, which counts the same way.
   */
  const tally = (reposts ?? 0) + (reposted === initiallyReposted ? 0 : reposted ? 1 : -1);
  const count = tally > 0 ? tally : undefined;
  /** A chip with no number keeps the width of one that has, icon centred. */
  const { room, probe } = useChipRoom(count === undefined);

  const toggle = useCallback(() => {
    const next = !reposted;
    setReposted(next);
    grow.play(next);
  }, [grow, reposted]);

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={{ selected: reposted }}
      accessibilityLabel={count === undefined ? 'Repost' : `${count} reposts`}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={toggle}
      style={[styles.chip, { paddingHorizontal: CHIP_PAD_H + room }, press.style]}
    >
      {probe}
      <Animated.View style={grow.style}>
        <RefreshIcon size={CHIP_ICON} color={reposted ? REPOSTED : undefined} />
      </Animated.View>
      {count === undefined ? null : (
        <CountFlip value={count} color={reposted ? REPOSTED : undefined} />
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  chip: chipStyle,
});
