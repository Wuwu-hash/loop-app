import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { CHIP_ICON, CHIP_PAD_H, chipStyle } from './ActionPill';
import { useBookmarkPicker } from './BookmarkPicker';
import { useBookmarkSheets } from './BookmarkSheets';
import { CountFlip, useChipRoom } from './CountFlip';
import { useToast } from './Toast';
import { BookmarkAddIcon } from './icons/BookmarkAddIcon';
import { BookmarkFilledIcon } from './icons/BookmarkFilledIcon';
import { useCollections } from '../state/collections';
import { useGrow } from '../theme/grow';
import { PRESS_FILL, usePressFeedback } from '../theme/press';

/**
 * What a post you have put away wears.
 *
 * The file's ink, not the app's green. Saving is not the same kind of act as
 * liking or reposting: those are things you say about a post, and they are
 * loud. This one is filing, and the row reads better when only the things
 * addressed to other people carry colour. Saved, the chip swaps to the filled
 * cut of the glyph and takes this, count and all — and the tick on the
 * collection it went into is the same black, so the two agree.
 */
export const SAVED = '#121212';

/** How long the finger has to stay down before the collections come up. */
const HOLD_MS = 280;
/** How far it may wander in that time and still count as a hold, not a scroll. */
const SLOP = 10;

/**
 * The save pill — the chip with a state, and the way into the collections.
 *
 * Two gestures on one control. A tap either raises the collections sheet or,
 * on something already saved, takes it straight back out. A press held for a
 * moment raises the picker instead and **keeps the finger**, so the reader can
 * run up through the three collections they use most and let go on one without
 * ever lifting — the fast path, for when they already know where it goes.
 *
 * It is the same control wherever a thing can be kept: under a post in the
 * feed, under a post on its own page, and under any comment on either.
 *
 * That is why this is a `PanResponder` rather than a `Pressable`: a press and a
 * drag are the same gesture here, and the thing being dragged over is not this
 * view. The picker is told where the finger is and works the rest out itself.
 *
 * Because it is all touch coordinates, the simulator's mouse drives it exactly
 * as a finger does: press, hold, move, release.
 *
 * Saved, the chip takes the filled cut of the glyph and `SAVED` — icon and count
 * together, the same pair of changes the like makes, in ink rather than colour.
 */
