import { useCallback, useMemo } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Extrapolation,
  interpolate,
  measure,
  runOnJS,
  runOnUI,
  useAnimatedRef,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  type SharedValue,
} from 'react-native-reanimated';

import { AddIcon } from './icons/AddIcon';
import type { StoryOrigin } from './StoryViewer';
import { ADD_STORY_AVATAR, STORIES, type Story as StoryData } from '../constants/feed';
import { PRESS_FILL, usePressFeedback } from '../theme/press';
import { SCRIM_FROM, SCRIM_STOP, SCRIM_TO } from '../theme/scrim';
import { FONTS, NO_TRACKING, type } from '../theme/typography';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const AnimatedImage = Animated.createAnimatedComponent(Image);

const CARD_W = 91;
const CARD_H = 119;
/**
 * The section's height at rest. `HomeScreen` needs it as a number to know where
 * the filter row sits, and taking it from here keeps the two from drifting.
 */
export const STORY_RAIL_REST_H = CARD_H;
const RADIUS = 12;
const AVATAR = 23;
/** The white card edge, painted as padding so the shadow is not clipped. */
const BORDER = 3;
/** The caption bar across the foot of a story. */
const CAPTION_H = 29;
/**
 * The caption scrim. Defined in `theme/scrim` now that the search tab wears the
 * same wash — see there for why it is a gradient and not a blur.
 */
const CAPTION_FROM = SCRIM_FROM;
const CAPTION_TO = SCRIM_TO;
const CAPTION_STOP = SCRIM_STOP;
/** The gap between tiles at rest. */
const GAP = 10;
/** The row's inset, which is also where the first tile's left edge sits. */
const RAIL_PAD = 20;
/** The composer's dashed edge is a point wider than a story's white one. */
const ADD_PAD = 4;

/* ── The collapsed end of the morph ─────────────────────────────────────── */

/**
 * Side of the circle a card becomes. Square, so the photo crops to centre.
 * Nine circles have to sit in one group with real air between them, and the
 * group has to fit inside the section's own height — so the circle gives up a
 * couple of points to buy the spacing.
 */
const DOT = 32;
/** Half the side — what makes the card's corners meet as a circle. */
const DOT_RADIUS = DOT / 2;
/** Tiles sit closer together once they are round. */
const DOT_GAP = 6;
/**
 * The composer's avatar once collapsed. 16 inside the 28pt box the 3pt edge
 * leaves centres it on the same 6pt inset the full card already uses — so the
 * badge never has to move, it only changes size.
 */
const ADD_AVATAR_DOT = 16;

/**
 * The formation, as a count per row: narrow at the top and widening underneath.
 * Nine circles — the composer and eight stories — read as one wedge rather than
 * a row or a grid.
 *
 *        ○  ○
 *      ○  ○  ○
 *    ○  ○  ○  ○
 */
const CLUSTER_ROWS = [2, 3, 4];
/**
 * Centre-to-centre spacing we would like, before the screen gets a say.
 *
 * Both sit well clear of the 32pt circle, so nothing overlaps anything: 14pt of
 * air side to side, and ~11pt on the diagonal between rows. This is a spaced
 * cluster rather than a stacked one — each face has room to be read as its own
 * profile, and the wedge is still tight enough to be one shape rather than a
 * loose scatter of circles.
 *
 * `SPACING_Y` is the value with a hard ceiling. The wedge has to fit inside the
 * section's fixed height with `CLUSTER_MARGIN` to spare on each side, which at
 * three rows means `2 * SPACING_Y + DOT <= CARD_H - 2 * CLUSTER_MARGIN`. At
 * 36 and 32 that is 104 against 107 — close, and deliberately so: this is the
 * widest the rows can sit without the cluster growing the section.
 */
const SPACING_X = 46;
const SPACING_Y = 36;
/** Clear space kept between the cluster and the edges of its section. */
const CLUSTER_MARGIN = 6;

