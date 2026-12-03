import { useEffect, useRef, useState } from 'react';
import { Image, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  ReduceMotion,
  interpolateColor,
  runOnJS,
  useAnimatedKeyboard,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { CloseIcon } from './icons/CloseIcon';
import { PasterRegularIcon } from './icons/PasterRegularIcon';
import { PhotoAlbumRegularIcon } from './icons/PhotoAlbumRegularIcon';
import { SendIcon } from './icons/SendIcon';
import { ME_AVATAR } from '../constants/feed';
import { CARET, RING_SPREAD } from '../theme/focusRing';
import { PRESS_FILL, usePressFeedback } from '../theme/press';
import { FONTS, NO_TRACKING, type } from '../theme/typography';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * What is being answered: a comment, or a whole post.
 *
 * Deliberately not `Comment | Post` — the card only ever needs the handful of
 * things below, and both of those already carry them. Typing it by what the
 * card uses rather than by where it came from is what lets a post be handed
 * straight in from the feed and a comment from a thread, with nothing to
 * convert on the way. `images` and `tags` are what tell the two apart on
 * screen: a post brings its photographs and its tags along, a comment has
 * neither.
 */
export type ReplyTarget = {
  handle: string;
  avatar: number;
  body: string;
  images?: number[];
  tags?: string[];
};

/** The design's `Overlay-Action`: an 8pt backdrop blur under a #2F3237 scrim. */
const SCRIM = 'rgba(47,50,55,0.3)';
const BLUR_INTENSITY = 20;

/** The card's gutter — 8 either side of a 390 screen (Figma node 1997:24550). */
const CARD_PAD = 8;
/**
 * Card to composer. The card belongs to the thing being typed, so it sits with
 * it rather than pinned to the top of the screen — a short card stranded up
 * there with a screenful of scrim between it and the keyboard reads as two
 * unrelated panels. A card carrying a whole post is tall enough that it still
 * reaches the top of the screen on its own.
 */
const CARD_GAP = 16;
/** The close chip stands this far above the card it dismisses. */
const CLOSE_GAP = 20;
/** The photographs on the card. Small — they identify the post, not display it. */
const THUMB = 60;

/* The composer — Figma nodes 1997:24751 and 1997:25056. */
const BAR_PAD = 12;
/** The field is a box, not a line: three lines of reply fit without it growing. */
const FIELD_H = 70;
/** Bigger than the design's 24: at that size it read as an icon beside the
 *  field rather than as the person about to say something. */
const AVATAR = 30;

/** The overlay arrives with the keyboard, so it moves at about the same pace. */
const IN_MS = 220;
const OUT_MS = 160;
const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);
const EASE_IN = Easing.in(Easing.quad);
/** How far the card and the bar travel into place. */
const RISE = 12;
const FOCUS_MS = 160;

const FIELD_REST = '#EEEEEE';
const FIELD_ON = '#37876C';
const RING_ON = 'rgba(55,135,108,0.08)';
const RING_OFF = 'rgba(55,135,108,0)';

/**
 * The composer, raised — Figma node 1997:24244.
 *
 * This is the one place in the app where a comment is actually typed. The bars
 * on the post and thread pages are buttons that raise this; it owns the only
 * live `TextInput`, so the keyboard has a single owner and nothing behind it
 * ever competes for focus.
 *
 * What is being answered sits at the top of the screen rather than above the
 * keyboard: a post brings its words, its tags and its photographs with it, and
 * a card that size riding the keyboard would leave nowhere for the reply to go.
 * Pinned up there it stays in view while the composer fills the foot of the
 * screen.
 */
