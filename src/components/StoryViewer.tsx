import { useCallback, useEffect, useState } from 'react';
import {
  Image,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedKeyboard,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { LIKED, LoveBurst, useLoveBurst } from './LoveBurst';
import { useToast } from './Toast';
import { CloseIcon } from './icons/CloseIcon';
import { HeartFilledIcon } from './icons/HeartFilledIcon';
import { HeartIcon } from './icons/HeartIcon';
import { PlaylistIcon } from './icons/PlaylistIcon';
import { SendIcon } from './icons/SendIcon';
import { ThreeCirclesIcon } from './icons/ThreeCirclesIcon';
import { EmojiBurst, STORY_EMOJI, useEmojiBurst } from './StoryReaction';
import type { Story } from '../constants/feed';
import { CARET } from '../theme/focusRing';
import { PRESS_FILL, usePressFeedback } from '../theme/press';
import { SCRIM_FROM, SCRIM_STOP, SCRIM_TO } from '../theme/scrim';
import { FONTS, NO_TRACKING, type } from '../theme/typography';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * The tile the viewer grows out of, as the rail last had it on screen.
 *
 * It carries more than a rectangle because the rail's tiles are never in one
 * fixed state: they are somewhere between a 91×119 card and a 32pt circle, and
 * the caption and badge on them are somewhere between there and gone. All five
 * numbers are read off the rail in the same worklet that measures it, so what
 * the viewer starts from is exactly what the reader tapped — a half-collapsed
 * tile opens from a half-collapsed tile.
 */
export type StoryOrigin = {
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
  /** The tile's caption and badge opacity at the moment of the tap, 1→0. */
  caption: number;
  badge: number;
};

/* ── The shape at each end of the morph ─────────────────────────────────── */

/** The white edge a rail tile wears, which the full view does not. */
const BORDER = 3;
/** The full view's own corner radius — Figma node 1832:25660. */
const RADIUS = 12;

/* The bottom bar, from Figma node 1832:25683. On a 390×844 frame these add up
   to the designed 108pt: 10 + 48 + 16 + the 34pt home indicator inset. */
const BAR_TOP_PAD = 10;
const REPLY_H = 48;
const BAR_BOTTOM_PAD = 16;

/*
  The reply field, once it is being typed into.

  It grows with the message and then stops: 63 is as tall as it is allowed to
  get, and past that the text scrolls inside it. A field that kept growing would
  climb the photograph it is meant to sit under — this is a story, not a
  composer, and the reply is a line or two by the time it is worth sending.

  The corner softens as it grows. At 48 it is a capsule, which is what a
  single-line field should be; held at that radius while it stretches it reads
  as a stadium with paragraphs in it, so the radius comes in to the file's own
  20 by the time it is full.
*/
const REPLY_MAX_H = 63;
/** Across and down, off the Figma frame. */
const REPLY_PAD_H = 16;
const REPLY_PAD_V = 12;
const REPLY_RADIUS = REPLY_H / 2;
const REPLY_RADIUS_TALL = 20;
/** One line of 14pt Inter Display, which is the field's floor. */
const REPLY_LINE = 18;
/** The tallest the text itself may be before it starts scrolling. */
const REPLY_TEXT_MAX = REPLY_MAX_H - REPLY_PAD_V * 2;
/** How quickly the field takes a new height. Quick: it is following a keystroke. */
const GROW_MS = 160;
/** The strip of ground the design leaves between the photo and the bar. */
const BAR_GAP = 10;
/** The header row's clearance below the status bar (Figma: y=77 under a 60pt bar). */
const HEADER_TOP = 18;
/**
 * The band of wash the header sits on, measured from the status bar down: the
 * 40pt avatar row plus its clearance, and a little beyond for the ramp to reach
 * nothing in.
 */
const HEADER_SCRIM_H = HEADER_TOP + 40 + 44;
/** The inset the header row and the reply row share. */
const PAD = 20;

/* ── The morph itself ───────────────────────────────────────────────────── */

/**
 * Opening eases out: it is the half with something to show — the photo
 * un-cropping — so it should arrive early and settle.
 *
 * Closing is the slower of the two, which is the opposite of the usual rule and
 * deliberate here. The contraction has to be *read* as the full view going back
 * into the tile it came from, and a card crossing most of the screen in a
 * quarter of a second reads as the view being switched off and the feed
 * appearing behind it. At 440ms the shrink is slow enough to follow all the way
 * home.
 *
 * It eases in and out rather than in. A pure ease-in leaves at nothing and
 * arrives at full speed, so the card slams into the rail; symmetric easing
 * leaves slowly, covers the distance in the middle, and settles onto the tile.
 */
const OPEN_MS = 380;
const CLOSE_MS = 440;
const OPEN_EASE = Easing.out(Easing.cubic);
// Reanimated's built-in `inOut` is as weak as CSS's `ease-in-out` — the motion
// barely reads as eased at all. This is the standard strong in-out curve.
const CLOSE_EASE = Easing.bezier(0.77, 0, 0.175, 1);
/** Under "reduce motion" the view simply appears, at full size, in a blink. */
const REDUCED_MS = 120;

/** Where the tile's own caption has gone. Early — it is the thing that would
    otherwise sit legibly in the middle of a growing photograph. */
const CAPTION_GONE = 0.28;
/** Where the ground behind the card has fully covered the feed. */
const GROUND_IN = 0.5;
/** The back half, where the chrome arrives once the card is most of the way out. */
const CHROME_IN = 0.5;

/**
 * A story, full screen — Figma node 1832:25659.
 *
 * It is not a screen that is pushed. Tapping a tile in the rail grows *that
 * tile* into this view: the same photograph, laid out at its real width and
 * height the whole way rather than scaled, so `resizeMode="cover"` re-crops it
 * frame by frame and a 91pt card opens into a full-bleed picture instead of a
 * thumbnail being blown up. The white edge is given up on the way out and taken
 * back on the way in, and the tile's caption fades off it as it goes, so what
 * the reader follows is one object changing size — never a card being replaced
 * by a page.
 *
 * Everything that is only true of the full view — the header row, the reply
 * bar, the ground behind the photo — is painted over the card rather than
 * inside it, and arrives in the back half of the morph. Inside the card it
 * would be squeezed into a 91pt box for the first half of the animation.
 *
 * Mount it to open it; it plays the morph on mount and calls `onClose` only
 * once the closing morph has finished, so the caller's job is a piece of state
 * that is either a story or `null`.
 */
export function StoryViewer({
  story,
  origin,
  onClose,
}: {
  story: Story;
  origin: StoryOrigin;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const reduced = useReducedMotion();

  /**
   * The reaction. `reacted` is the reader's choice and is set on the tap
   * itself, so it holds whatever the burst is doing or is interrupted doing.
   */
  const burst = useEmojiBurst();
  const [reacted, setReacted] = useState<number | null>(null);
  const toast = useToast();

  const react = useCallback(
    (i: number) => {
      setReacted(i);
      burst.fire(i);
      // The burst is over the photograph and gone in under a second, and the
      // bar behind it only dims the two the reader did not pick. Neither of
      // those says the reaction *went* anywhere, which is the one thing the
      // reader cannot see for themselves.
      toast('Reaction sent');
    },
    [burst, toast],
  );

  /**
   * The love. Its own state rather than the story's: there is no server to hear
   * back from, and it has to turn on the frame of the tap.
   */
  const love = useLoveBurst();
  const [loved, setLoved] = useState(false);

  const toggleLove = useCallback(() => {
    const next = !loved;
    setLoved(next);
    love.pop();
    // Hearts and a word only on the way in — the same rule the post's like
    // follows, from the same burst. Taking a love back is a correction, and a
    // correction that announces itself reads as the interface making a point.
    if (next) {
      love.fire();
      toast('Love sent');
    }
  }, [love, loved, toast]);

  /** The keyboard, for lifting the bar off it while a reply is being typed. */
  const keyboard = useAnimatedKeyboard();

  const barH = BAR_TOP_PAD + REPLY_H + BAR_BOTTOM_PAD + insets.bottom;
  /** The photo's height: everything the bar and the strip above it do not take. */
  const imgH = H - barH - BAR_GAP;

  /**
   * Where the morph starts. Under "reduce motion" that is the finished view
   * itself, so the only thing left to animate is the opacity — the card never
   * travels or changes size.
   */
  const from: StoryOrigin = reduced
    ? { x: 0, y: 0, width: W, height: imgH, radius: RADIUS, caption: 0, badge: 0 }
    : origin;

  /** 0 = still the tile in the rail, 1 = the full view. */
  const p = useSharedValue(0);

  useEffect(() => {
    p.set(
      withTiming(1, {
        duration: reduced ? REDUCED_MS : OPEN_MS,
        easing: reduced ? Easing.linear : OPEN_EASE,
      }),
    );
  }, [p, reduced]);

  /**
   * Closing runs the same morph backwards and only then tells the caller, which
   * is what keeps the unmount from cutting the shrink off halfway. The `done`
   * guard matters: an animation that is interrupted rather than finished must
   * not report a close.
   */
  const dismiss = useCallback(() => {
    p.set(
      withTiming(
        0,
        {
          duration: reduced ? REDUCED_MS : CLOSE_MS,
          easing: reduced ? Easing.linear : CLOSE_EASE,
        },
        (done) => {
          'worklet';
          if (done) runOnJS(onClose)();
        },
      ),
    );
  }, [onClose, p, reduced]);

  /**
   * The card: real width, height and position, never a scale. The same reason
   * the rail collapses this way — a scaled photo squashes and the white edge
   * thins, where a re-laid-out one simply re-crops.
   */
  const card = useAnimatedStyle(() => {
    const t = p.get();
    return {
      left: interpolate(t, [0, 1], [from.x, 0]),
      top: interpolate(t, [0, 1], [from.y, 0]),
      width: interpolate(t, [0, 1], [from.width, W]),
      height: interpolate(t, [0, 1], [from.height, imgH]),
      borderRadius: interpolate(t, [0, 1], [from.radius, RADIUS]),
      padding: interpolate(t, [0, 1], [BORDER, 0]),
    };
  });

  // The photo's corners: inside the white edge while there is one, and the
  // card's own radius once the edge has gone.
  const clip = useAnimatedStyle(() => ({
    borderRadius: interpolate(p.get(), [0, 1], [Math.max(from.radius - BORDER, 0), RADIUS]),
  }));

  const badge = useAnimatedStyle(() => ({
    opacity: from.badge * interpolate(p.get(), [0, CAPTION_GONE], [1, 0], Extrapolation.CLAMP),
  }));
  const caption = useAnimatedStyle(() => ({
    opacity: from.caption * interpolate(p.get(), [0, CAPTION_GONE], [1, 0], Extrapolation.CLAMP),
  }));

  /** The wash under the header, which arrives with the header and nothing else. */
  const headerScrim = useAnimatedStyle(() => ({
    opacity: interpolate(p.get(), [CHROME_IN, 1], [0, 1], Extrapolation.CLAMP),
  }));

  /** The feed going out behind the card, in the page's own colour. */
  const ground = useAnimatedStyle(() => ({
    opacity: interpolate(p.get(), [0, GROUND_IN], [0, 1], Extrapolation.CLAMP),
  }));

  // The chrome arrives with a few points of travel rather than a bare fade, so
  // the header settles down onto the photo and the bar rises onto the ground.
  const header = useAnimatedStyle(() => {
    const t = interpolate(p.get(), [CHROME_IN, 1], [0, 1], Extrapolation.CLAMP);
    return { opacity: t, transform: [{ translateY: (1 - t) * -8 }] };
  });
  const bar = useAnimatedStyle(() => {
    const t = interpolate(p.get(), [CHROME_IN, 1], [0, 1], Extrapolation.CLAMP);
    // The bar already reserves the home-indicator inset, and the keyboard
    // covers that ground itself — so it only has to rise by the difference, or
    // it would leave a band of wash between itself and the keys.
    const lift = Math.max(0, keyboard.height.get() - insets.bottom);
    return { opacity: t, transform: [{ translateY: (1 - t) * 12 - lift }] };
  });

  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.ground, ground]} />

      <Animated.View style={[styles.card, card]}>
        {/*
          The clipping sits one level in from the shadow, exactly as it does on
          a rail tile: a view that both casts a shadow and clips its bounds
          cancels its own shadow on iOS.
        */}
        <Animated.View style={[styles.clip, clip]}>
          <Image source={story.image} style={styles.photo} resizeMode="cover" />

          {/*
            Legibility for the header, and nothing more. Figma gives the two
            secondary lines a 25%% drop shadow and leaves it at that, which holds
            up over the dark grass it was drawn on and disappears entirely over
            a photograph of clouds — and every story in the rail is a different
            photograph.

            It is the feed's own scrim (see `theme/scrim`) turned upside down,
            but held well off the top of the screen and ramped up from nothing:
            the status bar's clock is dark here, as the design has it, so the
            one place this wash must not reach is behind it. So the band starts
            under the safe area, reaches its full strength across the row, and
            is gone again before the picture proper begins.
          */}
          <Animated.View
            style={[styles.headerScrim, { top: insets.top, height: HEADER_SCRIM_H }, headerScrim]}
            pointerEvents="none"
          >
            <LinearGradient
              colors={[SCRIM_FROM, 'rgba(18,18,18,0.34)', SCRIM_FROM]}
              locations={[0, 0.34, 1]}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>

          {/* The tile's own badge and caption, carried across so the first
              frames of the morph are the tile and not something else. */}
          <Animated.Image source={story.avatar} style={[styles.tileAvatar, badge]} />
          <Animated.View style={[styles.tileCaption, caption]}>
            <LinearGradient
              colors={[SCRIM_FROM, SCRIM_TO]}
              locations={[0, SCRIM_STOP]}
              style={StyleSheet.absoluteFill}
            />
            <Text style={styles.tileHandle} numberOfLines={1}>
              {story.handle}
            </Text>
          </Animated.View>
        </Animated.View>
      </Animated.View>

      {/* Over the card, not in it — see the note on the component. */}
      <Animated.View
        style={[styles.header, { top: insets.top + HEADER_TOP }, header]}
        pointerEvents="box-none"
      >
        <View style={styles.who}>
          <Image source={story.avatar} style={styles.avatar} />
          <View style={styles.lines}>
            <View style={styles.nameRow}>
              <Text style={styles.handle}>{story.handle}</Text>
              <Text style={styles.ago}>{story.ago}</Text>
            </View>
            <View style={styles.trackRow}>
              <PlaylistIcon size={14} color="#FFFFFF" />
              <Text style={styles.track} numberOfLines={1}>
                {story.track}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.actions}>
          <ThreeCirclesIcon size={20} color="#FFFFFF" />
          <CloseButton onPress={dismiss} />
        </View>
      </Animated.View>

      <Animated.View
        style={[styles.bar, { paddingBottom: BAR_BOTTOM_PAD + insets.bottom }, bar]}
        pointerEvents="box-none"
      >
        {/*
          The design's wash under the bar. It reaches the page's colour just
          over halfway up, which is what keeps the row legible on a screen where
          the photo runs further down than it does here.
        */}
        <LinearGradient
          colors={['rgba(244,244,244,0)', 'rgba(244,244,244,0.9)']}
          locations={[0, 0.55943]}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />

        {/* Bottom-aligned, so that the button on the right stays level with the
            foot of the field as the field grows up away from it. */}
        <View style={styles.barRow}>
          <ReplyField
            emoji={
              <View style={styles.emoji}>
                {STORY_EMOJI.map((source, i) => (
                  <Emoji
                    key={i}
                    source={source}
                    picked={reacted === i}
                    dimmed={reacted !== null && reacted !== i}
                    onPress={() => react(i)}
                  />
                ))}
              </View>
            }
            onSend={() => toast('Reply sent')}
            idle={
              <View>
                <AnimatedPressable
                  accessibilityRole="button"
                  accessibilityLabel="Love story"
                  accessibilityState={{ selected: loved }}
                  onPress={toggleLove}
                  style={styles.like}
                >
                  <Animated.View style={love.icon}>
                    {loved ? (
                      <HeartFilledIcon size={26} color={LIKED} />
                    ) : (
                      <HeartIcon size={26} color="#6F6F6F" />
                    )}
                  </Animated.View>
                </AnimatedPressable>

                {/* Outside the button: it is drawn at 80% opacity and would
                    hand that down to every heart it threw. */}
                <LoveBurst t={love.t} shot={love.shot} left={22} top={22} />
              </View>
            }
          />
        </View>
      </Animated.View>

      {/*
        Over the bar it was fired from, and over the photograph — the burst is
        the one thing here that is allowed in front of the story. It takes no
        touches, so the story stays tappable the whole way through.
      */}
      <EmojiBurst t={burst.t} shot={burst.shot} />
    </View>
  );
}

