import { useCallback, useMemo, useRef, useState } from 'react';
import {
  Image,
  Keyboard,
  PanResponder,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useAnimatedKeyboard,
  useAnimatedStyle,
  useSharedValue,
  withDecay,
  type SharedValue,
} from 'react-native-reanimated';

import { BackIcon } from '../components/icons/BackIcon';
import { SearchIcon } from '../components/icons/SearchIcon';
import {
  CANVAS_COLUMNS,
  CANVAS_GROUND,
  CANVAS_W,
  CARD_RADIUS,
  COL_W,
  type CanvasColumn,
} from '../constants/canvas';
import { postFor, type Discovery, type Highlight } from '../constants/search';
import type { Post } from '../constants/feed';
import { CARET, RING_SPREAD, useFocusRing } from '../theme/focusRing';
import { PRESS_FILL, usePressFeedback } from '../theme/press';
import { FONTS, NO_TRACKING, type } from '../theme/typography';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * How far the finger may wander before this is a pan and not a tap.
 *
 * The same ten points the save pill uses, and for the same reason: a card and
 * the canvas under it are competing for one touch, and the difference between
 * them is whether the finger stayed put. Until it is crossed the touch belongs
 * to whichever card it landed on; once it is, the canvas takes it and the card
 * is told the press was cancelled.
 */
const SLOP = 10;

/** How quickly a flick runs down. Low friction: this is space, not a list. */
const DECEL = 0.994;

/** The design's bands top and bottom, under the back button and the field. */
const BAND_H = 101;
const PAD = 20;
/**
 * How the wash under the field is shaped — the comment bar's own numbers, so
 * the two read as the same treatment. It reaches the ground's colour just over
 * halfway up, which is what lets a card dissolve into the band rather than
 * slide behind a hard edge.
 */
const BAND_STOP = 0.55943;
/** The field's clearance above the keyboard once it is up. */
const KEY_GAP = 14;
/** The wash above the field, which makes the band the design's 101 tall. */
const BAND_TOP_PAD = 10;

/**
 * Where the canvas sits when it opens — Figma has the collage at (-46, -3).
 *
 * It matters even though the reader can drag it anywhere from here: the design
 * deliberately cuts the outer columns off at both edges, and a canvas that
 * opened flush to the left would read as a grid that happens to overflow on one
 * side rather than as a plane the screen is a window onto.
 */
const OPEN_X = -46;
const OPEN_Y = -3;

/**
 * The canvas behind a search carousel — Figma node 1832:28504.
 *
 * A plane the reader drags around, not a page they scroll. The cards sit where
 * the design puts them and the whole arrangement repeats in both directions, so
 * there is no edge to arrive at: pan far enough in any direction and the
 * collage comes round again. Each column repeats on its own height, which is
 * what keeps the three from ever lining up into a visible seam — the design
 * drew them at three different lengths and that turns out to be the reason it
 * works.
 *
 * Nothing here is measured or virtualised. The three strips are drawn twice
 * across and twice down, which is the least that can cover the screen for any
 * pan position, and the modulo on the transform is what moves the right copy
 * into view. Sixty small views sharing twelve decoded pictures, and no layout
 * work at all while the finger is down.
 */
