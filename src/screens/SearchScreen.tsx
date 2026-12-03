import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  interpolateColor,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';

import { HomeTabBar, dockTravel, type HomeTab } from '../components/HomeTabBar';
import { Reveal, REVEAL_STAGGER_MS } from '../components/Reveal';
import { EyeIcon } from '../components/icons/EyeIcon';
import { SearchIcon } from '../components/icons/SearchIcon';
import type { Post } from '../constants/feed';
import {
  DISCOVER_LEFT,
  DISCOVER_RIGHT,
  type Highlight,
  HIGHLIGHTS,
  postFor,
  type Discovery,
} from '../constants/search';
import { CARET, RING_SPREAD, useFocusRing } from '../theme/focusRing';
import { PRESS_FILL, usePressFeedback } from '../theme/press';
import { SCRIM_FROM, SCRIM_STOP, SCRIM_TO } from '../theme/scrim';
import { FONTS, NO_TRACKING, type } from '../theme/typography';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** The page's side margin — the design lays 350pt of content out on 390. */
const GUTTER = 20;
/** Between the two columns of the grid, and between the cards in each. */
const GRID_GAP = 8;
/** The wordmark row, as on the feed: the logo's height is what sets it. */
const TOP_BAR_H = 48;
/** The first row's clearance below the safe area. */
const CONTENT_TOP = 8;
/** The white edge every picture on this screen is framed in. */
const CARD_BORDER = 3;
const CARD_RADIUS = 20;

/*
 * The carousel card — Figma node 1832:27781. A fixed size rather than the
 * screen's width less its gutters: at 296 on a 390 screen the next slide shows
 * along the right edge, and that peek is what says the row moves. It wears a
 * heavier white edge and a tighter corner than the grid cards below it.
 */
const HERO_W = 296;
const HERO_H = 203;
const HERO_GAP = 14;
const HERO_BORDER = 4;
const HERO_RADIUS = 18;
/** The wash across its foot, and where the words sit in it. */
const HERO_WASH_H = 64;
const HERO_TEXT_LEFT = 11;
const HERO_TEXT_BOTTOM = 9;
/** The caption bar across the foot of a grid card. */
const CARD_FOOT_H = 39;

/** How long a slide holds before the carousel moves itself along. */
const DWELL_MS = 4200;
/**
 * How long the glide between two slides takes, and on what curve.
 *
 * Unhurried on purpose: this is movement nobody asked for, so it has to be
 * slow enough to read as the page offering something rather than as the page
 * moving under you. Eased at both ends — a slide that starts and stops at
 * speed reads as a jump however long it takes.
 */
const GLIDE_MS = 900;
/** The page indicator's dots: a plain one, and the one that has the page. */
const DOT = 6;
const DOT_ON = 14;

/**
 * Search — Figma node 1832:27772.
 *
 * The tab you land on with nothing to search for yet, so it is all invitation:
 * a field, a carousel of collections that moves itself along, and a ragged
 * two-column grid of what other people are looking at.
 *
 * Unlike the feed, everything here scrolls together: there is no pinned row to
 * come to rest against the header, so the header is simply the first thing in
 * the scroll. The dock is the one floating piece, and it answers to the gesture
 * exactly as it does on the feed.
 */