/**
 * Work the formation out from the width it actually has, rather than from
 * hard-coded offsets.
 *
 * Fixed offsets are what put a cluster off the side of a small phone: they are
 * written against whatever device happened to be open. Here the widest row is
 * measured against the room between the rail's insets, and the spacing is
 * clamped down if it will not fit — so the wedge narrows on a small screen
 * instead of overflowing it. On any current phone the clamp never bites and the
 * spacing stays at its designed value; it exists so that it cannot overflow.
 *
 * Both axes are scaled by the same factor, so a narrowed cluster keeps its
 * shape instead of being squashed flat.
 *
 * Returned in row order, which is also paint order. With the spacing above
 * nothing actually overlaps, so paint order no longer decides what is on top —
 * it only matters if the clamp below ever bites hard enough to close the gaps.
 */
function buildCluster(width: number) {
  const widest = Math.max(...CLUSTER_ROWS);
  const room = width - 2 * (RAIL_PAD + CLUSTER_MARGIN) - DOT;
  const sx = Math.min(SPACING_X, room / (widest - 1));
  const scale = sx / SPACING_X;
  const sy = SPACING_Y * scale;

  const spots: { dx: number; dy: number }[] = [];
  CLUSTER_ROWS.forEach((count, row) => {
    const dy = (row - (CLUSTER_ROWS.length - 1) / 2) * sy;
    for (let i = 0; i < count; i += 1) {
      spots.push({ dx: (i - (count - 1) / 2) * sx, dy });
    }
  });

  return spots;
}

/* ── How the scroll is divided up ───────────────────────────────────────── */

/**
 * How far the feed scrolls to take the rail from full cards to the cluster.
 *
 * This is bounded from above by the layout, not by taste. The section sits
 * about 142pt down the page and the safe area takes the first ~62pt of the
 * screen, so there are only ~80pt of scrolling before the cluster starts
 * sliding under the status bar. The gather has to be finished by then, or it
 * happens where nobody can see it — 190 put the whole thing above the top
 * edge, and 100 still ran the cluster under the clock unfaded.
 */
const COLLAPSE_DISTANCE = 70;
/** Cards are round by here, so the gather has something round to gather. */
const SHAPE_DONE = 0.7;
/**
 * When the frosted handle bar has finished fading, and when the little profile
 * badge has. Both are well inside `SHAPE_DONE`, on purpose: the one thing that
 * must never happen is a legible username sitting inside a finished circle, so
 * the text is gone by the time the tile is 61pt and still visibly a rounded
 * rectangle. They are staggered rather than identical — the text goes first
 * because it is the thing that looks wrong, the badge follows.
 *
 * The range is as wide as that ceiling allows rather than as narrow as
 * possible, because this same curve runs backwards on the way up: a tight
 * range reads as the handle and the blur popping back in at the very end of
 * the expansion instead of returning with the card.
 */
const CAPTION_GONE = 0.4;
const BADGE_GONE = 0.5;
/**
 * The gather starts once the shapes are most of the way round, and runs to the
 * end. Early, so the converging has the whole back half of the collapse to be
 * gradual in — the circles have further to travel now that the formation is a
 * spaced one, and starting late is what made them look flung into place.
 */
const CLUSTER_IN = 0.34;
/**
 * Each circle sets off a beat after the one before it, so the wedge assembles
 * rather than arriving whole. Small — at nine circles this is 0.12 of the
 * range, enough to read as a sequence and not so much that the last one is
 * still travelling when the rest have settled.
 */
const CLUSTER_STAGGER = 0.015;
/**
 * How far the section's top travels above the top of the feed while it fades
 * out. It has to be finished by the time the section has gone entirely past
 * that edge — `CARD_H` — or the last of it would be cut off by the scroll
 * view's own clip rather than dissolving.
 */
const EXIT_DISTANCE = 110;
/** Where along the exit the top of the section has dissolved. */
const EXIT_TOP_GONE = 0.55;
/** How far down the section the exit gradient reaches. */
const EXIT_FADE_SPAN = '58%';

