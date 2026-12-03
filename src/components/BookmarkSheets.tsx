import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Image, Keyboard, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  LinearTransition,
  ReduceMotion,
  runOnJS,
  useAnimatedKeyboard,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { FormField } from './FormField';
import { SetupButton } from './SetupButton';
import { useToast } from './Toast';
import { AddCircleDashIcon } from './icons/AddCircleDashIcon';
import { AddIcon } from './icons/AddIcon';
import { CheckCircleIcon } from './icons/CheckCircleIcon';
import { CloseIcon } from './icons/CloseIcon';
import { postImage, type Collection } from '../constants/collections';
import { useCollections } from '../state/collections';
import { PRESS_FILL, usePressFeedback } from '../theme/press';
import { FONTS, NO_TRACKING, type } from '../theme/typography';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** The design's `Overlay-Action`, the same one the sign-up sheet comes up over. */
const SCRIM = 'rgba(47,50,55,0.3)';
const BLUR_INTENSITY = 20;

/** The app's green, and the ink everything else in these sheets is set in. */
const BRAND = '#37876C';
const INK = '#121212';

const IN_MS = 420;
const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);

/*
  Leaving.

  The sheet goes out slower than it came in and on a curve that is gentle at
  both ends, rather than the accelerating one it used to use. Accelerating away
  is right for something that has to clear a long distance; this only has to
  clear its own height, and on that distance an ease-in reads as the sheet being
  snatched off the screen.

  The scrim outlives it by a breath. The dim and the blur coming off at the
  instant the sheet lands is most of what made the dismissal feel abrupt — the
  whole screen changed at once. Letting the wash hold and fade on its own means
  the sheet leaves first and the room comes back after it.
*/
const OUT_MS = 460;
const SCRIM_OUT_MS = 580;
const EASE_SOFT = Easing.bezier(0.4, 0, 0.6, 1);
const EASE_FADE = Easing.bezier(0.33, 0, 0.67, 1);

/**
 * How early the sheet starts fading as it leaves.
 *
 * Sliding alone, the sheet is at full strength right up to the moment its last
 * pixel crosses the edge of the screen — which is a cut, however long you make
 * the slide. Fading the tail of the travel is what turns leaving into going
 * rather than stopping. `1.8` holds it opaque for the first half and lets the
 * rest dissolve; the entrance gets the same curve in reverse, which costs
 * nothing because the sheet is under the screen edge for most of it anyway.
 */
const FADE_LEAD = 1.8;

/** How long the sheet takes to resize when one sheet hands over to the other. */
const SWAP_MS = 320;

/*
  The beat after a save.

  Tapping the plus does three things, and doing them at once reads as the sheet
  simply vanishing: the reader is left unsure whether they hit the row they
  meant. So the tick lands first and is allowed to sit there on its own, then
  the toast arrives, and only then does the sheet go. It is under three quarters
  of a second end to end — long enough to be read, short enough that nobody is
  waiting on it.
*/
const TICK_MS = 420;
const TOAST_MS = 260;

type Sheets = {
  /** Raise the collections sheet over a post — what a plain tap on a save does. */
  openCollections: (itemId: string) => void;
  /** Raise the new-collection sheet over a post. */
  openNew: (itemId: string) => void;
};

const SheetsContext = createContext<Sheets | null>(null);

export function useBookmarkSheets(): Sheets {
  const sheets = useContext(SheetsContext);
  if (!sheets) throw new Error('useBookmarkSheets outside BookmarkSheetsProvider');
  return sheets;
}

type Open = { kind: 'collections' | 'new'; itemId: string };

/**
 * The two bookmark sheets, and the way to raise one.
 *
 * They live at the root for the same reason the picker does: the button that
 * raises them is in a feed that scrolls, in a card that may be recycled, and a
 * sheet mounted inside either would leave with it. Both come up in one dock over
 * one scrim, and the header's "New collection" swaps the contents rather than
 * dropping the first sheet and raising a second — the blur never flashes off the
 * feed between them.
 */
