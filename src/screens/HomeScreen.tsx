import { useCallback, useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
} from 'react-native-reanimated';

import { useBookmarkPicker } from '../components/BookmarkPicker';
import { HomeTabBar, dockTravel, type HomeTab } from '../components/HomeTabBar';
import { PostCard } from '../components/PostCard';
import { Reveal, REVEAL_STAGGER_MS } from '../components/Reveal';
import { StoryRail, STORY_RAIL_REST_H } from '../components/StoryRail';
import { StoryViewer, type StoryOrigin } from '../components/StoryViewer';
import { BellRingingIcon } from '../components/icons/BellRingingIcon';
import {
  FEED_FILTERS,
  FOR_YOU,
  POSTS,
  type FeedCategory,
  type FeedFilter,
  type Post,
  type Story,
} from '../constants/feed';
import { PRESS_FILL, usePressFeedback } from '../theme/press';
import { FONTS, NO_TRACKING, type } from '../theme/typography';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Gap between each post as it arrives. */
const POST_STAGGER_MS = 80;

/* The page's own measurements, needed as numbers as well as styles so the
   floating pieces can work out where they sit without measuring anything. */
/** The wordmark row: the logo's height is what sets it. */
const TOP_BAR_H = 48;
/** `styles.scroll`'s gap — the space between every section of the page. */
const SECTION_GAP = 24;
/** The first section's clearance below the safe area. */
const CONTENT_TOP = 8;
/** The whole app header: the wordmark row and the clearance above it. */
const HEADER_BAR = CONTENT_TOP + TOP_BAR_H;
/**
 * Breathing room above the filter tabs, kept whether they are resting or
 * pinned. The strip's own top padding in Figma, so the pin math and the style
 * read it from the same place and cannot drift apart.
 */
const TAB_PIN_PAD = 10;
/** The chips are pills with nothing hung below them, so nothing to pad for. */
const TAB_PAD_BOTTOM = 0;
/** The app's green. The selected chip is a pill of it. */
const BRAND = '#37876C';
/** The page's side margin, which the chip row starts and ends on. */
const TAB_PAD_X = 20;
/** The soft edge the pinned chips hand back to the feed on. */
const TAB_FADE = 18;
/**
 * How far the chips have to be held past their resting place before their
 * ground and seam are fully in. Short, so the treatment arrives with the pin
 * rather than trailing it — but not zero, or it would pop.
 */
const TAB_HELD_IN = 10;
/** A first guess at the tab row's height, corrected on its first layout. */
const TAB_H_GUESS = 33 + TAB_PAD_BOTTOM;

/**
 * The home feed — Figma node 1832:25091. Where profile setup hands off to.
 *
 * Three things share the top of this screen, and they answer to different
 * rules, which is why two of them sit outside the scroll view rather than in it:
 *
 * - **The app header** (wordmark and bell) belongs to the app, not to the feed.
 *   It scrolls away like content while you are near the top, but deeper down it
 *   comes back the moment you scroll up, so the controls are always a flick
 *   away.
 * - **The filter chips** ride up with the feed and then stop, resting just
 *   under the header — or at the top of the screen when the header is away.
 * - **The stories** belong to the top of the feed and are an ordinary block in
 *   the scroll content. Everything about them is a function of *where* the feed
 *   is, never of which way it is moving: they collapse on the way up the screen,
 *   dissolve as they pass the top of it, and are gone for the rest of the feed.
 *   Coming back up they stay gone until the content itself carries them back
 *   into view, which is to say until the reader is within about a screen-top's
 *   distance of the top — and they only open back into cards over the last
 *   `COLLAPSE_DISTANCE` of that. A change of direction cannot bring them back,
 *   by construction rather than by a guard.
 * - **The dock** at the foot of the screen (`HomeTabBar`) is the one thing here
 *   that *is* direction-driven, and it is driven by nothing else: it is pushed
 *   away as the reader goes down, pulled back as they come up, and always out at
 *   the top. It is deliberately not wired to the header or the stories.
 *
 * The header and the chips are positioned rather than pinned with
 * `stickyHeaderIndices`, because a sticky header pins at a fixed offset and the
 * chips have to come to rest against a header that moves.
 */