export function ReplyOverlay({
  visible,
  to,
  onClose,
  onSubmit,
}: {
  visible: boolean;
  to: ReplyTarget | null;
  onClose: () => void;
  onSubmit?: (text: string, to: ReplyTarget | null) => void;
}) {
  const insets = useSafeAreaInsets();
  const input = useRef<TextInput>(null);
  const [mounted, setMounted] = useState(visible);
  const [draft, setDraft] = useState('');

  /**
   * Who is being replied to, held rather than read straight from the prop: the
   * parent drops its reply target the moment it closes, and the card has to
   * keep naming them for as long as it is still on screen leaving.
   */
  const [shown, setShown] = useState<ReplyTarget | null>(to);
  useEffect(() => {
    if (visible) setShown(to);
  }, [visible, to]);

  /** 0 = gone, 1 = arrived. */
  const progress = useSharedValue(0);
  /** 0 = at rest, 1 = the field holds focus. */
  const focused = useSharedValue(0);
  const keyboard = useAnimatedKeyboard();

  useEffect(() => {
    if (visible) {
      setMounted(true);
      progress.set(
        withTiming(1, { duration: IN_MS, easing: EASE_OUT, reduceMotion: ReduceMotion.System }),
      );
      return;
    }
    progress.set(
      withTiming(
        0,
        { duration: OUT_MS, easing: EASE_IN, reduceMotion: ReduceMotion.System },
        // Only unmount once it has actually left, or it vanishes mid-fade.
        (finished) => {
          if (finished) runOnJS(setMounted)(false);
        },
      ),
    );
  }, [visible, progress]);

  // A fresh raise starts on an empty line, and the keyboard goes down with it.
  useEffect(() => {
    if (visible) {
      setDraft('');
      return;
    }
    Keyboard.dismiss();
  }, [visible]);

  const scrimStyle = useAnimatedStyle(() => ({ opacity: progress.get() }));

  const dockStyle = useAnimatedStyle(() => {
    const p = progress.get();
    return {
      opacity: p,
      transform: [
        // The keyboard already covers the bottom inset, so only the part of it
        // above the home indicator is travel the bar has to make.
        { translateY: -Math.max(0, keyboard.height.get() - insets.bottom) + RISE * (1 - p) },
      ],
    };
  });

  const ringStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(focused.get(), [0, 1], [RING_OFF, RING_ON]),
  }));
  const fieldStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(focused.get(), [0, 1], [FIELD_REST, FIELD_ON]),
  }));

  if (!mounted) return null;

  const ready = draft.trim().length > 0;

  const send = () => {
    if (!ready) return;
    onSubmit?.(draft.trim(), shown);
    onClose();
  };

  return (
    <View style={StyleSheet.absoluteFill}>
      {/* Tapping away puts it down — the scrim is the dismiss target the
          design gives it, since there is no Cancel anywhere on the screen. */}
      <AnimatedPressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss"
        onPress={onClose}
        style={[StyleSheet.absoluteFill, scrimStyle]}
      >
        {/* Android draws no blur unless a method is named; iOS ignores the prop. */}
        <BlurView
          intensity={BLUR_INTENSITY}
          tint="light"
          blurMethod="dimezisBlurView"
          style={StyleSheet.absoluteFill}
        />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: SCRIM }]} />
      </AnimatedPressable>

      {/* `box-none`, so the scrim behind it still takes a tap to dismiss
          everywhere the card and the bar are not. */}
      <Animated.View style={[styles.dock, dockStyle]} pointerEvents="box-none">
        {shown ? (
          <View style={[styles.cardStack, { marginTop: insets.top + CARD_GAP }]}>
            <ReplyCard to={shown} onClose={onClose} />
          </View>
        ) : null}

        <View style={[styles.bar, { paddingBottom: BAR_PAD + insets.bottom }]}>
          <View style={styles.row}>
            <Image source={ME_AVATAR} style={styles.me} />

            {/* The ring is a sibling rather than a shadow, so focusing never
                nudges the layout — see `theme/focusRing`. */}
            <View style={styles.fieldWrap}>
              <Animated.View style={[styles.ring, ringStyle]} pointerEvents="none" />
              <Animated.View style={[styles.field, fieldStyle]}>
                <TextInput
                  ref={input}
                  autoFocus
                  multiline
                  value={draft}
                  onChangeText={setDraft}
                  onFocus={() =>
                    focused.set(withTiming(1, { duration: FOCUS_MS, easing: EASE_OUT }))
                  }
                  onBlur={() =>
                    focused.set(withTiming(0, { duration: FOCUS_MS, easing: EASE_OUT }))
                  }
                  placeholder="Type your reply here"
                  placeholderTextColor="#6F6F6F"
                  selectionColor={CARET}
                  style={styles.input}
                />
              </Animated.View>
            </View>
          </View>

          <View style={styles.tools}>
            <View style={styles.media}>
              <PhotoAlbumRegularIcon size={20} />
              <PasterRegularIcon size={20} />
            </View>

            <SendButton ready={ready} onPress={send} />
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

/**
 * Send — Figma nodes 1997:24762 and 1997:25068.
 *
 * Grey on white until there is something to send, then the app's green with a
 * white glyph. The chip is the same 28pt action chip the post wears, so the one
 * control that commits anything is the size of every other control on the page
 * rather than a button of its own.
 */
function SendButton({ ready, onPress }: { ready: boolean; onPress: () => void }) {
  const press = usePressFeedback(ready ? PRESS_FILL.primary : PRESS_FILL.white);

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel="Send"
      accessibilityState={{ disabled: !ready }}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={onPress}
      hitSlop={10}
      style={[styles.send, press.style]}
    >
      <SendIcon size={16} color={ready ? '#FFFFFF' : '#8C8C8C'} />
    </AnimatedPressable>
  );
}

