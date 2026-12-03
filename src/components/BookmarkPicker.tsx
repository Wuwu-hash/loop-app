import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { useBookmarkSheets } from './BookmarkSheets';
import { useToast } from './Toast';
import { AddIcon } from './icons/AddIcon';
import { useCollections } from '../state/collections';
import { FONTS, NO_TRACKING, type } from '../theme/typography';

/** Where on the screen the button that opened it is. */
export type Anchor = { x: number; y: number; width: number; height: number };

type Picker = {
  /** Raise the picker over a bookmark button. The finger is still down. */
  open: (anchor: Anchor, itemId: string) => void;
  /** Where the finger is now, in window coordinates. */
  move: (x: number, y: number) => void;
  /** Lifted: take whatever it is over, or nothing if it is over nothing. */
  release: () => void;
  /** Gone without choosing — the gesture was taken away rather than finished. */
  cancel: () => void;
  isOpen: () => boolean;
  /**
   * Whether it is up, as state rather than a ref — the lists behind it read
   * this to stop scrolling while a choice is being made. Without it the feed
   * scrolls under the finger on its way up to the collections, and the panel
   * ends up pointing at a post that has moved.
   */
  picking: boolean;
};

const PickerContext = createContext<Picker | null>(null);

export function useBookmarkPicker(): Picker {
  const picker = useContext(PickerContext);
  if (!picker) throw new Error('useBookmarkPicker outside BookmarkPickerProvider');
  return picker;
}

/* The panel — Figma node 2005:25272. */
const PANEL_W = 200;
const PANEL_RADIUS = 10;
const PANEL_PAD = 8;
/** Between the rows, and so half of it either side of each when hit-testing. */
const ROW_GAP = 12;
/** A collection's row, and the shorter "new collection" row under them. */
const ROW_H = 33;
const CREATE_H = 27;
/** The stacked pair of pictures: 19 x 20, overlapping by 6, edged in white. */
const THUMB_W = 19;
const THUMB_H = 20;
const THUMB_OVERLAP = 6;
/**
 * How many collections the panel offers.
 *
 * It is a thing you run your thumb up while still holding the button, so it can
 * only be as tall as a thumb's travel — three is what the design draws and three
 * is what fits. The store keeps the list in most-recently-saved-to order, so
 * these are the three the reader has actually been using; everything else is a
 * tap away in the sheet.
 */
const MAX_ROWS = 3;

/** How far the panel stands off the button it belongs to. */
const ANCHOR_GAP = 10;
/** How close it may come to the edges of the screen. */
const EDGE = 8;

const IN_MS = 140;
const OUT_MS = 110;
const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);
/** It grows out of the button rather than appearing at full size. */
const FROM_SCALE = 0.92;

/** The row under the finger. */
const CREATE = 'create';

/** What the row under the finger wears — the app's green, glyph and all. */
const ACTIVE = '#37876C';

type Open = { anchor: Anchor; itemId: string };

/**
 * The bookmark collection picker, and the way to raise one.
 *
 * It lives at the root because it has to be drawn over whatever the bookmark
 * button is sitting in — a card in the feed, a comment, a post's own page — and
 * because the gesture that drives it belongs to the button, not to this.
 *
 * Nothing here takes touches: the panel is drawn `pointerEvents="none"` and the
 * finger stays with the button's own responder for the whole gesture. That is
 * what lets the reader press, keep holding, run up through the collections and
 * let go, without the panel ever having to become the thing being touched. What
 * the finger is over is worked out from its coordinates against rows whose
 * heights are fixed and known, so the first move after the panel opens is
 * already answered rather than waiting on a layout pass.
 */