export function HomeScreen({
  tab,
  onSelectTab,
  onOpenPost,
  onOpenProfile,
  onCommentPost,
  onCompose,
}: {
  tab: HomeTab;
  onSelectTab: (tab: HomeTab) => void;
  /**
   * Opening a post is handed upwards rather than held here. The search tab
   * opens posts too, and the page has to cover both tabs and the dock — so it
   * is mounted above the pair of them, by whatever owns them.
   */
  onOpenPost: (post: Post) => void;
  /** A card's author, opened from their face or their handle. */
  onOpenProfile: (handle: string, avatar: number) => void;
  /** The composer is raised over both tabs and the dock, so it is owned above. */
  onCommentPost: (post: Post) => void;
  /** The plus in the dock, which opens the composer. */
  onCompose: () => void;
}) {
  const insets = useSafeAreaInsets();
  /** The list holds still while a bookmark collection is being chosen. */
  const { picking } = useBookmarkPicker();
  const [filter, setFilter] = useState(0);
  /** Measured once, so the flow can reserve exactly the space the tabs vacate. */
  const [tabH, setTabH] = useState(TAB_H_GUESS);
  /**
   * The story being read, and the tile it grew out of — or nothing at all.
   *
   * One piece of state for both, because they are one fact: there is no such
   * thing here as a story without an origin to have come from. It is cleared by
   * `StoryViewer` itself, and only once the closing morph has finished, so the
   * tile never vanishes mid-shrink.
   */
  const [open, setOpen] = useState<{ story: Story; origin: StoryOrigin } | null>(null);

  const openStory = useCallback(
    (story: Story, origin: StoryOrigin) => setOpen({ story, origin }),
    [],
  );
  const closeStory = useCallback(() => setOpen(null), []);

  /**
   * The posts for a chip. "For you" is the absence of a filter rather than a
   * category of its own, so it is everything.
   */
  const postsFor = useCallback((i: number) => {
    const label = FEED_FILTERS[i].label;
    if (label === FOR_YOU) return POSTS;
    return POSTS.filter((post) => post.categories.includes(label as FeedCategory));
  }, []);

  /**
   * Which posts the selected chip shows — as a set of ids rather than a list,
   * because the feed renders *every* post at all times and hides the ones that
   * do not belong.
   *
   * That is the whole reason a switch is instant. Rendering only the matching
   * posts meant each switch mounted a category's cards from nothing and every
   * photo in them had to decode again, which is what the swap was covering up
   * and what put grey blocks and holes on the screen. "For you" is the opening
   * filter and it is all of them, so everything decodes once while the screen
   * is arriving and nothing ever decodes again.
   */
  const visible = useMemo(() => new Set(postsFor(filter).map((p) => p.id)), [filter, postsFor]);

  /**
   * The scroll position, and the header's own offset — both written from the
   * handler's worklet and read in animated styles, so all of this lives on the
   * UI thread and scrolling never re-renders the feed. A `useState` here would
   * re-run four `PostCard`s on every frame.
   */
  const scrollY = useSharedValue(0);
  const lastY = useSharedValue(0);

  /**
   * Changing filter swaps the posts and leaves the reader exactly where they
   * are. Nothing scrolls and nothing travels, so changing category reads as the
   * page's content changing under you rather than as a new page arriving.
   *
   * The one cost is the short category. Categories are different lengths, so
   * switching from a long one you are deep inside into a short one can leave
   * you past the end of the new list, and iOS springs you back to its foot.
   * That is the only case where the reader is moved without asking.
   *
   * There is no animation here on purpose. The feed used to dip to nothing and
   * fade back, which was cover for posts whose photos had been dropped while
   * they were `display: 'none'` and had to decode again (see `hiddenPost`).
   * With the cards kept drawn, the new list is complete on the frame of the tap
   * and there is nothing left to cover — the dip only washed out photos that
   * were already there, and that wash *was* the remaining flash.
   */
  const pickFilter = useCallback(
    (i: number) => {
      if (i === filter) return;
      setFilter(i);
    },
    [filter],
  );

  /**
   * Where the rail's top sits in the content. Derived from the layout above it
   * rather than measured: `onLayout` on the rail would fire on every frame of
   * the collapse and each of those is a round trip to JS during a scroll.
   */
  const railTop = HEADER_BAR + SECTION_GAP;
  /** Where the chips rest, before any of this moves them. */
  const tabsTop = railTop + STORY_RAIL_REST_H + SECTION_GAP;

  /** 0 when the header is fully out, −HEADER_BAR when it is fully away. */
  const headerY = useSharedValue(0);
  /** 0 when the dock is fully out, `dockHide` when it is fully away. */
  const dockY = useSharedValue(0);
  const dockHide = dockTravel(insets.bottom);

  const onScroll = useAnimatedScrollHandler((e) => {
    const y = e.contentOffset.y;
    const dy = y - lastY.get();
    lastY.set(y);
    scrollY.set(y);

    /**
     * Whether the feed is past one of its own ends and being rubber-banded
     * back. The offset still moves there, but it is the list springing rather
     * than the reader travelling — and at the foot of the feed the spring is
     * always upward, so without this the dock pops back out every time you hit
     * the bottom, which reads as it refusing to stay hidden.
     */
    const maxY = e.contentSize.height - e.layoutMeasurement.height;
    if (y < 0 || y > maxY) return;

    // Near the top the header is simply part of the page: it tracks the content
    // exactly, so there is no moment where it behaves like a floating bar while
    // the feed's own top is still on screen. Clamped at 0 so it stays put
    // through the rubber band rather than sliding down.
    if (y <= HEADER_BAR) headerY.set(-Math.max(y, 0));
    // Deeper down it answers to the gesture instead of the offset — pushed away
    // as you go down, pulled back as you come up, and always somewhere between
    // the two rather than snapping.
    else headerY.set(Math.min(0, Math.max(-HEADER_BAR, headerY.get() - dy)));

    // The dock, on its own and on nothing else's terms. Always out at the very
    // top, otherwise a point of travel per point of gesture in either direction.
    if (y <= 0) dockY.set(0);
    else dockY.set(Math.max(0, Math.min(dockHide, dockY.get() + dy)));
  });

  /**
   * Where the rail's top sits on screen — purely where the feed has carried it.
   *
   * This is the whole of the stories' visibility rule, and it is a function of
   * position alone. `StoryRail` fades itself out as this goes negative, so the
   * section is gone once the content has taken it past the top of the feed and
   * cannot come back until the content brings it back. There is deliberately no
   * direction term here: an earlier version gave the stories a gesture-driven
   * reveal of their own, which meant a single upward flick at the bottom of the
   * feed pulled the cluster back on screen from nowhere.
   */
  const railY = useDerivedValue(() => railTop - scrollY.get());

  const header = useAnimatedStyle(() => ({
    transform: [{ translateY: headerY.get() }],
  }));

  /**
   * The chips follow the feed until they would pass under the header, and hold
   * there. One expression, no state, no threshold to cross — which is why there
   * is no jump at the point they stop, and why they come away again smoothly as
   * the header slides back in and pushes the floor down.
   *
   * Their floor is the header, which is the only thing above them that holds a
   * position of its own — the stories simply scroll past and are gone.
   */
  const tabs = useAnimatedStyle(() => {
    const withFeed = tabsTop - TAB_PIN_PAD - scrollY.get();
    const underHeader = HEADER_BAR + headerY.get();
    return { transform: [{ translateY: Math.max(withFeed, underHeader) }] };
  });

  /**
   * How far the chips are being *held* above where the feed would have carried
   * them — zero while they are travelling with the page, positive once they
   * have stopped against the header. Which is exactly when, and only when,
   * there is something passing behind them to hide.
   *
   * The ground and the seam below it both ride on this, so in their resting
   * position the chips have no background, no gradient and no panel of any kind
   * — they are just chips on the page.
   *
   * The two work it out separately rather than sharing a helper: a
   * `useAnimatedStyle` result binds to the one view it is given to, and a
   * worklet declared in the component body and called from inside another
   * worklet is a closure the Babel plugin has to carry across the thread
   * boundary — which it did not do here, leaving both opacities at zero and the
   * posts showing straight through the chips. Inline arithmetic in each hook is
   * the version that actually runs.
   */
  const tabGround = useAnimatedStyle(() => {
    const withFeed = tabsTop - TAB_PIN_PAD - scrollY.get();
    return {
      opacity: interpolate(
        HEADER_BAR + headerY.get() - withFeed,
        [0, TAB_HELD_IN],
        [0, 1],
        Extrapolation.CLAMP,
      ),
    };
  });
  const tabSeam = useAnimatedStyle(() => {
    const withFeed = tabsTop - TAB_PIN_PAD - scrollY.get();
    return {
      opacity: interpolate(
        HEADER_BAR + headerY.get() - withFeed,
        [0, TAB_HELD_IN],
        [0, 1],
        Extrapolation.CLAMP,
      ),
    };
  });

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />

      {/*
        The safe area is a sibling rather than the scroll content's
        `paddingTop`, so the floating pieces above can be positioned against the
        same origin the content scrolls from. At rest this lays out identically
        to the padding it replaces.
      */}
      <View style={{ height: insets.top }} />

      <Animated.ScrollView
        // Still while a bookmark collection is being chosen: the finger is
        // already busy, and a list moving under the picker would take the post
        // it is pointing at away with it.
        scrollEnabled={!picking}
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={[
          styles.scroll,
          // The header's height plus a section gap, so the rail begins exactly
          // where it did when the header was the first child in here.
          { paddingTop: railTop, paddingBottom: insets.bottom + 120 },
        ]}
      >
        <Reveal delayMs={REVEAL_STAGGER_MS} stretch>
          <StoryRail scrollY={scrollY} railY={railY} onOpen={openStory} />
        </Reveal>

        {/* Holds the chips' place in the flow, since the chips themselves are
            drawn above the scroll view and cannot lay the posts out. */}
        <View style={{ height: tabH }} />

        {/*
          Every post, always — the chips only decide which of them are shown.
          A hidden post keeps its native view and its decoded photo, so a
          switch is a change of visibility and costs nothing. The cascade below
          is the screen's entrance and runs once; there is no replay, because
          nothing is arriving on a switch that was not already there.
        */}
        <View style={styles.posts}>
          {POSTS.map((post, i) => (
            <Reveal
              key={post.id}
              delayMs={REVEAL_STAGGER_MS * 3 + i * POST_STAGGER_MS}
              style={visible.has(post.id) ? styles.postSlot : styles.hiddenPost}
              inert={!visible.has(post.id)}
              stretch
            >
              <PostCard
                post={post}
                onOpen={() => onOpenPost(post)}
                onOpenAuthor={() => onOpenProfile(post.handle, post.avatar)}
                onComment={() => onCommentPost(post)}
              />
            </Reveal>
          ))}
        </View>
      </Animated.ScrollView>

      {/* The tabs, drawn over the feed so the posts pass behind them. */}
      <Animated.View style={[styles.tabBar, { top: insets.top }, tabs]} pointerEvents="box-none">
        <Animated.View
          style={[StyleSheet.absoluteFill, styles.tabGround, tabGround]}
          pointerEvents="none"
        />

        <Reveal delayMs={REVEAL_STAGGER_MS * 2} stretch>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            onLayout={(e) => setTabH(e.nativeEvent.layout.height)}
            contentContainerStyle={styles.filters}
          >
            {FEED_FILTERS.map((entry, i) => (
              <FilterTab
                key={entry.label}
                filter={entry}
                on={i === filter}
                onPress={() => pickFilter(i)}
              />
            ))}
          </ScrollView>
        </Reveal>

        {/*
          The seam the feed comes out from under, in the page's own colour
          rather than a shade of grey. It exists only while the chips are
          pinned: there is nothing to separate them from until a post is
          actually travelling behind.
        */}
        <Animated.View style={[styles.tabFade, tabSeam]} pointerEvents="none">
          {/*
            Four stops rather than two. A straight ramp over this short a strip
            reads as a grey band with an edge at each end; easing the alpha out
            puts most of the density in the first third, nearest the chips, and
            lets the tail reach nothing gradually enough that there is no second
            edge to see.
          */}
          <LinearGradient
            colors={[
              '#F4F4F4',
              'rgba(244,244,244,0.74)',
              'rgba(244,244,244,0.26)',
              'rgba(244,244,244,0)',
            ]}
            locations={[0, 0.34, 0.68, 1]}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      </Animated.View>

      {/* Last of the three, so it covers the chips rather than the other way
          round on the frame where they meet. */}
      <Animated.View style={[styles.header, { top: insets.top }, header]}>
        <Reveal style={styles.topBar}>
          <Image
            source={require('../../assets/feed/wordmark.png')}
            style={styles.logo}
            resizeMode="contain"
          />
          <Notifications count={6} />
        </Reveal>
      </Animated.View>

      {/*
        The status bar's own strip, painted last so it covers the header rather
        than the other way round. Without it the header does not go anywhere
        when it slides up — it just slides *over* the clock, because nothing on
        this screen clips it. With it, sliding up is sliding away.
      */}
      <View style={[styles.statusCover, { height: insets.top }]} pointerEvents="none" />

      <HomeTabBar tab={tab} onSelect={onSelectTab} onCompose={onCompose} hideY={dockY} />

      {/*
        Last of everything, so a story covers the dock and the header rather
        than opening underneath them. Mounted only while there is one to read:
        the viewer plays its morph on mount, so mounting *is* opening.
      */}
      {open ? (
        <StoryViewer story={open.story} origin={open.origin} onClose={closeStory} />
      ) : null}

    </View>
  );
}