export function BookmarkSheetsProvider({ children }: { children: React.ReactNode }) {
  const { height } = useWindowDimensions();

  const [open, setOpen] = useState<Open | null>(null);
  const [mounted, setMounted] = useState(false);
  /**
   * What is on screen, which is not the same as what is open.
   *
   * Closing sets `open` to null the moment it is asked for, because that is
   * what starts the exit — but the sheet still has most of a second of leaving
   * to do and it cannot draw itself out of nothing. So the last thing that was
   * open is kept, and `mounted` is what decides when the overlay finally goes.
   *
   * Gating the render on `open` instead is what made every dismissal look like
   * a cut: the whole overlay came out of the tree on the frame the close began,
   * and the slide and the fade ran to completion where nobody could see them.
   */
  const last = useRef<Open | null>(null);
  if (open) last.current = open;
  const drawn = open ?? last.current;
  /** Whether the dock has reported a height yet, and so how far it has to come. */
  const [measured, setMeasured] = useState(false);

  /** 0 = offscreen, 1 = seated. */
  const progress = useSharedValue(0);
  /** The wash behind it, on its own clock so it can outlast the sheet. */
  const dim = useSharedValue(0);
  /**
   * How far the dock travels: its own height, measured, rather than the
   * screen's. Translating by the screen height put the sheet offscreen a third
   * of the way through the animation and left the rest of the curve happening
   * where nobody could see it — which is the other half of why leaving used to
   * look like a snap. It starts at the screen height so that the first frame,
   * before any layout has happened, is still safely out of sight.
   */
  const travel = useSharedValue(height);
  const keyboard = useAnimatedKeyboard();

  const close = useCallback(() => {
    Keyboard.dismiss();
    setOpen(null);
  }, []);

  useEffect(() => {
    if (open) {
      setMounted(true);
      return;
    }
    progress.set(
      withTiming(0, { duration: OUT_MS, easing: EASE_SOFT, reduceMotion: ReduceMotion.System }),
    );
    dim.set(
      withTiming(
        0,
        { duration: SCRIM_OUT_MS, easing: EASE_FADE, reduceMotion: ReduceMotion.System },
        (finished) => {
          // The scrim is the last thing out, so it is what says the sheet has
          // really gone — unmounting on the sheet's own finish would take the
          // wash with it while it was still fading.
          if (finished) {
            runOnJS(setMounted)(false);
            runOnJS(setMeasured)(false);
          }
        },
      ),
    );
  }, [dim, open, progress]);

  // Held until the dock has a height, so the entrance covers the distance the
  // sheet actually has rather than one guessed before it was laid out.
  useEffect(() => {
    if (!mounted || !measured) return;
    progress.set(
      withTiming(1, { duration: IN_MS, easing: EASE_OUT, reduceMotion: ReduceMotion.System }),
    );
    dim.set(
      withTiming(1, { duration: IN_MS, easing: EASE_FADE, reduceMotion: ReduceMotion.System }),
    );
  }, [dim, measured, mounted, progress]);

  const sheets = useMemo<Sheets>(
    () => ({
      openCollections: (itemId) => setOpen({ kind: 'collections', itemId }),
      openNew: (itemId) => setOpen({ kind: 'new', itemId }),
    }),
    [],
  );

  const scrimStyle = useAnimatedStyle(() => ({ opacity: dim.get() }));
  const dockStyle = useAnimatedStyle(() => {
    const p = progress.get();
    return {
      opacity: Math.min(1, p * FADE_LEAD),
      transform: [{ translateY: travel.get() * (1 - p) - keyboard.height.get() }],
    };
  });

  return (
    <SheetsContext.Provider value={sheets}>
      <View style={styles.root}>
        {children}

        {mounted && drawn ? (
          <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
            <AnimatedPressable
              accessibilityRole="button"
              accessibilityLabel="Dismiss"
              onPress={close}
              style={[StyleSheet.absoluteFill, scrimStyle]}
            >
              {/* Android draws no blur unless a method is named; iOS ignores it. */}
              <BlurView
                intensity={BLUR_INTENSITY}
                tint="dark"
                blurMethod="dimezisBlurView"
                style={StyleSheet.absoluteFill}
              />
              <View style={[StyleSheet.absoluteFill, { backgroundColor: SCRIM }]} />
            </AnimatedPressable>

            <Animated.View
              style={[styles.dock, dockStyle]}
              // Claims its own touches: the scrim behind it dismisses, and a
              // tap that lands on the sheet must not reach it.
              onStartShouldSetResponder={() => true}
              onLayout={(e) => {
                // Re-measured whenever one sheet hands over to the other: the
                // two are different heights, and the second must leave by its
                // own, not by the first one's.
                travel.set(e.nativeEvent.layout.height);
                if (!measured) setMeasured(true);
              }}
            >
              <View style={styles.grabber} />
              {drawn.kind === 'collections' ? (
                <CollectionSheet
                  itemId={drawn.itemId}
                  onNew={() => setOpen({ kind: 'new', itemId: drawn.itemId })}
                  onClose={close}
                />
              ) : (
                <NewCollectionSheet itemId={drawn.itemId} onClose={close} />
              )}
            </Animated.View>
          </View>
        ) : null}
      </View>
    </SheetsContext.Provider>
  );
}