/**
 * The row of stories above the feed: the composer first, then everyone else.
 *
 * It scrolls horizontally rather than sitting in the design's fixed row — five
 * 91pt tiles overrun a 390pt frame, so the last one is clipped in Figma too.
 *
 * As the feed scrolls the tiles shrink, round off and gather into a small
 * cluster in the middle of the section, which then rises with the feed and
 * fades out. They are the same views the whole way — nothing is swapped for a
 * separate collapsed component, and the section stays an ordinary block in the
 * feed rather than pinning, so the reader scrolls past it like any other.
 *
 * `scrollY` drives all of it directly: every value is read off the scroll
 * position rather than played as a timed animation, so a half-finished gesture
 * leaves the rail half collapsed and going back up runs it backwards. Under
 * "reduce motion" the rail holds at full size and simply scrolls away.
 *
 * `railY` is where the section's own top currently sits on screen, which
 * `HomeScreen` owns because it is the thing that decides it: near the top of
 * the feed the section travels with the content, and deep in the feed it is
 * parked off screen and brought back by the header. Keying the exit off the
 * position rather than off the scroll offset is what lets one rule cover both —
 * the section fades as its top passes the top of the feed, however it got
 * there, and unfades on the way back.
 */
export function StoryRail({
  scrollY,
  railY,
  onOpen,
}: {
  scrollY: SharedValue<number>;
  railY: SharedValue<number>;
  onOpen: (story: StoryData, origin: StoryOrigin) => void;
}) {
  const reduced = useReducedMotion();
  const { width } = useWindowDimensions();

  // Worked out once per screen width, not per frame — it only changes on a
  // rotation, and every tile reads the same answer.
  const spots = useMemo(() => buildCluster(width), [width]);

  /**
   * The morph, 0→1. Clamped on the UI thread, so nothing downstream has to
   * guard its own inputs and no scroll event ever reaches React.
   */
  const progress = useDerivedValue(() =>
    reduced ? 0 : Math.min(Math.max(scrollY.get() / COLLAPSE_DISTANCE, 0), 1),
  );

  /**
   * The exit, 0→1: how far the section's top has gone past the top of the feed,
   * as a fraction of the distance over which it dissolves. Separate from
   * `progress` on purpose — the morph is what the cluster *is*, this is whether
   * it is on screen, and deep in the feed the first is finished while the
   * second runs backwards and forwards as the header hides and reveals.
   */
  const exit = useDerivedValue(() =>
    reduced ? 0 : Math.min(Math.max(-railY.get() / EXIT_DISTANCE, 0), 1),
  );

  const section = useAnimatedStyle(() => ({
    // The last of the exit, after the gradient has taken the top off.
    opacity: interpolate(exit.get(), [0.5, 1], [1, 0], Extrapolation.CLAMP),
  }));

  /**
   * The fade belongs to the section, not to the screen: it sits inside this
   * block, travels up with it and is gone when it is gone. A gradient pinned
   * to the top of the feed would still be there long after the stories were
   * not, and would dim whatever scrolled past underneath it.
   */
  const fade = useAnimatedStyle(() => ({
    opacity: interpolate(exit.get(), [0, EXIT_TOP_GONE], [0, 1], Extrapolation.CLAMP),
  }));

  return (
    <Animated.View style={[styles.section, section]}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.rail}
      >
        <AddStory progress={progress} spot={spots[0]} width={width} />
        {STORIES.map((s, i) => (
          <Story
            key={s.handle}
            story={s}
            index={i + 1}
            spot={spots[i + 1]}
            width={width}
            progress={progress}
            onOpen={onOpen}
          />
        ))}
      </ScrollView>

      {/*
        Painted over the tiles rather than behind them, so it erases the top of
        the cluster as the section leaves instead of merely sitting under it.
      */}
      <Animated.View style={[StyleSheet.absoluteFill, fade]} pointerEvents="none">
        {/*
          The feed's own colour, never a dark wash — this is the ground coming
          up over the stories, not a shadow being cast on them. Three stops
          rather than two: a straight ramp kinks where it meets the untouched
          part of the section and reads as an edge travelling down the cluster.
          The middle stop is below the halfway alpha, which pushes the density
          up to the top edge and leaves the tail barely there.
        */}
        <LinearGradient
          colors={['#F4F4F4', 'rgba(244,244,244,0.42)', 'rgba(244,244,244,0)']}
          locations={[0, 0.6, 1]}
          style={styles.fade}
          pointerEvents="none"
        />
      </Animated.View>
    </Animated.View>
  );
}