export function SearchScreen({
  tab,
  onSelectTab,
  onOpenPost,
  onOpenCanvas,
  onCompose,
}: {
  tab: HomeTab;
  onSelectTab: (tab: HomeTab) => void;
  /** A tile is a post — tapping one opens it, the same as a card in the feed. */
  onOpenPost: (post: Post) => void;
  /** A carousel slide is a place — tapping one opens its canvas. */
  onOpenCanvas: (highlight: Highlight) => void;
  /** The plus in the dock, which opens the composer. */
  onCompose: () => void;
}) {
  const insets = useSafeAreaInsets();

  /** 0 when the dock is fully out, `dockHide` when it is fully away. */
  const dockY = useSharedValue(0);
  const dockHide = dockTravel(insets.bottom);
  const lastY = useSharedValue(0);

  const onScroll = useAnimatedScrollHandler((e) => {
    const y = e.contentOffset.y;
    const dy = y - lastY.get();
    lastY.set(y);

    // Past either end the list is rubber-banding rather than the reader
    // travelling, and at the foot the spring is always upward — which without
    // this pops the dock back out every time you hit the bottom.
    const maxY = e.contentSize.height - e.layoutMeasurement.height;
    if (y < 0 || y > maxY) return;

    if (y <= 0) dockY.set(0);
    else dockY.set(Math.max(0, Math.min(dockHide, dockY.get() + dy)));
  });

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />

      {/*
        `Animated.ScrollView`, not a plain one. A `useAnimatedScrollHandler` is
        a worklet and only a scroll view Reanimated has wrapped knows how to
        call one — hand it to a plain `ScrollView` and the first scroll throws.
      */}
      <Animated.ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: insets.top + CONTENT_TOP, paddingBottom: insets.bottom + 120 },
        ]}
        onScroll={onScroll}
        scrollEventThrottle={16}
        keyboardDismissMode="on-drag"
      >
        <Reveal style={styles.topBar}>
          <Image
            source={require('../../assets/feed/wordmark.png')}
            style={styles.logo}
            resizeMode="contain"
          />
        </Reveal>

        <Reveal delayMs={REVEAL_STAGGER_MS} stretch>
          <SearchField />
        </Reveal>

        <Reveal delayMs={REVEAL_STAGGER_MS * 2} stretch>
          <Highlights onOpen={onOpenCanvas} />
        </Reveal>

        <Reveal delayMs={REVEAL_STAGGER_MS * 3} stretch>
          <View style={styles.section}>
            <View style={styles.sectionHead}>
              <Text style={styles.sectionTitle}>Curated for you</Text>
            </View>

            {/*
              Two independent columns rather than a wrapping row: the cards are
              all different heights, so a row would leave a stepped gap under
              the shorter of each pair. The split is fixed in the data, which
              is what keeps this from needing to measure anything.
            */}
            <View style={styles.grid}>
              <View style={styles.column}>
                {DISCOVER_LEFT.map((item) => (
                  <DiscoveryCard key={item.id} item={item} onOpen={onOpenPost} />
                ))}
              </View>
              <View style={styles.column}>
                {DISCOVER_RIGHT.map((item) => (
                  <DiscoveryCard key={item.id} item={item} onOpen={onOpenPost} />
                ))}
              </View>
            </View>
          </View>
        </Reveal>
      </Animated.ScrollView>

      <HomeTabBar tab={tab} onSelect={onSelectTab} onCompose={onCompose} hideY={dockY} />
    </View>
  );
}

/**
 * The field. It wears the same green stroke and spread ring the sign-up fields
 * wear, from the same hook, because it is the same kind of thing: the treatment
 * is what says a field is live, and a second one that announced itself
 * differently would read as a different control.
 *
 * Typing is accepted but nothing answers yet — there is no results screen
 * behind this. The whole pill focuses the input rather than only the text
 * inside it, so the padding and the border are not dead to touch.
 */
function SearchField() {
  const ring = useFocusRing();
  const input = useRef<TextInput>(null);
  const [query, setQuery] = useState('');

  return (
    <View style={styles.fieldWrap}>
      <Animated.View style={[styles.fieldRing, ring.ringStyle]} pointerEvents="none" />
      <Pressable onPress={() => input.current?.focus()}>
        <Animated.View style={[styles.field, ring.strokeStyle]} pointerEvents="box-none">
          <SearchIcon size={14} color="#6F6F6F" />
          <TextInput
            ref={input}
            value={query}
            onChangeText={setQuery}
            placeholder="Search for friends, creators, content"
            placeholderTextColor="#6F6F6F"
            selectionColor={CARET}
            cursorColor={CARET}
            returnKeyType="search"
            autoCorrect={false}
            onFocus={ring.focus}
            onBlur={ring.blur}
            style={styles.fieldInput}
          />
        </Animated.View>
      </Pressable>
    </View>
  );
}

/**
 * The collections carousel and its page indicator.
 *
 * It moves itself along every `DWELL_MS` and turns around at each end rather
 * than wrapping: rewinding from the last slide to the first sweeps the whole
 * row past the eye, which reads as a glitch rather than as a step. Touching it
 * stops the timer — being carried off the slide you are looking at is the one
 * thing an auto-advancing carousel must not do — and it picks up again once the
 * gesture is over.
 *
 * The dots are driven by the scroll offset itself, not by the page number, so
 * they widen and colour continuously as a slide travels rather than snapping
 * when it lands.
 */