/**
 * The collections sheet — Figma node 2011:18101.
 *
 * Every collection, with the one holding this post already ticked. The list is
 * taken once, when the sheet opens, and not read again: saving moves a
 * collection to the front of the store, and a row sliding to the top of the list
 * while the reader is still looking at the tick they just earned would undo the
 * point of showing it to them.
 */
function CollectionSheet({
  itemId,
  onNew,
  onClose,
}: {
  itemId: string;
  onNew: () => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { collections, previews, savedIn, save, unsave } = useCollections();

  const [listed] = useState<Collection[]>(collections);
  const holding = savedIn(itemId);

  /** The row mid-sequence, if any. Nothing else on the sheet answers while it runs. */
  const [acting, setActing] = useState<string | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout);
    },
    [],
  );

  /**
   * Save into a collection, or out of the one already holding this post.
   *
   * The store is told straight away — the tick has to be the truth, not a
   * promise — and the toast and the dismissal are what wait.
   */
  const choose = useCallback(
    (c: Collection) => {
      if (acting) return;
      const removing = holding === c.id;

      setActing(c.id);
      if (removing) unsave(itemId);
      else save(itemId, c.id);

      timers.current.push(
        setTimeout(() => {
          toast(removing ? 'Removed from' : 'Saved to', c.name);
          timers.current.push(setTimeout(onClose, TOAST_MS));
        }, TICK_MS),
      );
    },
    [acting, holding, onClose, itemId, save, toast, unsave],
  );

  return (
    <Animated.View
      layout={LinearTransition.duration(SWAP_MS)}
      style={[styles.sheet, { paddingBottom: Math.max(22, insets.bottom + 12) }]}
    >
      <View style={styles.header}>
        <Text style={styles.heading}>Collections</Text>
        <NewCollectionLink onPress={onNew} />
      </View>

      <View style={styles.rows}>
        {listed.map((c) => (
          <CollectionRow
            key={c.id}
            collection={c}
            images={previews(c.id)}
            // Straight off the store, which was told before this render: the
            // tick is the save, not an animation played over it. A post lives
            // in one collection, so the row it left gives its tick up in the
            // same frame the tapped one takes it.
            saved={holding === c.id}
            busy={acting !== null}
            onPress={() => choose(c)}
          />
        ))}
      </View>
    </Animated.View>
  );
}

/** The header's way into a new collection: a plus and a green label, no fill. */
function NewCollectionLink({ onPress }: { onPress: () => void }) {
  const press = usePressFeedback();

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel="New collection"
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={onPress}
      hitSlop={10}
      style={[styles.newLink, press.style]}
    >
      <AddIcon size={15} color={BRAND} />
      <Text style={styles.newLabel}>New collection</Text>
    </AnimatedPressable>
  );
}

