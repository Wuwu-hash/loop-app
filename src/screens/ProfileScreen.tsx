import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';

import { LinearGradient } from 'expo-linear-gradient';

import { Divider } from '../components/Divider';
import { HomeTabBar, type HomeTab } from '../components/HomeTabBar';
import { ProfileSticker } from '../components/ProfileSticker';
import { BackIcon } from '../components/icons/BackIcon';
import { DiamondIcon } from '../components/icons/DiamondIcon';
import { EyeIcon } from '../components/icons/EyeIcon';
import { LinkIcon } from '../components/icons/LinkIcon';
import { LocationIcon } from '../components/icons/LocationIcon';
import { MedalIcon } from '../components/icons/MedalIcon';
import { ShareRegularIcon } from '../components/icons/ShareRegularIcon';
import { SettingsIcon } from '../components/icons/SettingsIcon';
import { UserAddIcon } from '../components/icons/UserAddIcon';
import { DESIGN_STATUS_H, DESIGN_W, stickersFor, type Profile } from '../constants/profile';
import { PRESS_FILL, usePressFeedback } from '../theme/press';
import { SCRIM_FROM, SCRIM_STOP, SCRIM_TO } from '../theme/scrim';
import { FONTS, NO_TRACKING, type } from '../theme/typography';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** The page's gutter, and the header's own row. */
const PAD = 20;
const HEADER_H = 40;
const HEADER_TOP = 8;

/** The avatar and the ring the design puts round it. */
const AVATAR = 80;
const RING = 5;
const RING_COLOUR = '#9BC3B5';

/** The app's green, worn by the chosen tab and the rule under it. */
const PRIMARY = '#37876C';

/** The grid: two ragged columns, eight apart. */
const COL_GAP = 8;
/**
 * A tile: 20 of radius inside a 3pt white edge, which is the same treatment the
 * feed's cards and the story rail's tiles wear. It was 12 and no edge, which
 * read as a plainer grid than the design draws.
 */
const CARD_RADIUS = 20;
const CARD_EDGE = 3;
/** The band of wash under a tile's count — the search grid's own 39. */
const CARD_FOOT_H = 39;

const TABS = ['All posts', 'Replies', 'Media', 'Reposts'] as const;

/**
 * A profile — Figma nodes 1832:29351 (plain) and 1832:29507 (stickerised).
 *
 * One screen, two variants, and which one the reader gets is decided by the
 * profile rather than by a prop: a profile with stickers draws them, and a
 * profile without draws its interests in the space they would have taken. That
 * is the whole difference between the two frames, so it is the whole difference
 * here too.
 *
 * The stickers are positioned in the design's own frame coordinates, scaled to
 * whatever width the device is and offset from its real status-bar inset rather
 * than Figma's 60. They sit outside the scroll view, over the header and the
 * page alike, because in the design they overlap both — they are stuck to the
 * profile, not laid out in it.
 */