/**
 * Where tile `index` sits, and where it is going.
 *
 * Both halves have to be worked out on the UI thread because the tiles are
 * laid out as an ordinary row: their resting positions move as the tiles
 * shrink, so the distance each one has to travel to reach the cluster changes
 * every frame. Transforms are used for the journey rather than absolute
 * positions, so the row keeps its own layout — which is what lets it scroll
 * horizontally while expanded and stop scrolling by itself once the tiles are
 * small enough to fit.
 */
type Spot = { dx: number; dy: number };

function useGather(
  index: number,
  progress: SharedValue<number>,
  spot: Spot,
  width: number,
) {
  return useAnimatedStyle(() => {
    const p = progress.get();
    const shape = interpolate(p, [0, SHAPE_DONE], [0, 1], Extrapolation.CLAMP);
    const w = interpolate(shape, [0, 1], [CARD_W, DOT]);
    const gap = interpolate(shape, [0, 1], [GAP, DOT_GAP]);
    const h = interpolate(shape, [0, 1], [CARD_H, DOT]);

    // Where the row has actually put this tile, at this instant. The row lays
    // tiles out from the top, so a shrinking tile rides up as it goes.
    const restX = RAIL_PAD + index * (w + gap) + w / 2;
    const restY = h / 2;

    // Where the cluster wants it — measured from the middle of the rail, so the
    // wedge is centred on the section rather than on any particular offset.
    const wantX = width / 2 + spot.dx;

    /**
     * The gather, eased rather than linear, and set off a beat later for each
     * tile down the wedge. A straight ramp lands every circle at once and reads
     * as a snap; smoothstep leaves and arrives slowly, so they drift into place.
     */
    const u = interpolate(
      p,
      [CLUSTER_IN + index * CLUSTER_STAGGER, 1],
      [0, 1],
      Extrapolation.CLAMP,
    );
    const t = u * u * (3 - 2 * u);

    return {
      width: w,
      height: h,
      borderRadius: interpolate(shape, [0, 1], [RADIUS, DOT_RADIUS]),
      marginRight: gap,
      transform: [
        // Sideways, only once the gather starts: until then this is still a
        // row and should read as one.
        { translateX: t * (wantX - restX) },
        // Vertically the tiles hold the section's middle the whole way down,
        // which is why the centring is not scaled by `t`. Waiting for the
        // gather left them hanging from the top of a section that stays 119pt
        // tall, so the shrinking row floated up and opened a gap above the
        // filter row that had nothing to do with the cluster. Only the
        // cluster's own offset waits.
        { translateY: CARD_H / 2 - restY + t * spot.dy },
      ],
    };
  });
}

/**
 * One story tile, from full card to a circle in the cluster.
 *
 * Each tile builds its own animated styles rather than sharing one set with
 * its siblings: a `useAnimatedStyle` result is bound to the view it is given
 * to, so passing one object to five views only ever drives the last of them.
 */