/**
 * The card naming who is being answered, with what they said quoted under it.
 *
 * It quotes them rather than just naming them because a reply raised from a
 * thread — or from the feed, where the composer covers the post entirely — can
 * be a whole screen away from the words it answers. By the time the keyboard is
 * up, the thing being replied to is behind the blur.
 *
 * A post brings its tags and its photographs with it, at a size that says which
 * post this is without trying to be the post. A comment has neither and the
 * card is just words.
 */
function ReplyCard({ to, onClose }: { to: ReplyTarget; onClose: () => void }) {
  const press = usePressFeedback(PRESS_FILL.white);

  return (
    <>
      <AnimatedPressable
        accessibilityRole="button"
        accessibilityLabel="Cancel reply"
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        onPress={onClose}
        hitSlop={10}
        style={[styles.close, press.style]}
      >
        <CloseIcon size={16} />
      </AnimatedPressable>

      <View style={styles.card}>
        <View style={styles.replyingTo}>
          <Text style={styles.replyingLabel}>Replying to</Text>
          <View style={styles.who}>
            <Image source={to.avatar} style={styles.avatar} />
            <Text style={styles.handle}>{to.handle}</Text>
          </View>
        </View>

        {/* A preview, not the post: a very long caption is cut rather than
            allowed to push the card off the top of the screen. */}
        <Text style={styles.body} numberOfLines={4}>
          {to.body}
        </Text>

        {to.tags?.length ? (
          <View style={styles.tags}>
            {to.tags.map((t) => (
              <Text key={t} style={styles.tag}>
                {t}
              </Text>
            ))}
          </View>
        ) : null}

        {to.images?.length ? (
          <View style={styles.thumbs}>
            {to.images.map((src, i) => (
              <Image key={i} source={src} style={styles.thumb} resizeMode="cover" />
            ))}
          </View>
        ) : null}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  // Held to the foot of its own column so a tall card grows upward, towards the
  // top of the screen, rather than pushing the composer down.
  cardStack: {
    flexShrink: 1,
    marginHorizontal: CARD_PAD,
    marginBottom: CARD_GAP,
    alignItems: 'flex-end',
    gap: CLOSE_GAP,
  },
  close: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 0.5,
    elevation: 1,
  },
  card: {
    alignSelf: 'stretch',
    gap: 12,
    paddingTop: 14,
    paddingBottom: 16,
    paddingHorizontal: 12,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 0.5,
    elevation: 1,
  },
  replyingTo: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  replyingLabel: { ...type(14, FONTS.medium), ...NO_TRACKING, color: '#6F6F6F' },
  who: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  avatar: { width: 24, height: 24, borderRadius: 12 },
  handle: { ...type(14, FONTS.medium), ...NO_TRACKING, color: '#121212' },
  body: { ...type(14, FONTS.medium, 21), ...NO_TRACKING, color: '#121212' },
  tags: { flexDirection: 'row', gap: 8 },
  tag: { ...type(14, FONTS.medium, 21), ...NO_TRACKING, color: '#37876C' },
  thumbs: { flexDirection: 'row', gap: 10 },
  thumb: { width: THUMB, height: THUMB, borderRadius: 12, backgroundColor: '#ECECEC' },

  // Everything the composer brings with it travels together: the card, the
  // field and the tools all ride the keyboard as one.
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0, top: 0, justifyContent: 'flex-end' },
  // The bar carries the page's own colour rather than white: it is a surface
  // the composer sits on, not a control.
  bar: { backgroundColor: '#F4F4F4', padding: BAR_PAD, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
  // Nudged down to sit with the first line of the reply rather than the top of
  // the box it is typed in.
  me: { width: AVATAR, height: AVATAR, borderRadius: AVATAR / 2, marginTop: 4 },

  fieldWrap: { flex: 1, minWidth: 0 },
  ring: {
    position: 'absolute',
    top: -RING_SPREAD,
    left: -RING_SPREAD,
    right: -RING_SPREAD,
    bottom: -RING_SPREAD,
    borderRadius: 12 + RING_SPREAD,
  },
  field: {
    height: FIELD_H,
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: '#FFFFFF',
    paddingTop: 8,
    paddingHorizontal: 12,
    overflow: 'hidden',
  },
  input: {
    flex: 1,
    padding: 0,
    textAlignVertical: 'top',
    ...type(14, FONTS.medium, 21),
    ...NO_TRACKING,
    color: '#121212',
  },

  tools: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  media: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  send: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 0.5,
    elevation: 1,
  },
});