export function ProfileScreen({
  profile,
  onBack,
  onOpenSettings,
  dockTab,
  onSelectTab,
  onCompose,
}: {
  profile: Profile;
  /**
   * Somewhere to go back to. Present when this is a place the reader went —
   * tapping a handle — and absent on their own profile, which is a tab and has
   * the dock instead. A back button on a tab points nowhere.
   */
  onBack?: () => void;
  /** The gear in the header. Absent on somebody else's profile. */
  onOpenSettings?: () => void;
  /**
   * The dock, when this is the profile tab. Without it the tab showed a screen
   * with no navigation at all: nothing highlighted, and no way off it.
   */
  dockTab?: HomeTab;
  onSelectTab?: (tab: HomeTab) => void;
  onCompose?: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  /** Which of All posts / Replies / Media / Reposts is showing. */
  const [tab, setTab] = useState<string>(TABS[0]);
  const [following, setFollowing] = useState(profile.following_them);

  const stickers = stickersFor(profile);
  /** The design was drawn at 390; everything placed by hand scales with it. */
  const k = width / DESIGN_W;
  /** Figma's status bar to the device's. */
  const lift = insets.top - DESIGN_STATUS_H;
  /** The page's scroll, for the stickers to follow. */
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.set(e.contentOffset.y);
  });

  return (
    <View style={styles.screen}>
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={[
          styles.body,
          { paddingTop: insets.top + HEADER_TOP + HEADER_H, paddingBottom: insets.bottom + 120 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.head}>
          <View style={styles.avatarRing}>
            <Image source={profile.avatar} style={styles.avatar} />
          </View>

          <View style={styles.names}>
            <View style={styles.handleRow}>
              <Text style={styles.handle}>{profile.handle}</Text>
              {profile.verified ? <DiamondIcon size={16} /> : null}
            </View>
            {/* Two lines, not one. The design's own bio fits on a single line
                and still does; a longer one now wraps rather than being cut
                off mid-word, which is what a real bio would do. */}
            <Text style={styles.bio} numberOfLines={2}>
              {profile.bio}
            </Text>
          </View>

          <View style={styles.stats}>
            <Stat value={profile.posts} label="Posts" />
            <View style={styles.statRule}>
              <Divider />
            </View>
            <Stat value={profile.followers} label="Followers" />
            <View style={styles.statRule}>
              <Divider />
            </View>
            <Stat value={profile.following} label="Following" />
          </View>
        </View>

        <View style={styles.actions}>
          <FollowButton following={following} onPress={() => setFollowing((was) => !was)} />
          <RoundAction label="Their badges">
            <Image
              source={require('../../assets/profile/crown.png')}
              style={styles.crown}
              resizeMode="contain"
            />
          </RoundAction>
          <RoundAction label="Share this profile">
            <ShareRegularIcon size={20} />
          </RoundAction>
        </View>

        <View style={styles.meta}>
          <Fact icon={<LocationIcon size={16} color="#6F6F6F" />} label={profile.place} />
          <Fact icon={<LinkIcon size={16} />} label={profile.link} />
          <Fact icon={<MedalIcon size={16} />} label={profile.badge} />
        </View>

        <View style={styles.tabs}>
          {TABS.map((name) => (
            <Tab key={name} label={name} active={tab === name} onPress={() => setTab(name)} />
          ))}
        </View>

        <View style={styles.grid}>
          {profile.posts_grid.map((column, c) => (
            <View key={c} style={styles.column}>
              {column.map((post, i) => (
                <View key={i} style={[styles.card, { height: post.height }]}>
                  <Image source={post.image} style={styles.cardImage} resizeMode="cover" />
                  {post.views === undefined ? null : (
                    /* The same wash the search grid's tiles wear, from the same
                       theme: a count sitting on bare photography is legible on
                       a dark one and gone on a bright one. */
                    <View style={styles.cardFoot} pointerEvents="none">
                      <LinearGradient
                        colors={[SCRIM_FROM, SCRIM_TO]}
                        locations={[0, SCRIM_STOP]}
                        style={StyleSheet.absoluteFill}
                      />
                      <View style={styles.views}>
                        <EyeIcon size={13} color="#FFFFFF" />
                        <Text style={styles.viewCount}>{post.views}</Text>
                      </View>
                    </View>
                  )}
                </View>
              ))}
            </View>
          ))}
        </View>
      </Animated.ScrollView>

      {/* Over the page, and under the stickers. */}
      <View style={[styles.header, { paddingTop: insets.top + HEADER_TOP }]} pointerEvents="box-none">
        {onBack ? (
          <RoundAction label="Back" onPress={onBack} size={HEADER_H}>
            <BackIcon size={22} />
          </RoundAction>
        ) : (
          /* Keeps the gear on the right where the design puts it. */
          <View style={styles.headerSpacer} />
        )}
        <RoundAction label="Settings" size={HEADER_H} onPress={onOpenSettings}>
          <SettingsIcon size={20} />
        </RoundAction>
      </View>

      {/*
        Last, so a sticker is in front of everything it overlaps — and outside
        the scroll view, so picking one up cannot be mistaken for a scroll.
      */}
      {stickers.map((sticker) => (
        <ProfileSticker
          key={sticker.id}
          sticker={{ ...sticker, x: sticker.x * k, size: sticker.size * k }}
          top={sticker.y * k + lift}
          scrollY={scrollY}
        />
      ))}

      {dockTab && onSelectTab ? (
        <HomeTabBar tab={dockTab} onSelect={onSelectTab} onCompose={onCompose} />
      ) : null}
    </View>
  );
}

/**
 * A count as the app writes them: plain up to a thousand, then thousands with
 * one decimal and no trailing nought. The same shape as the view counts on the
 * tiles, so a profile does not have its own way of saying eighteen thousand.
 */
function count(n: number): string {
  if (n < 1000) return String(n);
  const k = n / 1000;
  return `${k >= 100 ? Math.round(k) : Number(k.toFixed(1))}k`;
}

/** One of the three numbers under the handle. */
function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{count(value)}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

/** Follow, and the state it turns into once it has been used. */
function FollowButton({ following, onPress }: { following: boolean; onPress: () => void }) {
  const press = usePressFeedback(following ? PRESS_FILL.white : PRESS_FILL.primary);

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={{ selected: following }}
      accessibilityLabel={following ? 'Following' : 'Follow'}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={onPress}
      style={[styles.follow, following && styles.followOn, press.style]}
    >
      <UserAddIcon size={14} color={following ? '#121212' : '#FFFFFF'} />
      <Text style={following ? styles.followLabelOn : styles.followLabel}>
        {following ? 'Following' : 'Follow'}
      </Text>
    </AnimatedPressable>
  );
}

/** A round white button — the header's two, and the two beside Follow. */
function RoundAction({
  label,
  onPress,
  size = 38,
  children,
}: {
  label: string;
  onPress?: () => void;
  size?: number;
  children: React.ReactNode;
}) {
  const press = usePressFeedback(PRESS_FILL.white);

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={onPress}
      hitSlop={8}
      style={[styles.round, { width: size, height: size, borderRadius: size / 2 }, press.style]}
    >
      {children}
    </AnimatedPressable>
  );
}