function Story({
  story,
  index,
  progress,
  spot,
  width,
  onOpen,
}: {
  story: StoryData;
  index: number;
  progress: SharedValue<number>;
  spot: Spot;
  width: number;
  onOpen: (story: StoryData, origin: StoryOrigin) => void;
}) {
  /**
   * Handing the tile to the viewer: where it is on screen right now, and what
   * state the collapse has it in.
   *
   * Measured on the UI thread rather than with `measureInWindow`, because the
   * tile's position is a transform that is rewritten every frame of a scroll —
   * a round trip to JS to ask for it would answer about a frame that has been
   * and gone, and the viewer would open from slightly the wrong place. Reading
   * `progress` in the same worklet is what makes a tile that is halfway to
   * being a circle open from a circle that is halfway back.
   */
  const tile = useAnimatedRef<Animated.View>();

  const open = useCallback(() => {
    runOnUI(() => {
      'worklet';
      const m = measure(tile);
      if (!m) return;
      const p = progress.get();
      const shape = interpolate(p, [0, SHAPE_DONE], [0, 1], Extrapolation.CLAMP);
      runOnJS(onOpen)(story, {
        x: m.pageX,
        y: m.pageY,
        width: m.width,
        height: m.height,
        radius: interpolate(shape, [0, 1], [RADIUS, DOT_RADIUS]),
        caption: interpolate(p, [0, CAPTION_GONE], [1, 0], Extrapolation.CLAMP),
        badge: interpolate(p, [0, BADGE_GONE], [1, 0], Extrapolation.CLAMP),
      });
    })();
  }, [onOpen, progress, story, tile]);

  /**
   * Real width, height and radius, not a scale. Scaling would squash the photo
   * and thin the white edge on the way down; laying the card out at its true
   * size keeps the edge at 3pt and lets `resizeMode="cover"` re-crop the photo
   * to the square by itself, which is what makes the circle read as the same
   * picture rather than a shrunken card.
   */
  const card = useGather(index, progress, spot, width);

  // The photo's own corners, always the card's radius less the edge it sits in.
  const clip = useAnimatedStyle(() => ({
    borderRadius: interpolate(
      progress.get(),
      [0, SHAPE_DONE],
      [RADIUS - BORDER, DOT_RADIUS - BORDER],
      Extrapolation.CLAMP,
    ),
  }));

  const badge = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0, BADGE_GONE], [1, 0], Extrapolation.CLAMP),
  }));
  const caption = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0, CAPTION_GONE], [1, 0], Extrapolation.CLAMP),
  }));

  return (
    <AnimatedPressable
      ref={tile}
      accessibilityRole="button"
      accessibilityLabel={`Open ${story.handle}'s story`}
      onPress={open}
      style={[styles.story, card]}
    >
      {/*
        The clipping lives here, one level in from the shadow. A view that
        both casts a shadow and sets `overflow: 'hidden'` cancels its own
        shadow on iOS — `clipsToBounds` clips the shadow along with the
        content — so the card paints the white edge and the shadow, and this
        inner layer rounds off the photo.
      */}
      <Animated.View style={[styles.clip, clip]}>
        <Image source={story.image} style={styles.photo} resizeMode="cover" />
        <AnimatedImage source={story.avatar} style={[styles.avatar, badge]} />

        {/*
          The handle sits on a wash that ramps up towards the foot of the card,
          which is what keeps a white 10pt handle legible over any photo. Two
          stops, with the dark end landing at 57% and holding from there — the
          held section is the part the text actually sits on.
        */}
        <Animated.View style={[styles.caption, caption]}>
          <LinearGradient
            colors={[CAPTION_FROM, CAPTION_TO]}
            locations={[0, CAPTION_STOP]}
            style={StyleSheet.absoluteFill}
          />
          <Text style={styles.handle} numberOfLines={1}>
            {story.handle}
          </Text>
        </Animated.View>
      </Animated.View>
    </AnimatedPressable>
  );
}