/**
 * One collection in the sheet: its two most recent pictures, its name, and the
 * control on the right that both says whether this post is in it and puts it
 * there.
 *
 * Only that control takes the tap. The row is a label — pictures and a name —
 * and making the whole width of it live would mean a thumb resting anywhere
 * across the sheet files the post somewhere. The plus is the button, and it is
 * given a generous `hitSlop` so that being the only target does not make it a
 * small one.
 *
 * Saved, it is a filled tick in the same black as the name — the bookmark's own
 * active colour, so the chip in the feed and the row here agree about what
 * "saved" looks like.
 */
function CollectionRow({
  collection,
  images,
  saved,
  busy,
  onPress,
}: {
  collection: Collection;
  images: number[];
  saved: boolean;
  busy: boolean;
  onPress: () => void;
}) {
  const press = usePressFeedback();

  return (
    <View style={styles.row}>
      <Stack images={images} />
      <Text style={styles.rowName} numberOfLines={1}>
        {collection.name}
      </Text>
      <AnimatedPressable
        accessibilityRole="button"
        accessibilityState={{ selected: saved, disabled: busy }}
        accessibilityLabel={
          saved ? `Remove from ${collection.name}` : `Save to ${collection.name}`
        }
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        onPress={onPress}
        hitSlop={12}
        style={press.style}
      >
        {saved ? <CheckCircleIcon size={18} color={INK} /> : <AddCircleDashIcon size={18} />}
      </AnimatedPressable>
    </View>
  );
}

/**
 * The new-collection sheet — Figma node 1996:23685.
 *
 * The picture at the top is the post that is being saved, propped between two
 * blank cards: what the reader is about to start a collection with, rather than
 * a decoration. The action stays inert until the field has something in it,
 * because a collection with no name is one the reader cannot find again.
 */
function NewCollectionSheet({ itemId, onClose }: { itemId: string; onClose: () => void }) {
  const toast = useToast();
  const { create } = useCollections();

  const [name, setName] = useState('');
  const ready = name.trim().length > 0;
  const image = postImage(itemId);

  const submit = useCallback(() => {
    if (!ready) return;
    const made = create(itemId, name.trim());
    toast('Saved to', made.name);
    onClose();
  }, [create, name, onClose, itemId, ready, toast]);

  return (
    /* No bottom inset here, unlike the collections sheet: the field takes focus
       as the sheet arrives, so what is under it is the keyboard rather than the
       home indicator, and holding off an indicator the keyboard is already
       covering only opens a band of grey between the button and the keys. */
    <Animated.View layout={LinearTransition.duration(SWAP_MS)} style={styles.sheet}>
      <View style={styles.header}>
        <Text style={styles.heading}>New collection</Text>
        <CloseButton onPress={onClose} />
      </View>

      <View style={styles.newBody}>
        <Cards image={image} />

        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Name</Text>
          <FormField
            compact
            value={name}
            onChangeText={setName}
            placeholder="Enter collection name"
            autoFocus
            autoCapitalize="sentences"
            autoCorrect={false}
            returnKeyType="done"
            maxLength={60}
            onSubmitEditing={submit}
          />
        </View>
      </View>

      {/* The file's 44pt action button, and its inactive state is the design's
          own: #E3E3E3 under a #747474 label (Figma node 1841:30592). */}
      <SetupButton label="Create bookmark" enabled={ready} onPress={submit} style={styles.action} />
    </Animated.View>
  );
}

/** The sheet's own dismissal: a white disc with the file's close glyph in it. */
function CloseButton({ onPress }: { onPress: () => void }) {
  const press = usePressFeedback(PRESS_FILL.white);

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel="Close"
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={onPress}
      hitSlop={10}
      style={[styles.close, press.style]}
    >
      <CloseIcon size={16} />
    </AnimatedPressable>
  );
}

/**
 * The post, propped between two blank cards.
 *
 * Every number here is off the Figma frame, including the two rotations: the
 * cards behind lean by a few degrees each, which is the whole of the effect. The
 * box is sized to the arrangement and the three cards are placed in it, because
 * a rotated view still occupies its unrotated box and letting these three lay
 * each other out would leave the lean showing as a gap.
 */