/** One of the three facts: an icon and a few words. */
function Fact({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <View style={styles.fact}>
      {icon}
      <Text style={styles.factLabel} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** One of the four tabs. The chosen one is underlined in the app's green. */
function Tab({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const press = usePressFeedback();

  return (
    <AnimatedPressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={onPress}
      style={[styles.tab, press.style]}
    >
      <Text style={active ? styles.tabLabelOn : styles.tabLabel}>{label}</Text>
      {/* Drawn always and hidden when it is not the tab, so choosing one cannot
          move the row by the height of a rule. */}
      <View style={[styles.tabRule, !active && styles.tabRuleOff]} />
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F4F4F4' },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: PAD,
  },
  headerSpacer: { width: HEADER_H, height: HEADER_H },
  round: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 0.5,
    elevation: 1,
  },

  body: { alignItems: 'center' },
  head: { alignItems: 'center', gap: 16 },
  /*
    A solid 5pt stroke outside the picture.

    Figma exports this one as `border-dashed`, which is how it describes a
    stroke it has set to a dash pattern with no visible gap — drawn dashed here
    it came out as a ring of separate ticks, which is not what the frame shows.
  */
  avatarRing: {
    width: AVATAR + RING * 2,
    height: AVATAR + RING * 2,
    borderRadius: (AVATAR + RING * 2) / 2,
    borderWidth: RING,
    borderColor: RING_COLOUR,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatar: { width: AVATAR, height: AVATAR, borderRadius: AVATAR / 2 },

  names: { alignItems: 'center', gap: 6, maxWidth: 217 },
  handleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  handle: { ...type(16, FONTS.medium), ...NO_TRACKING, color: '#121212' },
  bio: { ...type(13, FONTS.medium), ...NO_TRACKING, color: '#6F6F6F', textAlign: 'center' },

  stats: { flexDirection: 'row', alignItems: 'center', gap: 26, marginTop: 8 },
  stat: { alignItems: 'center', gap: 5 },
  statValue: { ...type(14, FONTS.semibold), color: '#121212' },
  statLabel: { ...type(12, FONTS.medium), ...NO_TRACKING, color: '#6F6F6F' },
  // A vertical rule out of the horizontal one: the file has exactly one, and
  // turning it a quarter is cheaper than a second implementation of a groove.
  statRule: { width: 31, height: 0, transform: [{ rotate: '-90deg' }] },

  actions: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 20 },
  follow: {
    height: 38,
    width: 113,
    borderRadius: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 0.5,
    elevation: 1,
  },
  followOn: { backgroundColor: '#FFFFFF' },
  followLabel: { ...type(14, FONTS.medium), ...NO_TRACKING, color: '#FFFFFF' },
  followLabelOn: { ...type(14, FONTS.medium), ...NO_TRACKING, color: '#121212' },
  crown: { width: 23, height: 23 },

  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginTop: 20,
    paddingHorizontal: PAD,
  },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  factLabel: { ...type(13, FONTS.medium), ...NO_TRACKING, color: '#6F6F6F' },

  tabs: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    alignSelf: 'stretch',
    marginTop: 32,
    paddingHorizontal: PAD,
  },
  tab: { alignItems: 'center', gap: 6, paddingHorizontal: 6 },
  tabLabel: { ...type(14, FONTS.medium), ...NO_TRACKING, color: '#6F6F6F' },
  // The word takes the app's green along with the rule under it, so the chosen
  // tab is one colour rather than a dark word over a green line.
  tabLabelOn: { ...type(14, FONTS.medium), ...NO_TRACKING, color: PRIMARY },
  tabRule: { height: 2, alignSelf: 'stretch', borderRadius: 1, backgroundColor: PRIMARY },
  tabRuleOff: { opacity: 0 },

  grid: {
    flexDirection: 'row',
    gap: COL_GAP,
    alignSelf: 'stretch',
    marginTop: 24,
    paddingHorizontal: PAD,
  },
  column: { flex: 1, gap: COL_GAP },
  card: {
    borderRadius: CARD_RADIUS,
    borderWidth: CARD_EDGE,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
    backgroundColor: '#ECECEC',
    justifyContent: 'flex-end',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 1,
    elevation: 1,
  },
  /*
    Sized, not pinned by its insets.

    Absolute with `top/left/right/bottom: 0` the image lays out at the tile's
    size but draws at its own — a 513x507 export anchored top-left and clipped,
    so every tile showed the top-left third of its photograph and nothing else.
    `100%` is what gives `cover` something to fit to. The story rail on the
    inbox had exactly this bug.
  */
  cardImage: { width: '100%', height: '100%' },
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
  views: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  viewCount: { ...type(12, FONTS.semibold), letterSpacing: -0.24, color: '#FFFFFF' },
});