/** The bell, its unread count, and the dot that says they are unread. */
/**
 * One chip of the category row — Figma node 869:527.
 *
 * The selected chip is a green pill carrying its word alone; the rest are the
 * filled glyph and the word in grey, on the page with no pill of their own.
 */
function FilterTab({
  filter: { label, IconOn, iconSize = 16, gap = 6 },
  on,
  onPress,
}: {
  filter: FeedFilter;
  on: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: on }}
      // The chip repaints on this state change alone, so the selection reads as
      // instant however long the posts take.
      onPress={onPress}
      style={[styles.filter, { gap }, on && styles.filterOn]}
    >
      {on ? null : <IconOn size={iconSize} color="#6F6F6F" />}
      <Text style={on ? styles.filterLabelOn : styles.filterLabel}>{label}</Text>
    </Pressable>
  );
}

function Notifications({ count }: { count: number }) {
  const press = usePressFeedback(PRESS_FILL.white);

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={`${count} notifications`}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={[styles.bell, press.style]}
    >
      <BellRingingIcon size={18} />
      <Text style={styles.bellCount}>{count}</Text>
      <View style={styles.dot} />
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F4F4F4' },
  // The rail and the filter row bleed to the edges and pad themselves, so the
  // page cannot pad them or their scroll would stop short of the screen.
  scroll: { gap: SECTION_GAP },

  // Both floating bars are opaque in the page's own colour: enough to stop the
  // feed showing through them, invisible at rest because it is the same colour
  // the page already is. Neither is any taller than the row it carries, so
  // there is no panel around either of them.
  header: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: HEADER_BAR,
    paddingTop: CONTENT_TOP,
    backgroundColor: '#F4F4F4',
  },
  // No background of its own: the ground below fades in only once the chips are
  // actually holding position, so at rest there is no overlay here at all.
  tabBar: { position: 'absolute', left: 0, right: 0, paddingTop: TAB_PIN_PAD },
  tabGround: { backgroundColor: '#F4F4F4' },
  /**
   * Anchored by `bottom`, not by `top: '100%'`.
   *
   * Yoga positions an absolute child from its parent's *padding* edge, and a
   * percentage `top` resolves against the parent's content height — so
   * `top: '100%'` on a bar with `paddingTop: TAB_PIN_PAD` landed `TAB_PIN_PAD`
   * short of the bottom and washed the last 8pt of the chips, which is what put
   * a visible band across the "For you" pill. `bottom: -TAB_FADE` with a
   * matching height needs no percentage and cannot drift: it is exactly the
   * strip below the bar.
   */
  tabFade: { position: 'absolute', left: 0, right: 0, bottom: -TAB_FADE, height: TAB_FADE },
  statusCover: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: '#F4F4F4' },

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  logo: { width: 86, height: TOP_BAR_H },
  bell: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 50,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 0.5,
    elevation: 1,
  },
  bellCount: { ...type(16, FONTS.medium), ...NO_TRACKING, color: '#121212' },
  dot: {
    position: 'absolute',
    left: 24,
    top: 9,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#F24C4C',
  },

  filters: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: TAB_PAD_X,
    paddingBottom: TAB_PAD_BOTTOM,
  },
  filter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 50,
  },
  filterOn: { backgroundColor: BRAND },
  filterLabel: { ...type(14, FONTS.medium), ...NO_TRACKING, color: '#6F6F6F' },
  filterLabelOn: { ...type(14, FONTS.medium), ...NO_TRACKING, color: '#FFFFFF' },

  // No `gap` here: a collapsed post is still a flex item, and a gap would
  // keep spacing it away from its neighbours, leaving 24pt holes in the feed
  // wherever a hidden post sits. The spacing lives on the visible posts
  // themselves instead, so a hidden one contributes nothing at all.
  posts: { paddingHorizontal: 20 },
  postSlot: { marginBottom: 24 },
  /**
   * How a post that does not belong to the chosen chip is taken out of the
   * feed.
   *
   * Not `display: 'none'`, which is what this was and what made switching
   * flash. A view that is `display: 'none'` is not laid out and not drawn, so
   * iOS lets go of its decoded photos; choosing that chip again re-mounts the
   * card and every photo in it has to be fetched and decoded afresh, which is
   * the frame or two of empty rounded boxes the reader sees as a flash.
   *
   * Collapsed to nothing and clipped instead: the card keeps its place in the
   * tree and its photos stay decoded, but it measures zero and so takes up no
   * room in the feed. Coming back costs a layout pass and nothing else.
   */
  hiddenPost: { height: 0, overflow: 'hidden' },
});