/**
 * The story's reply field — Figma node 2013:18386.
 *
 * At rest it is the design's capsule with the three reactions sitting in its
 * right-hand end. Touched, the reactions step aside, the field takes the whole
 * width, and the love button is replaced by a send: what is to the right of a
 * field being typed into should be the thing that finishes it.
 *
 * It grows with the message and stops at `REPLY_MAX_H`, after which the text
 * scrolls inside it. The height is animated rather than snapped because it
 * changes on a keystroke, and a field that jumps a line taller mid-word pulls
 * the eye off what is being written.
 *
 * `onContentSizeChange` measures the text, not the box, so the padding is added
 * back here — the box is the text plus its own air, floored at the resting
 * height so an empty field is the capsule the design draws.
 */
function ReplyField({
  emoji,
  idle,
  onSend,
}: {
  /** The three reactions, shown only while the field is untouched. */
  emoji: React.ReactNode;
  /** What sits to the right of an untouched field — the love button. */
  idle: React.ReactNode;
  onSend: (text: string) => void;
}) {
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState('');
  const ready = text.trim().length > 0;

  /** The box's height, animated. Starts and stays at the resting height. */
  const h = useSharedValue(REPLY_H);

  const measure = useCallback(
    (content: number) => {
      const textH = Math.min(Math.max(content, REPLY_LINE), REPLY_TEXT_MAX);
      const next = Math.min(Math.max(textH + REPLY_PAD_V * 2, REPLY_H), REPLY_MAX_H);
      h.set(withTiming(next, { duration: GROW_MS, easing: OPEN_EASE }));
    },
    [h],
  );

  const send = useCallback(() => {
    if (!ready) return;
    onSend(text.trim());
    setText('');
    h.set(withTiming(REPLY_H, { duration: GROW_MS, easing: OPEN_EASE }));
    Keyboard.dismiss();
  }, [h, onSend, ready, text]);

  const box = useAnimatedStyle(() => {
    const t = h.get();
    return {
      height: t,
      borderRadius: interpolate(
        t,
        [REPLY_H, REPLY_MAX_H],
        [REPLY_RADIUS, REPLY_RADIUS_TALL],
        Extrapolation.CLAMP,
      ),
    };
  });

  return (
    <>
      <Animated.View style={[styles.reply, box]}>
        <TextInput
          style={styles.replyInput}
          value={text}
          onChangeText={setText}
          onContentSizeChange={(e) => measure(e.nativeEvent.contentSize.height)}
          onFocus={() => setTyping(true)}
          onBlur={() => setTyping(false)}
          placeholder="Send a reply"
          placeholderTextColor="#6F6F6F"
          selectionColor={CARET}
          cursorColor={CARET}
          multiline
          // Past the maximum height the field stops growing and this is what
          // lets the reader back through what they have already written.
          scrollEnabled
          returnKeyType="default"
          accessibilityLabel="Send a reply"
        />
        {typing ? null : emoji}
      </Animated.View>

      {typing ? <SendButton ready={ready} onPress={send} /> : idle}
    </>
  );
}