/** The composer tile: a dashed slot rather than a photo, so it reads as empty. */
function AddStory({
  progress,
  spot,
  width,
}: {
  progress: SharedValue<number>;
  spot: Spot;
  width: number;
}) {
  const press = usePressFeedback(PRESS_FILL.chip);

  // Collapses and gathers on the same numbers as a story, so the cluster
  // assembles as one movement.
  const outer = useGather(0, progress, spot, width);
  const edge = useAnimatedStyle(() => ({
    // Down to the stories' edge, so the dashed circle and the white ones leave
    // the same 38pt of room inside.
    padding: interpolate(
      progress.get(),
      [0, SHAPE_DONE],
      [ADD_PAD, BORDER],
      Extrapolation.CLAMP,
    ),
  }));

  const inner = useAnimatedStyle(() => ({
    borderRadius: interpolate(
      progress.get(),
      [0, SHAPE_DONE],
      [8, DOT_RADIUS - BORDER],
      Extrapolation.CLAMP,
    ),
  }));

  const avatar = useAnimatedStyle(() => {
    const size = interpolate(
      progress.get(),
      [0, SHAPE_DONE],
      [AVATAR, ADD_AVATAR_DOT],
      Extrapolation.CLAMP,
    );
    return { width: size, height: size };
  });

  const label = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0, CAPTION_GONE], [1, 0], Extrapolation.CLAMP),
  }));

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel="Add story"
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={[styles.addOuter, outer, edge, press.style]}
    >
      <Animated.View style={[styles.addInner, inner]}>
        {/*
          Absolute, not laid out by the column. At rest 6pt in from the top and
          left is exactly where the old `alignSelf: 'flex-start'` under the 6pt
          padding put it; collapsed, that same 6pt centres the larger avatar in
          the 38pt box. So the badge holds still and only grows while the label
          underneath it goes — no drift to distract from the shape changing.
        */}
        <AnimatedImage source={ADD_STORY_AVATAR} style={[styles.addAvatar, avatar]} />
        <Animated.View style={[styles.addLabel, label]}>
          <AddIcon size={14} color="#6F6F6F" />
          <Text style={styles.addText}>Add story</Text>
        </Animated.View>
      </Animated.View>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  /**
   * Fixed, not animated. The cluster is built to fit inside the row's own
   * height, so the section is the same block of the page whether it is holding
   * cards or circles — which means nothing below it moves while it collapses,
   * and `HomeScreen` can treat its height as a constant when it works out where
   * the filter row rests.
   */
  section: { height: CARD_H },

  // The gap rides on each tile's `marginRight` rather than the row's `gap`,
  // because it has to shrink with them and a container's gap is not something
  // an animated style on the children can reach.
  rail: { paddingHorizontal: RAIL_PAD },

  // Only the upper part of the section, so the cluster's top dissolves first
  // and it reads as leaving the screen rather than being switched off.
  fade: { height: EXIT_FADE_SPAN },

  addOuter: {
    width: CARD_W,
    height: CARD_H,
    borderRadius: RADIUS,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#CFCFCF',
    padding: ADD_PAD,
  },
  addInner: {
    flex: 1,
    borderRadius: 8,
    backgroundColor: '#E8E8E8',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingTop: 6,
    paddingBottom: 8,
    // Symmetric, so the label is centred in the box it is actually centred in.
    // A one-sided `paddingLeft` pushed the row right and left it ~5pt off the
    // right edge while the left kept 9 — the crowding read as the text running
    // into the card rather than as an off-centre row.
    paddingHorizontal: 6,
  },
  addAvatar: { position: 'absolute', left: 6, top: 6, width: AVATAR, height: AVATAR },
  addLabel: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  // 11, not the 12 the rest of the rail uses. "Add story" plus its icon is 67pt
  // at 12pt inside an 81pt card, which leaves no margin worth the name; a point
  // down buys ~9pt a side and the label still outweighs the 10pt handles.
  addText: { ...type(11, FONTS.medium), ...NO_TRACKING, color: '#6F6F6F' },

  story: {
    width: CARD_W,
    height: CARD_H,
    borderRadius: RADIUS,
    // The white edge is the card's own background, with the photo inset by
    // `padding` — the same trick the onboarding cards use. An opaque, unclipped
    // layer is what lets the shadow render at all.
    backgroundColor: '#FFFFFF',
    padding: BORDER,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 0.5,
    elevation: 1,
  },
  // Everything inside the white edge, rounded off together. The absolutely
  // positioned children hang off this rather than off the card: Yoga insets
  // them by the *parent's* padding — unlike CSS, where they resolve against the
  // padding box — so parenting them to the padded card would shrink the photo
  // and the caption bar by the border on every side.
  clip: { flex: 1, borderRadius: RADIUS - BORDER, overflow: 'hidden' },
  // `width`/`height` rather than the four insets. An Image given only absolute
  // insets falls back to its intrinsic size — these are 182x238 exports that RN
  // reads as 1x, so the photo laid itself out at 182x238pt and the card cropped
  // the top-left corner of it. Sizing the box explicitly is what makes
  // `resizeMode` apply.
  photo: { width: '100%', height: '100%' },
  avatar: {
    position: 'absolute',
    left: 8 - BORDER,
    top: 6 - BORDER,
    width: AVATAR,
    height: AVATAR,
  },
  caption: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: CAPTION_H,
    justifyContent: 'flex-end',
    paddingHorizontal: 6,
    paddingBottom: 7,
    // The blur renders as its own layer, so it needs clipping of its own — the
    // card's radius does not reach into it.
    overflow: 'hidden',
  },
  handle: {
    ...type(10, FONTS.medium),
    ...NO_TRACKING,
    color: '#FFFFFF',
    // Figma's own shadow on this node: 0 4 4 at 20%. It reads as a smear under
    // a weak scrim, which is why it used to be pulled in tight — but against
    // the design's real 72% wash there is enough ground under the glyphs for
    // the offset to sit where it was drawn.
    textShadowColor: 'rgba(0,0,0,0.2)',
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 4,
  },
});
