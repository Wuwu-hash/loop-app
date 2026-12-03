import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { CHIP_ICON, CHIP_PAD_H, CHIP_PAD_V, chipStyle } from './ActionPill';
import { CountFlip, useChipRoom } from './CountFlip';
import { LIKED, LoveBurst, useLoveBurst } from './LoveBurst';
import { FingerLoveFilledIcon } from './icons/FingerLoveFilledIcon';
import { FingerLoveIcon } from './icons/FingerLoveIcon';
import { PRESS_FILL, usePressFeedback } from '../theme/press';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export { LIKED };

/**
 * The like button: the finger-love icon, its count, and the hearts it throws.
 *
 * It owns whether it is liked. The feed's `liked` is where it starts, not a
 * live value — there is no server to hear back from, and the state has to turn
 * on the frame of the tap rather than after a trip out through the screen.
 *
 * The celebration itself lives in `LoveBurst`, which the story's love button
 * throws too.
 */
export function LikePill({
  likes,
  liked: initiallyLiked = false,
}: {
  /**
   * The count beside the icon, or nothing. Undefined collapses the pill to just
   * the icon — the design's way of drawing a count of zero, and how a comment
   * nobody has liked yet is drawn.
   */
  likes?: number;
  liked?: boolean;
}) {
  const press = usePressFeedback(PRESS_FILL.white);
  const burst = useLoveBurst();

  const [liked, setLiked] = useState(initiallyLiked);

  /**
   * What the chip prints, if anything.
   *
   * A pill with no count is not a pill with no likes — it is one whose count is
   * nought, and the design prints no noughts. So the tally is kept whether or
   * not there is a number to show, and liking a comment nobody had liked yet
   * puts a 1 there rather than leaving the chip bare because it started bare.
   * Taking the last like back empties it again.
   */
  const tally = (likes ?? 0) + (liked === initiallyLiked ? 0 : liked ? 1 : -1);
  const count = tally > 0 ? tally : undefined;
  /** A chip with no number keeps the width of one that has, icon centred. */
  const { room, probe } = useChipRoom(count === undefined);

  const toggle = useCallback(() => {
    const next = !liked;
    setLiked(next);
    burst.pop();
    // Hearts only on the way in. Unliking is a correction, and a correction
    // that throws a celebration reads as the interface congratulating itself.
    if (next) burst.fire();
  }, [burst, liked]);

  return (
    <View style={styles.root}>
      <AnimatedPressable
        accessibilityRole="button"
        accessibilityState={{ selected: liked }}
        accessibilityLabel={count === undefined ? 'Like' : `${count} likes`}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        onPress={toggle}
        style={[styles.chip, { paddingHorizontal: CHIP_PAD_H + room }, press.style]}
      >
        {probe}
        <Animated.View style={burst.icon}>
          {liked ? (
            <FingerLoveFilledIcon size={CHIP_ICON} color={LIKED} />
          ) : (
            <FingerLoveIcon size={CHIP_ICON} />
          )}
        </Animated.View>
        {count === undefined ? null : (
          <CountFlip value={count} color={liked ? LIKED : undefined} />
        )}
      </AnimatedPressable>

      {/* Anchored on the icon's centre, and outside the chip: the chip is drawn
          at 80% opacity, and a heart parented to it would inherit that. */}
      <LoveBurst
        t={burst.t}
        shot={burst.shot}
        left={CHIP_PAD_H + CHIP_ICON / 2}
        top={CHIP_PAD_V + CHIP_ICON / 2}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'relative' },
  chip: chipStyle,
});