export function SavePill({
  saves,
  saved: initiallySaved = false,
  itemId,
}: {
  saves?: number;
  saved?: boolean;
  /**
   * What this saves — a post's id, or a comment's. Collections hold either: the
   * store never cared which, and a comment the reader wants to keep is as
   * collectable as the post it hangs under. A comment contributes no picture to
   * its collection's preview, which `previews` already allows for.
   *
   * Without one the chip still counts, but there is nothing for a collection to
   * hold, so the hold does nothing and the tap is a plain toggle.
   */
  itemId?: string;
}) {
  const press = usePressFeedback(PRESS_FILL.white);
  const grow = useGrow();
  const picker = useBookmarkPicker();
  const sheets = useBookmarkSheets();
  const toast = useToast();
  const { savedIn, unsave } = useCollections();

  const box = useRef<View>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const from = useRef({ x: 0, y: 0 });

  /**
   * Whether it is saved. The answer comes from the collections — that is where
   * saving actually puts it — and a chip with nothing to collect keeps its own.
   */
  const [mine, setMine] = useState(initiallySaved);
  const inCollection = itemId ? savedIn(itemId) !== undefined : false;
  const saved = itemId ? inCollection : mine;

  const tally = (saves ?? 0) + (saved === initiallySaved ? 0 : saved ? 1 : -1);
  const count = tally > 0 ? tally : undefined;
  /** A chip with no number keeps the width of one that has, icon centred. */
  const { room, probe } = useChipRoom(count === undefined);

  const clear = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);

  /**
   * The plain tap, and it does one of two things depending on where the chip
   * already stands.
   *
   * Unsaved, it raises the collections sheet: there is a choice to make, and
   * filing it somewhere on the reader's behalf would be guessing. Saved, there
   * is no choice left — the only thing a second tap can mean is *take it out* —
   * so it goes straight out and says so. Raising a sheet to ask which
   * collection to remove it from, when a thing lives in exactly one, would be a
   * question with a single answer.
   */
  const toggle = useCallback(() => {
    if (!itemId) {
      setMine((was) => !was);
      grow.play(!saved);
      return;
    }
    if (saved) {
      unsave(itemId);
      toast('Removed from collection');
      return;
    }
    sheets.openCollections(itemId);
  }, [grow, itemId, saved, sheets, toast, unsave]);

  /*
    The chip grows when it turns on, and the thing that turns it on is now
    somewhere else — a row in a sheet, or a collection under a thumb in the
    panel. So the grow follows the state rather than the tap: whatever did the
    saving, the chip answers for it. The first render is not a change and must
    not play, or every saved post in the feed pops as it scrolls into view.
  */
  const was = useRef(saved);
  useEffect(() => {
    if (was.current === saved) return;
    was.current = saved;
    grow.play(saved);
  }, [grow, saved]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        // Once the picker is up this gesture owns the finger, wherever it goes.
        onMoveShouldSetPanResponder: () => picker.isOpen(),
        // ...and the scroll view behind it may not take it back mid-choice.
        onPanResponderTerminationRequest: () => !picker.isOpen(),

        onPanResponderGrant: (e) => {
          from.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
          press.onPressIn();
          if (!itemId) return;

          clear();
          timer.current = setTimeout(() => {
            // Measured at the moment it opens rather than on layout: the chip
            // travels with the feed, and where it was when the screen was laid
            // out is not where the finger is resting on it now.
            box.current?.measureInWindow((x, y, width, height) => {
              // The finger is on its way to the collections now, not on the
              // chip: holding the pressed fill under the panel would say the
              // button is still the thing being touched.
              press.onPressOut();
              picker.open({ x, y, width, height }, itemId);
            });
          }, HOLD_MS);
        },

        onPanResponderMove: (e) => {
          const { pageX, pageY } = e.nativeEvent;
          if (picker.isOpen()) {
            picker.move(pageX, pageY);
            return;
          }
          // Moved before the hold was up: they are scrolling the feed, not
          // reaching for the collections.
          const dx = pageX - from.current.x;
          const dy = pageY - from.current.y;
          if (Math.hypot(dx, dy) > SLOP) clear();
        },

        onPanResponderRelease: () => {
          clear();
          press.onPressOut();
          // Lifting over a collection takes it; lifting over nothing takes
          // nothing, and is not a tap either — the picker was already open.
          if (picker.isOpen()) {
            picker.release();
            return;
          }
          toggle();
        },

        onPanResponderTerminate: () => {
          clear();
          press.onPressOut();
          picker.cancel();
        },
      }),
    [clear, picker, itemId, press, toggle],
  );

  return (
    <View
      ref={box}
      // Without this the view can be flattened away in release builds, and a
      // flattened view has nothing to measure.
      collapsable={false}
      accessibilityRole="button"
      accessibilityState={{ selected: saved }}
      accessibilityLabel={count === undefined ? 'Save' : `${count} saves`}
      accessibilityHint={
        itemId
          ? saved
            ? 'Removes it from your bookmarks'
            : 'Opens your collections. Hold to pick one without lifting.'
          : undefined
      }
      {...pan.panHandlers}
    >
      <Animated.View
        style={[styles.chip, { paddingHorizontal: CHIP_PAD_H + room }, press.style]}
      >
        {probe}
        <Animated.View style={grow.style}>
          {saved ? (
            <BookmarkFilledIcon size={CHIP_ICON} color={SAVED} />
          ) : (
            <BookmarkAddIcon size={CHIP_ICON} />
          )}
        </Animated.View>
        {count === undefined ? null : (
          <CountFlip value={count} color={saved ? SAVED : undefined} />
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: chipStyle,
});