export function BookmarkPickerProvider({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  const { collections, previews, save } = useCollections();
  const sheets = useBookmarkSheets();
  const toast = useToast();

  /** The three on offer, newest-used first. */
  const offered = useMemo(() => collections.slice(0, MAX_ROWS), [collections]);

  const [open, setOpen] = useState<Open | null>(null);
  const [active, setActive] = useState<string | null>(null);
  /** The same two, for the gesture: it reads them between renders. */
  const openRef = useRef<Open | null>(null);
  const activeRef = useRef<string | null>(null);

  const shown = useSharedValue(0);

  /** Where the panel sits, and therefore what the finger is over. */
  const rows = offered.length + 1;
  const panelH = PANEL_PAD * 2 + offered.length * ROW_H + CREATE_H + (rows - 1) * ROW_GAP;
  const layout = useMemo(() => {
    if (!open) return null;
    const { anchor } = open;

    // Centred on the button, then held off the edges of the screen.
    const left = Math.min(
      Math.max(anchor.x + anchor.width / 2 - PANEL_W / 2, EDGE),
      screenW - PANEL_W - EDGE,
    );

    // Above the button, which is where the finger is travelling from. Only if
    // there is room: near the top of the screen it goes underneath instead.
    const above = anchor.y - ANCHOR_GAP - panelH;
    const top = above >= insets.top + EDGE ? above : anchor.y + anchor.height + ANCHOR_GAP;

    return { left, top };
  }, [open, panelH, screenW, insets.top]);
  const layoutRef = useRef(layout);
  layoutRef.current = layout;

  /** Which row a point in window coordinates falls in, if any. */
  const rowAt = useCallback(
    (x: number, y: number) => {
      const at = layoutRef.current;
      if (!at) return null;
      if (x < at.left || x > at.left + PANEL_W) return null;

      /*
        Each row answers for the gap around it as well as for itself. The rows
        are 12 apart, and a finger travelling up the panel passes through those
        gaps — if they belonged to nothing, the highlight would blink off
        between every collection on the way past.
      */
      const half = ROW_GAP / 2;
      let top = at.top + PANEL_PAD;

      for (let i = 0; i < offered.length; i += 1) {
        if (y >= top - half && y <= top + ROW_H + half) return offered[i].id;
        top += ROW_H + ROW_GAP;
      }

      if (y >= top - half && y <= top + CREATE_H + half) return CREATE;
      return null;
    },
    [offered],
  );

  const close = useCallback(() => {
    shown.set(
      withTiming(0, { duration: OUT_MS, easing: EASE_OUT, reduceMotion: ReduceMotion.System }),
    );
    openRef.current = null;
    activeRef.current = null;
    setOpen(null);
    setActive(null);
  }, [shown]);

  const picker = useMemo<Picker>(
    () => ({
      isOpen: () => openRef.current !== null,
      picking: open !== null,

      open: (anchor, itemId) => {
        openRef.current = { anchor, itemId };
        setOpen({ anchor, itemId });
        setActive(null);
        activeRef.current = null;
        shown.set(0);
        shown.set(
          withTiming(1, { duration: IN_MS, easing: EASE_OUT, reduceMotion: ReduceMotion.System }),
        );
      },

      move: (x, y) => {
        if (!openRef.current) return;
        const row = rowAt(x, y);
        if (row === activeRef.current) return;
        activeRef.current = row;
        setActive(row);
      },

      release: () => {
        const was = openRef.current;
        const row = activeRef.current;
        close();
        if (!was || !row) return;

        // Naming a collection needs a keyboard, which needs the finger back:
        // the gesture ends here and the sheet takes over.
        if (row === CREATE) {
          sheets.openNew(was.itemId);
          return;
        }
        save(was.itemId, row);
        toast('Saved to', offered.find((c) => c.id === row)?.name ?? 'collection');
      },

      cancel: close,
    }),
    [close, offered, open, rowAt, save, sheets, shown, toast],
  );

  const panelStyle = useAnimatedStyle(() => {
    const p = shown.get();
    return { opacity: p, transform: [{ scale: FROM_SCALE + (1 - FROM_SCALE) * p }] };
  });

  return (
    <PickerContext.Provider value={picker}>
      <View style={styles.root}>
        {children}

        {open && layout ? (
          <Animated.View
            style={[styles.panel, { left: layout.left, top: layout.top }, panelStyle]}
            pointerEvents="none"
          >
            {offered.map((c) => (
              <View key={c.id} style={styles.row}>
                <Stack images={previews(c.id)} />
                <Text style={[styles.name, active === c.id && styles.nameOn]} numberOfLines={1}>
                  {c.name}
                </Text>
              </View>
            ))}

            <View style={styles.create}>
              <AddIcon size={15} color={active === CREATE ? ACTIVE : undefined} />
              <Text style={[styles.name, active === CREATE && styles.nameOn]} numberOfLines={1}>
                New collection
              </Text>
            </View>
          </Animated.View>
        ) : null}
      </View>
    </PickerContext.Provider>
  );
}

/**
 * A collection's two most recent pictures, stacked.
 *
 * Whatever is actually in the collection, not a decoration: save something to
 * it and the front square is that thing the next time the picker opens. A
 * collection holding one thing shows one square; an empty one shows the outline
 * of where its first save will go.
 */
function Stack({ images }: { images: number[] }) {
  return (
    <View style={styles.stack}>
      {images.length > 1 ? (
        <Image source={images[1]} style={[styles.thumb, styles.behind]} resizeMode="cover" />
      ) : (
        <View style={[styles.thumb, styles.behind, styles.empty]} />
      )}

      {images.length > 0 ? (
        <Image source={images[0]} style={styles.thumb} resizeMode="cover" />
      ) : (
        <View style={[styles.thumb, styles.empty]} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },

  panel: {
    position: 'absolute',
    width: PANEL_W,
    padding: PANEL_PAD,
    gap: ROW_GAP,
    borderRadius: PANEL_RADIUS,
    backgroundColor: '#FFFFFF',
    // The page's own grey as a border: it holds the panel off whatever
    // photograph it happens to be floating over.
    borderWidth: 2,
    borderColor: '#F4F4F4',
    overflow: 'hidden',
    // The design stacks five shadows, all in the same grey and all but two of
    // them at a hundredth of an opacity. This is the pair that does the work.
    shadowColor: '#616161',
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 8,
    elevation: 8,
  },

  row: { height: ROW_H, flexDirection: 'row', alignItems: 'center', gap: 5 },
  create: { height: CREATE_H, flexDirection: 'row', alignItems: 'center', gap: 5 },

  // `flex: 1` and a minimum of nothing: a name longer than the panel is cut
  // with an ellipsis rather than pushing its pictures out of the row.
  name: { ...type(13, FONTS.medium), ...NO_TRACKING, color: '#121212', flex: 1, minWidth: 0 },
  /**
   * The row under the finger. No fill behind it — the design draws none — so
   * the name takes the app's green instead: enough to tell the reader what
   * their thumb is about to choose, without inventing a surface for it.
   */
  nameOn: { color: ACTIVE },

  stack: { flexDirection: 'row', alignItems: 'center' },
  // Both wear the white edge, which is what separates them where they overlap.
  thumb: {
    width: THUMB_W,
    height: THUMB_H,
    borderRadius: 3.3,
    borderWidth: 1,
    borderColor: '#FFFFFF',
    backgroundColor: '#ECECEC',
  },
  behind: { marginRight: -THUMB_OVERLAP },
  empty: { borderColor: '#E5E5E5', backgroundColor: '#F7F7F7' },
});