/** The send button, which stands in for the love button while a reply is open. */
function SendButton({ ready, onPress }: { ready: boolean; onPress: () => void }) {
  const press = usePressFeedback(ready ? PRESS_FILL.primary : PRESS_FILL.white);

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel="Send reply"
      accessibilityState={{ disabled: !ready }}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={onPress}
      style={[styles.like, ready && styles.sendReady, press.style]}
    >
      {/* A white disc with a grey arrow until there is something to send, and
          then the app's green with the arrow reversed out of it — the same
          promotion every other primary action in the file makes. */}
      <SendIcon size={24} color={ready ? '#FFFFFF' : '#6F6F6F'} />
    </AnimatedPressable>
  );
}

/**
 * One emoji in the reply bar.
 *
 * Its own touch target rather than three images inside the row's: at 22pt they
 * are half the 44pt minimum, so the glyphs stay the size the design drew them
 * and the reachable area is widened around them instead.
 */
function Emoji({
  source,
  picked,
  dimmed,
  onPress,
}: {
  source: number;
  picked: boolean;
  dimmed: boolean;
  onPress: () => void;
}) {
  const press = usePressFeedback();

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel="React to story"
      accessibilityState={{ selected: picked }}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={onPress}
      hitSlop={10}
      style={press.style}
    >
      {/* The one the reader chose stays at full strength and the other two
          step back, so the bar carries the choice once the burst has gone. */}
      <Image source={source} style={[styles.emojiGlyph, dimmed && styles.emojiIdle]} />
    </AnimatedPressable>
  );
}