function Highlights({ onOpen }: { onOpen: (item: Highlight) => void }) {
  const ref = useRef<ScrollView>(null);
  /** The live scroll offset, for the dots. Written from the scroll worklet. */
  const x = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => x.set(e.contentOffset.x));

  const stride = HERO_W + HERO_GAP;

  /** Where the carousel is, and which way it is walking. */
  const page = useRef(0);
  const dir = useRef(1);
  const [held, setHeld] = useState(false);
  /** The frame request driving the current glide, if one is running. */
  const frame = useRef<number | null>(null);

  const stop = useCallback(() => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
  }, []);

  /**
   * Walk the carousel to an offset over `GLIDE_MS`, on our own curve.
   *
   * Frame by frame with `animated: false`, rather than handing the whole move
   * to `scrollTo({animated: true})` — whose curve is fixed, brisk, and arrives
   * before the eye has followed it. Reanimated's own `scrollTo` worklet looked
   * like the tidier way to do this and is the reason the carousel stopped
   * moving at all: driven from a `useDerivedValue` it pins the offset to the
   * value it is given and swallows every other scroll, the imperative ones
   * included. Sixty `scrollTo`s across a second, a few times a minute, is not
   * worth being clever about.
   */
  const glideTo = useCallback(
    (to: number) => {
      stop();
      const from = x.get();
      const started = Date.now();

      const step = () => {
        const p = Math.min(1, (Date.now() - started) / GLIDE_MS);
        // Ease in and out — a slide that starts and stops at speed reads as a
        // jump however long it takes.
        const eased = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        ref.current?.scrollTo({ x: from + (to - from) * eased, animated: false });
        frame.current = p < 1 ? requestAnimationFrame(step) : null;
      };

      frame.current = requestAnimationFrame(step);
    },
    [stop, x],
  );

  useEffect(() => {
    if (held || HIGHLIGHTS.length < 2) return;
    const timer = setInterval(() => {
      let next = page.current + dir.current;
      if (next > HIGHLIGHTS.length - 1) {
        dir.current = -1;
        next = HIGHLIGHTS.length - 2;
      } else if (next < 0) {
        dir.current = 1;
        next = 1;
      }
      page.current = next;
      glideTo(next * stride);
    }, DWELL_MS);
    return () => clearInterval(timer);
  }, [held, stride, glideTo]);

  // Nothing should outlive the screen holding a frame request.
  useEffect(() => stop, [stop]);

  /**
   * A finger takes precedence over the timer, so the glide is dropped where it
   * stands rather than finishing underneath the gesture and fighting it.
   */
  const grab = useCallback(() => {
    stop();
    setHeld(true);
  }, [stop]);

  /**
   * Wherever a gesture leaves it is where it carries on from, and in whichever
   * direction it was already walking unless it has been left at an end.
   */
  const settle = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      page.current = Math.round(e.nativeEvent.contentOffset.x / stride);
      if (page.current >= HIGHLIGHTS.length - 1) dir.current = -1;
      else if (page.current <= 0) dir.current = 1;
      setHeld(false);
    },
    [stride],
  );

  return (
    <View style={styles.highlights}>
      <Animated.ScrollView
        ref={ref}
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={stride}
        snapToAlignment="start"
        disableIntervalMomentum
        onScroll={onScroll}
        scrollEventThrottle={16}
        onScrollBeginDrag={grab}
        // Both, because a slow drag that comes to rest on its own never sends
        // a momentum end and the carousel would stay stopped for good.
        onScrollEndDrag={settle}
        onMomentumScrollEnd={settle}
        contentContainerStyle={styles.highlightRow}
      >
        {HIGHLIGHTS.map((item) => (
          /* A press that turns into a drag is cancelled by the scroll view
             before `onPress` runs, so swiping the carousel cannot open one. */
          <Pressable
            key={item.id}
            accessibilityRole="button"
            accessibilityLabel={`${item.title}. ${item.blurb}`}
            onPress={() => onOpen(item)}
            style={styles.hero}
          >
            <Image source={item.image} style={styles.heroImage} resizeMode="cover" />

            <View style={styles.heroCaption} pointerEvents="none">
              {/* The stories' wash, so a white title stays legible over any
                  photo — see `theme/scrim`. */}
              <LinearGradient
                colors={[SCRIM_FROM, SCRIM_TO]}
                locations={[0, SCRIM_STOP]}
                style={StyleSheet.absoluteFill}
              />
              <Text style={styles.heroTitle}>{item.title}</Text>
              <Text style={styles.heroBlurb}>{item.blurb}</Text>
            </View>
          </Pressable>
        ))}
      </Animated.ScrollView>

      {HIGHLIGHTS.length > 1 ? (
        <View style={styles.dots}>
          {HIGHLIGHTS.map((item, i) => (
            <Dot key={item.id} index={i} x={x} stride={stride} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** One page dot, as wide and as green as the slide is close to being the page. */
function Dot({ index, x, stride }: { index: number; x: SharedValue<number>; stride: number }) {
  const style = useAnimatedStyle(() => {
    // 0 while this slide is the page, 1 once a whole slide away.
    const away = Math.min(Math.abs(x.get() / stride - index), 1);
    return {
      width: DOT_ON - (DOT_ON - DOT) * away,
      backgroundColor: interpolateColor(away, [0, 1], ['#37876C', '#D4D4D4']),
    };
  });

  return <Animated.View style={[styles.dot, style]} />;
}

/** One tile of the grid: the picture, whose it is, and how many have seen it. */
function DiscoveryCard({
  item,
  onOpen,
}: {
  item: Discovery;
  onOpen: (post: Post) => void;
}) {
  const press = usePressFeedback();

  return (
    <AnimatedPressable
      accessibilityRole="imagebutton"
      accessibilityLabel={`${item.handle}'s post, ${item.views} views`}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      // Built on the tap rather than held in the list: the post behind a tile
      // is derived from the tile, so there is nothing to keep in step.
      onPress={() => onOpen(postFor(item))}
      style={[styles.card, { height: item.height }, press.style]}
    >
      <Image source={item.image} style={styles.cardImage} resizeMode="cover" />

      <View style={styles.cardFoot} pointerEvents="none">
        <LinearGradient
          colors={[SCRIM_FROM, SCRIM_TO]}
          locations={[0, SCRIM_STOP]}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.cardFootRow}>
          <Image source={item.avatar} style={styles.cardAvatar} />
          <View style={styles.views}>
            <EyeIcon size={13} />
            <Text style={styles.viewCount}>{item.views}</Text>
          </View>
        </View>
      </View>
    </AnimatedPressable>
  );
}

const FILL = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F4F4F4' },
  // No `gap`: the design does not space these evenly — the field sits close
  // under the wordmark and the rest of the page is looser — so each block
  // carries its own clearance instead. The carousel bleeds past the gutter and
  // pads itself, so the page cannot pad it or the slides would stop short of
  // the screen edge.
  scroll: {},

  topBar: { paddingHorizontal: GUTTER },
  logo: { width: 86, height: TOP_BAR_H },

  fieldWrap: { marginTop: 10, marginHorizontal: GUTTER },
  // Outside the field, the way a box-shadow spread would be, so focusing never
  // nudges the layout.
  fieldRing: {
    position: 'absolute',
    top: -RING_SPREAD,
    left: -RING_SPREAD,
    right: -RING_SPREAD,
    bottom: -RING_SPREAD,
    borderRadius: 999,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    borderRadius: 50,
    // Always 1pt so the stroke can appear without resizing the field; at rest
    // it is simply transparent.
    borderWidth: 1,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 0.5,
    elevation: 1,
  },
  fieldInput: {
    // Fills the pill rather than sitting centred in it, so the top and bottom
    // of the field are not dead to touch.
    flex: 1,
    height: 48,
    ...type(12, FONTS.medium),
    ...NO_TRACKING,
    color: '#121212',
  },

  highlights: { marginTop: 22, gap: 12 },
  highlightRow: { flexDirection: 'row', gap: HERO_GAP, paddingHorizontal: GUTTER },
  hero: {
    width: HERO_W,
    height: HERO_H,
    // The same white frame the grid cards wear. The design draws this one
    // dashed and a shade wider; on the screen, next to twelve solid ones, that
    // read as a card that had not finished loading.
    borderRadius: HERO_RADIUS,
    borderWidth: HERO_BORDER,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 1,
    elevation: 1,
  },
  heroImage: { ...FILL, width: '100%', height: '100%' },
  heroCaption: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    gap: 4,
    height: HERO_WASH_H,
    justifyContent: 'flex-end',
    paddingLeft: HERO_TEXT_LEFT,
    // Enough to keep the blurb off the rounded corner, and no more — the copy
    // is a single line and any more of an inset wraps it and unseats the title.
    paddingRight: 16,
    paddingBottom: HERO_TEXT_BOTTOM,
  },
  heroTitle: { ...type(14, FONTS.medium), ...NO_TRACKING, color: '#FFFFFF' },
  heroBlurb: { ...type(12, FONTS.medium), ...NO_TRACKING, color: 'rgba(255,255,255,0.8)' },

  dots: { flexDirection: 'row', alignSelf: 'center', alignItems: 'center', gap: 5 },
  dot: { height: DOT, borderRadius: DOT / 2 },

  section: { marginTop: 24, gap: 14, paddingHorizontal: GUTTER },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { ...type(14, FONTS.medium), ...NO_TRACKING, color: '#121212' },

  grid: { flexDirection: 'row', gap: GRID_GAP },
  column: { flex: 1, gap: GRID_GAP },

  card: {
    borderRadius: CARD_RADIUS,
    borderWidth: CARD_BORDER,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 1,
    elevation: 1,
  },
  cardImage: { ...FILL, width: '100%', height: '100%' },
  cardFoot: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: CARD_FOOT_H,
    justifyContent: 'flex-end',
    paddingHorizontal: 8,
    paddingBottom: 7,
  },
  cardFootRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardAvatar: { width: 16, height: 16, borderRadius: 8 },
  views: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  viewCount: {
    ...type(12, FONTS.semibold),
    letterSpacing: -0.24,
    color: '#FFFFFF',
  },
});