function Cards({ image }: { image: number | undefined }) {
  return (
    <View style={styles.cards}>
      <View style={[styles.leanBox, styles.leanRight]}>
        <View style={[styles.blank, styles.tiltRight]} />
      </View>
      <View style={[styles.leanBox, styles.leanLeft]}>
        <View style={[styles.blank, styles.tiltLeft]} />
      </View>
      <View style={styles.front}>
        {image === undefined ? null : (
          <Image source={image} style={styles.frontImage} resizeMode="cover" />
        )}
      </View>
    </View>
  );
}

/**
 * A collection's two most recent pictures, stacked — the same pair the
 * long-press panel draws, at the sheet's slightly larger size.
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

/* The front card's own measurements, needed twice: once for the card and once
   for the picture inside it. */
const FRONT_W = 119.093;
const FRONT_H = 129.483;
const CARD_RADIUS = 19.183;

const styles = StyleSheet.create({
  root: { flex: 1 },

  dock: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', gap: 8 },
  grabber: { width: 64, height: 6, borderRadius: 12, backgroundColor: '#D9D9D9' },
  sheet: {
    alignSelf: 'stretch',
    backgroundColor: '#F4F4F4',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 22,
    paddingHorizontal: 20,
    paddingBottom: 22,
    gap: 24,
  },

  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heading: { ...type(16, FONTS.semibold), color: INK },
  newLink: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 6 },
  newLabel: { ...type(13, FONTS.medium), ...NO_TRACKING, color: BRAND },
  close: {
    width: 32,
    height: 32,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 0.5,
    elevation: 1,
  },

  rows: { gap: 20 },
  row: { height: 33, flexDirection: 'row', alignItems: 'center', gap: 8 },
  // `flex: 1` and a minimum of nothing: a name longer than the sheet is cut with
  // an ellipsis rather than pushing the tick off the end of the row.
  rowName: { ...type(14, FONTS.medium), ...NO_TRACKING, color: INK, flex: 1, minWidth: 0 },

  stack: { flexDirection: 'row', alignItems: 'center' },
  // Both wear the white edge, which is what separates them where they overlap.
  thumb: {
    width: 18.818,
    height: 19.636,
    borderRadius: 3.273,
    borderWidth: 0.982,
    borderColor: '#FFFFFF',
    backgroundColor: '#ECECEC',
  },
  behind: { marginRight: -6 },
  empty: { borderColor: '#E5E5E5', backgroundColor: '#F7F7F7' },

  newBody: { gap: 20, alignItems: 'center' },
  cards: { width: 218, height: FRONT_H },
  leanBox: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  leanLeft: { left: 0, top: 14.69, width: 97.589, height: 104.841 },
  leanRight: { left: 120.97, top: 13.59, width: 97.028, height: 104.332 },
  blank: { width: 90.319, height: 98.199, borderRadius: CARD_RADIUS, backgroundColor: '#E8E8E8' },
  tiltLeft: { transform: [{ rotate: '-4.4deg' }] },
  tiltRight: { transform: [{ rotate: '4.05deg' }] },
  front: {
    position: 'absolute',
    left: 56.75,
    top: 0,
    width: FRONT_W,
    height: FRONT_H,
    borderRadius: CARD_RADIUS,
    borderWidth: 0.785,
    borderColor: '#FFFFFF',
    backgroundColor: '#E8E8E8',
    // The design stacks five shadows in the same near-black; this is the pair
    // carrying the lift, the way the picker's panel takes two of its five.
    shadowColor: '#080808',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 13.588 },
    shadowRadius: 13.588,
    elevation: 8,
  },
  frontImage: { width: '100%', height: '100%', borderRadius: CARD_RADIUS },

  field: { gap: 10, alignSelf: 'stretch' },
  fieldLabel: { ...type(14, FONTS.medium), ...NO_TRACKING, color: INK },

  action: { alignSelf: 'stretch' },
});