/** The close button, the one control here that has to be findable by touch. */
function CloseButton({ onPress }: { onPress: () => void }) {
  const press = usePressFeedback(PRESS_FILL.white);

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel="Close story"
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={onPress}
      // A 33pt button is under the 44pt minimum by design, so the touch area is
      // widened rather than the circle.
      hitSlop={10}
      style={[styles.close, press.style]}
    >
      <CloseIcon size={17} />
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  ground: { backgroundColor: '#F4F4F4' },

  headerScrim: { position: 'absolute', left: 0, right: 0 },

  card: {
    position: 'absolute',
    // The white edge is the card's own background with the photo inset by
    // `padding`, the same way a rail tile is built — which is what lets the
    // edge be given up smoothly rather than switched off.
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 0.5,
    elevation: 1,
  },
  clip: { flex: 1, overflow: 'hidden' },
  photo: { width: '100%', height: '100%' },

  /* What the tile brought with it. Positioned exactly as the rail has them,
     less the border, because these hang off the clip and Yoga insets an
     absolute child by its parent's padding. */
  tileAvatar: { position: 'absolute', left: 8 - BORDER, top: 6 - BORDER, width: 23, height: 23 },
  tileCaption: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 29,
    justifyContent: 'flex-end',
    paddingHorizontal: 6,
    paddingBottom: 7,
    overflow: 'hidden',
  },
  tileHandle: {
    ...type(10, FONTS.medium),
    ...NO_TRACKING,
    color: '#FFFFFF',
    textShadowColor: 'rgba(0,0,0,0.2)',
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 4,
  },

  header: {
    position: 'absolute',
    left: PAD,
    right: PAD,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  who: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  avatar: { width: 40, height: 40, borderRadius: 20 },
  lines: { gap: 4 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  // The shadow is Figma's, lifted from the two lines below — the handle is the
  // one string here the design leaves bare, and it is also the largest, so it
  // is the most obviously wrong when it washes out.
  handle: {
    ...type(14, FONTS.medium),
    ...NO_TRACKING,
    color: '#FFFFFF',
    textShadowColor: 'rgba(0,0,0,0.25)',
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 4,
  },
  // The shadow is Figma's own on these two nodes, and it is what carries them
  // over a photograph that could be any colour at all.
  ago: {
    ...type(12, FONTS.medium),
    ...NO_TRACKING,
    color: 'rgba(255,255,255,0.8)',
    textShadowColor: 'rgba(0,0,0,0.25)',
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 4,
  },
  trackRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  track: {
    ...type(12, FONTS.medium),
    ...NO_TRACKING,
    color: 'rgba(255,255,255,0.8)',
    textShadowColor: 'rgba(0,0,0,0.25)',
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 4,
  },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  close: {
    width: 33,
    height: 33,
    borderRadius: 33 / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    opacity: 0.8,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 0.786 },
    shadowRadius: 0.393,
    elevation: 1,
  },

  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: BAR_TOP_PAD,
  },
  barRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: PAD },
  reply: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: REPLY_PAD_H,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 0.5,
    elevation: 1,
  },
  /*
    No vertical padding of its own: the box centres it while it is short and
    the box's own padding is what shows above and below once it has grown. An
    input padded here instead would sit its single line against the top of a
    48pt capsule, because a multiline field on iOS lays its text out from the
    top however much room it is given.
  */
  replyInput: {
    flex: 1,
    maxHeight: REPLY_TEXT_MAX,
    padding: 0,
    ...type(14, FONTS.medium),
    ...NO_TRACKING,
    color: '#121212',
  },
  emoji: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  // Sized explicitly: these are 72px exports RN reads as 1x, so without both
  // dimensions they would lay themselves out at 72pt.
  emojiGlyph: { width: 22, height: 22 },
  // Only once something has been picked — until then all three are equal.
  emojiIdle: { opacity: 0.45 },
  sendReady: { backgroundColor: '#37876C', opacity: 1 },
  like: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    opacity: 0.8,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1.048 },
    shadowRadius: 0.524,
    elevation: 1,
  },
});