export function CanvasScreen({
  highlight,
  onOpenPost,
  onBack,
}: {
  /** What was tapped to get here. Its title is what the canvas is *of*. */
  highlight: Highlight;
  onOpenPost: (post: Post) => void;
  onBack: () => void;
}) {
  const insets = useSafeAreaInsets();

  /**
   * Where the canvas has been dragged to. Unbounded on purpose — the wrap is
   * done in the transform, so these two can run as far as the reader pushes
   * them and never need to be brought back.
   */
  const tx = useSharedValue(OPEN_X);
  const ty = useSharedValue(OPEN_Y);
  /** Where they stood when the current gesture claimed the touch. */
  const from = useRef({ x: 0, y: 0 });

  const pan = useMemo(
    () =>
      PanResponder.create({
        // Not on start: a touch begins as a press on whatever card it landed on,
        // and only becomes a pan if it travels. Claiming it up front would mean
        // no card could ever be tapped.
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_e, g) => Math.hypot(g.dx, g.dy) > SLOP,
        // Once it is a pan it stays one; nothing underneath may take it back.
        onPanResponderTerminationRequest: () => false,

        onPanResponderGrant: (_e, g) => {
          // Moving on from the field: whatever was being typed, the reader is
          // exploring now, and a keyboard over the collage is in the way.
          Keyboard.dismiss();
          // The finger has already travelled `SLOP` by the time this fires, so
          // the origin is backdated by that much — otherwise the canvas jumps
          // ten points the instant it starts moving.
          from.current = { x: tx.get() - g.dx, y: ty.get() - g.dy };
        },

        onPanResponderMove: (_e, g) => {
          tx.set(from.current.x + g.dx);
          ty.set(from.current.y + g.dy);
        },

        onPanResponderRelease: (_e, g) => {
          // `vx`/`vy` are points per millisecond; `withDecay` wants a second.
          tx.set(withDecay({ velocity: g.vx * 1000, deceleration: DECEL }));
          ty.set(withDecay({ velocity: g.vy * 1000, deceleration: DECEL }));
        },
      }),
    [tx, ty],
  );

  const open = useCallback((item: Discovery) => onOpenPost(postFor(item)), [onOpenPost]);

  return (
    <View style={styles.root}>
      {/* One responder over the whole plane. The cards inside it are ordinary
          pressables — the responder system is what arbitrates between them. */}
      <View style={StyleSheet.absoluteFill} {...pan.panHandlers}>
        {CANVAS_COLUMNS.map((column) => (
          <Strip key={column.x} column={column} tx={tx} ty={ty} onOpen={open} />
        ))}
      </View>

      {/* The design's two bands: the ground fading up under the back button and
          down under the field, so both stay legible over any photograph. */}
      <LinearGradient
        colors={[CANVAS_GROUND, 'rgba(255,255,255,0)']}
        style={[styles.band, { top: 0, height: BAND_H + insets.top }]}
        pointerEvents="none"
      />
      <View style={[styles.backWrap, { top: insets.top + 8 }]}>
        <BackButton onPress={onBack} />
      </View>

      <CanvasField
        placeholder={`Search ${highlight.title.toLowerCase()}`}
        bottomPad={Math.max(PAD, insets.bottom + 10)}
      />
    </View>
  );
}

/**
 * The field at the foot of the canvas.
 *
 * Live, and wearing the same green stroke and spread ring as the field on the
 * search screen and the fields in the sign-up sheets — from the same hook,
 * because it is the same kind of thing and a second treatment would read as a
 * different control.
 *
 * Like the search screen's own field, typing is accepted and nothing answers
 * yet: narrowing the wall would mean re-flowing it, and the collage's positions
 * are the design. So this is a field that works — focuses, types, carries a
 * caret, gets out of the way — waiting on a behaviour to search *with*.
 *
 * It rides up with the keyboard rather than sitting behind it, and brings its
 * wash with it — a field lifted off a band it left behind would be a white pill
 * sitting on bare photographs. The canvas underneath does not move: it is a
 * plane the reader is looking at, and having it jump because a keyboard arrived
 * would lose their place in it.
 */
function CanvasField({
  placeholder,
  bottomPad,
}: {
  placeholder: string;
  /** The ground the band keeps under the field when no keyboard is up. */
  bottomPad: number;
}) {
  const ring = useFocusRing();
  const input = useRef<TextInput>(null);
  const [query, setQuery] = useState('');
  const keyboard = useAnimatedKeyboard();

  const lift = useAnimatedStyle(() => ({
    // Far enough that the field clears the keys by `KEY_GAP`, and nothing at
    // all when there is no keyboard to clear.
    transform: [
      { translateY: -Math.max(0, keyboard.height.get() + KEY_GAP - bottomPad) },
    ],
  }));

  return (
    <Animated.View style={[styles.bar, { paddingBottom: bottomPad }, lift]}>
      <LinearGradient
        colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.9)']}
        locations={[0, BAND_STOP]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      <View style={styles.fieldWrap}>
        {/* Outside the field, the way a box-shadow spread would be, so focusing
            never nudges it. */}
        <Animated.View style={[styles.fieldRing, ring.ringStyle]} pointerEvents="none" />
        {/* The whole pill focuses the input, not only the text inside it. */}
        <Pressable onPress={() => input.current?.focus()}>
          <Animated.View style={[styles.field, ring.strokeStyle]} pointerEvents="box-none">
            <SearchIcon size={16} color="#6F6F6F" />
            <TextInput
              ref={input}
              value={query}
              onChangeText={setQuery}
              placeholder={placeholder}
              placeholderTextColor="#6F6F6F"
              selectionColor={CARET}
              cursorColor={CARET}
              returnKeyType="search"
              autoCorrect={false}
              onFocus={ring.focus}
              onBlur={ring.blur}
              onSubmitEditing={() => input.current?.blur()}
              style={styles.fieldInput}
            />
          </Animated.View>
        </Pressable>
      </View>
    </Animated.View>
  );
}

/**
 * One column of the canvas, drawn twice across and twice down.
 *
 * Two copies in each direction is exactly enough. The screen is narrower than
 * the set is wide and shorter than any column is tall, so with the transform
 * wrapped into a single period there is always one copy covering the viewport
 * and one waiting on the other side of it.
 */
function Strip({
  column,
  tx,
  ty,
  onOpen,
}: {
  column: CanvasColumn;
  tx: SharedValue<number>;
  ty: SharedValue<number>;
  onOpen: (item: Discovery) => void;
}) {
  const style = useAnimatedStyle(() => {
    // A true modulo, not the remainder `%` gives: the canvas is dragged both
    // ways and a negative remainder would leave the strip a full period out of
    // place every time the reader pushed it back the other way.
    const wrapX = ((tx.get() % CANVAS_W) + CANVAS_W) % CANVAS_W;
    const wrapY = ((ty.get() % column.period) + column.period) % column.period;
    return { transform: [{ translateX: wrapX }, { translateY: wrapY }] };
  });

  return (
    <Animated.View style={[styles.strip, { left: column.x }, style]}>
      {[-CANVAS_W, 0].map((ox) =>
        [-column.period, 0].map((oy) =>
          column.cards.map((card) => (
            <Card
              key={`${ox}:${oy}:${card.key}`}
              x={ox}
              y={oy + card.y}
              height={card.height}
              item={card.item}
              onOpen={onOpen}
            />
          )),
        ),
      )}
    </Animated.View>
  );
}

/**
 * One card. A press that turns into a drag is cancelled by the responder
 * system before `onPress` ever runs, so this needs to know nothing about the
 * pan going on above it.
 */
function Card({
  x,
  y,
  height,
  item,
  onOpen,
}: {
  x: number;
  y: number;
  height: number;
  item: Discovery;
  onOpen: (item: Discovery) => void;
}) {
  const press = usePressFeedback();

  return (
    <AnimatedPressable
      accessibilityRole="imagebutton"
      accessibilityLabel={`${item.handle}'s post, ${item.views} views`}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={() => onOpen(item)}
      style={[styles.card, { left: x, top: y, height }, press.style]}
    >
      <Image source={item.image} style={styles.cardImage} resizeMode="cover" />
    </AnimatedPressable>
  );
}

/** The one control that has to be findable: a white disc over the collage. */
function BackButton({ onPress }: { onPress: () => void }) {
  const press = usePressFeedback(PRESS_FILL.white);

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel="Back"
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={onPress}
      hitSlop={10}
      style={[styles.back, press.style]}
    >
      <BackIcon size={22} />
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: CANVAS_GROUND, overflow: 'hidden' },

  // Zero-width: the cards inside are placed absolutely off its top-left, so the
  // strip is an origin to hang them from rather than a box with a size.
  strip: { position: 'absolute', top: 0, left: 0, width: COL_W },
  card: {
    position: 'absolute',
    width: COL_W,
    borderRadius: CARD_RADIUS,
    overflow: 'hidden',
    backgroundColor: '#ECECEC',
  },
  cardImage: { width: '100%', height: '100%' },

  band: { position: 'absolute', left: 0, right: 0 },

  backWrap: { position: 'absolute', left: PAD },
  back: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 0.5,
    elevation: 1,
  },

  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: BAND_TOP_PAD,
    paddingHorizontal: 16,
  },
  fieldWrap: {},
  fieldRing: {
    position: 'absolute',
    top: -RING_SPREAD,
    left: -RING_SPREAD,
    right: -RING_SPREAD,
    bottom: -RING_SPREAD,
    borderRadius: 999,
  },
  field: {
    height: 47,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    borderRadius: 50,
    // Always 1pt so the stroke can appear without resizing the field.
    borderWidth: 1,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 0.5,
    elevation: 1,
  },
  /*
    No height of its own: stretched to the pill it laid its text out from the
    top and sat a couple of points above the icon beside it. Left to size itself
    to one line, the row's own centring is what lines the two up. The padding
    around it is not dead to touch either way — the pill is a pressable that
    focuses the field.
  */
  fieldInput: {
    flex: 1,
    padding: 0,
    ...type(14, FONTS.medium),
    ...NO_TRACKING,
    color: '#121212',
  },
});
