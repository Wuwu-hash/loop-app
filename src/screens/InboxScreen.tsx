import { useRef, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated from 'react-native-reanimated';

import { Divider } from '../components/Divider';
import { HomeTabBar, type HomeTab } from '../components/HomeTabBar';
import { BellRingingIcon } from '../components/icons/BellRingingIcon';
import { ChevronDownIcon } from '../components/icons/ChevronDownIcon';
import { CommentFilledIcon } from '../components/icons/CommentFilledIcon';
import { FilterIcon } from '../components/icons/FilterIcon';
import { FireIcon } from '../components/icons/FireIcon';
import { PinIcon } from '../components/icons/PinIcon';
import { SearchIcon } from '../components/icons/SearchIcon';
import {
  chatsFor,
  INBOX_FILTERS,
  type Chat,
  type InboxFilter,
} from '../constants/inbox';
import { STORIES } from '../constants/feed';
import { streakOf } from '../constants/streak';
import { CARET, RING_SPREAD, useFocusRing } from '../theme/focusRing';
import { PRESS_FILL, usePressFeedback } from '../theme/press';
import { SCRIM_FROM, SCRIM_STOP, SCRIM_TO } from '../theme/scrim';
import { FONTS, NO_TRACKING, type } from '../theme/typography';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** The page's gutter, and the wordmark row's height. */
const PAD = 20;
const TOP_BAR_H = 31;
/** A story tile on this screen — the rail's uncollapsed size. */
const TILE_W = 91;
const TILE_H = 119;
const TILE_GAP = 8;
/** The avatar beside a chat, and the badge on the right. */
const AVATAR = 38;
const BADGE = 18;

/**
 * The inbox — Figma node 1832:27943.
 *
 * The messages tab: a field, the same stories the feed carries, the four
 * filters, and the conversations under two rules. Tapping any of them opens it.
 *
 * The rail here is a plain row, not the feed's `StoryRail`. That one exists to
 * collapse into a cluster as the feed scrolls, and all of it — the spots, the
 * morph, the measured origins it hands the viewer — is in service of that. This
 * screen wants the tile at rest and nothing else, so it draws it rather than
 * dragging the collapse in behind it. The tile's treatment is duplicated as a
 * result, which is the one thing here worth extracting later.
 */
export function InboxScreen({
  tab,
  onSelectTab,
  onCompose,
  onOpenChat,
}: {
  tab: HomeTab;
  onSelectTab: (tab: HomeTab) => void;
  onCompose: () => void;
  onOpenChat: (chat: Chat) => void;
}) {
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState<InboxFilter>(INBOX_FILTERS[0]);
  /** What the chosen filter shows, already cut into the two sections. */
  const { pinned, rest } = chatsFor(filter);

  return (
    <View style={styles.screen}>
      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <Image
          source={require('../../assets/feed/wordmark.png')}
          style={styles.logo}
          resizeMode="contain"
        />
        <Notifications count={6} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 120 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.fieldWrap}>
          <SearchField />
        </View>

        {/* Bleeds past the gutter and pads itself, so the last tile can reach
            the screen's edge rather than stopping short of it. */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.rail}
        >
          {STORIES.map((story) => (
            <View key={story.handle} style={styles.tile}>
              <Image source={story.image} style={styles.tileImage} resizeMode="cover" />
              <Image source={story.avatar} style={styles.tileAvatar} />
              <View style={styles.tileFoot} pointerEvents="none">
                <LinearGradient
                  colors={[SCRIM_FROM, SCRIM_TO]}
                  locations={[0, SCRIM_STOP]}
                  style={StyleSheet.absoluteFill}
                />
                <Text style={styles.tileHandle} numberOfLines={1}>
                  {story.handle}
                </Text>
              </View>
            </View>
          ))}
        </ScrollView>

        <View style={styles.filters}>
          <View style={styles.filterRow}>
            {INBOX_FILTERS.map((name) => (
              <Filter
                key={name}
                label={name}
                active={filter === name}
                onPress={() => setFilter(name)}
              />
            ))}
          </View>
          <FilterButton />
        </View>

        {/*
          A section is drawn only when it has something in it. Keyed on the
          filter as well as its name so switching tabs remounts them — a
          section left collapsed on one tab should not still be collapsed when
          a different set of conversations arrives under the same heading.
        */}
        <View style={styles.sections}>
          {pinned.length === 0 ? null : (
            <Section
              key={`${filter}-pinned`}
              icon={<PinIcon size={14} />}
              label="Pinned chats"
              chats={pinned}
              onOpenChat={onOpenChat}
            />
          )}
          {rest.length === 0 ? null : (
            <Section
              key={`${filter}-all`}
              icon={<CommentFilledIcon size={14} color="#6F6F6F" />}
              label="All chats"
              chats={rest}
              onOpenChat={onOpenChat}
            />
          )}
        </View>
      </ScrollView>

      <HomeTabBar tab={tab} onSelect={onSelectTab} onCompose={onCompose} />
    </View>
  );
}

/**
 * A section of the list: its name against a rule, and the chats under it.
 *
 * The chevron collapses it. Collapsing is the one thing on this screen that is
 * purely local — there is nothing to remember about it between visits — so it
 * is state here rather than anywhere further out.
 */
function Section({
  icon,
  label,
  chats,
  onOpenChat,
}: {
  icon: React.ReactNode;
  label: string;
  chats: Chat[];
  onOpenChat: (chat: Chat) => void;
}) {
  const [open, setOpen] = useState(true);
  const press = usePressFeedback();

  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <View style={styles.sectionName}>
          {icon}
          <Text style={styles.sectionLabel}>{label}</Text>
        </View>
        {/* Zero-height rule, so the row's own 14 is all the height it takes. */}
        <View style={styles.sectionRule}>
          <Divider />
        </View>
        <AnimatedPressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel={open ? `Collapse ${label}` : `Expand ${label}`}
          onPressIn={press.onPressIn}
          onPressOut={press.onPressOut}
          onPress={() => setOpen((was) => !was)}
          hitSlop={10}
          style={[open ? undefined : styles.chevronUp, press.style]}
        >
          <ChevronDownIcon size={18} />
        </AnimatedPressable>
      </View>

      {open ? (
        <View style={styles.rows}>
          {chats.map((chat, i) => (
            <View key={chat.id}>
              {i === 0 ? null : (
                <View style={styles.rowRule}>
                  <Divider />
                </View>
              )}
              <ChatRow chat={chat} onPress={() => onOpenChat(chat)} />
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** One conversation in the list. */
function ChatRow({ chat, onPress }: { chat: Chat; onPress: () => void }) {
  const press = usePressFeedback();
  const streak = streakOf(chat.id);

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={`${chat.handle}. ${chat.preview}`}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={onPress}
      style={[styles.row, press.style]}
    >
      <Image source={chat.avatar} style={styles.avatar} />

      <View style={styles.rowBody}>
        <View style={styles.rowTop}>
          <Text style={styles.handle} numberOfLines={1}>
            {chat.handle}
          </Text>
          {streak === 0 ? null : <Streak days={streak} />}
        </View>
        {/* `min-w: 0` with the flex above it is what lets a long last line be
            cut rather than pushing the clock off the end of the row. */}
        <Text style={styles.preview} numberOfLines={1}>
          {chat.preview}
        </Text>
      </View>

      <View style={styles.rowTail}>
        <Text style={styles.at}>{chat.at}</Text>
        {/*
          A read chat still keeps the badge's room, invisibly — the design does
          the same, and it is what holds every clock on the same line. Dropped
          instead, the rows without one centre their clock and the column goes
          ragged.
        */}
        <View style={[styles.badge, chat.unread === undefined && styles.badgeOff]}>
          <Text style={styles.badgeCount}>{chat.unread ?? ''}</Text>
        </View>
      </View>
    </AnimatedPressable>
  );
}

/** The flame and the number of days behind it. */
export function Streak({ days }: { days: number }) {
  return (
    <View style={styles.streak}>
      <FireIcon size={14} />
      <Text style={styles.streakCount}>{days}</Text>
    </View>
  );
}

/** One of the four filters. Picked, it takes the app's green. */
function Filter({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const press = usePressFeedback(active ? PRESS_FILL.primary : PRESS_FILL.chip);

  return (
    <AnimatedPressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={onPress}
      style={[styles.filter, active && styles.filterOn, press.style]}
    >
      <Text style={active ? styles.filterLabelOn : styles.filterLabel}>{label}</Text>
    </AnimatedPressable>
  );
}

/** Narrowing the list. Inert: there is no filter sheet behind it yet. */
function FilterButton() {
  const press = usePressFeedback(PRESS_FILL.white);

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel="Filter conversations"
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      hitSlop={8}
      style={[styles.filterButton, press.style]}
    >
      <FilterIcon size={16} />
    </AnimatedPressable>
  );
}

/**
 * The field. Live and wearing the app's focus treatment, like every other field
 * here — and like the one on the search screen, nothing answers it yet.
 */
function SearchField() {
  const ring = useFocusRing();
  const input = useRef<TextInput>(null);
  const [query, setQuery] = useState('');

  return (
    <View>
      <Animated.View style={[styles.fieldRing, ring.ringStyle]} pointerEvents="none" />
      <Pressable onPress={() => input.current?.focus()}>
        <Animated.View style={[styles.field, ring.strokeStyle]} pointerEvents="box-none">
          <SearchIcon size={16} color="#6F6F6F" />
          <TextInput
            ref={input}
            value={query}
            onChangeText={setQuery}
            placeholder="Search for friends"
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
  );
}

/**
 * The bell. The feed draws the same pill, and this is a second copy of it —
 * worth pulling into one place the next time a third screen needs it.
 */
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

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: PAD,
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

  // No `gap`: the blocks are not evenly spaced in the design, so each carries
  // its own clearance. The rail and the filters bleed past the gutter.
  body: { paddingTop: 18 },
  fieldWrap: { paddingHorizontal: PAD },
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
    borderWidth: 1,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 0.5,
    elevation: 1,
  },
  fieldInput: {
    flex: 1,
    padding: 0,
    ...type(14, FONTS.medium),
    ...NO_TRACKING,
    color: '#121212',
  },

  rail: { paddingTop: 24, paddingHorizontal: PAD, gap: TILE_GAP },
  tile: {
    width: TILE_W,
    height: TILE_H,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#ECECEC',
  },
  /*
    Sized rather than pinned by its insets.

    Absolute with `top/left/right/bottom: 0` the image laid out at the tile's
    size but drew at its own — a 182x238 export anchored top-left and clipped,
    so every tile showed a 2x crop of one corner instead of the photograph.
    `100%` of the tile is what `cover` needs to have something to fit to.
  */
  tileImage: { width: '100%', height: '100%' },
  /*
    No border. The white ring that lifts it off the photograph is drawn into the
    asset itself — the feed's rail adds none either — so a border here is a
    second ring around the first.
  */
  tileAvatar: { position: 'absolute', left: 8, top: 10, width: 23, height: 23, borderRadius: 12 },
  tileFoot: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 29, justifyContent: 'flex-end', paddingHorizontal: 6, paddingBottom: 7 },
  tileHandle: { ...type(10, FONTS.medium), ...NO_TRACKING, color: '#FFFFFF' },

  filters: {
    marginTop: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: PAD,
  },
  filterRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  filter: { paddingHorizontal: 8, paddingVertical: 8, borderRadius: 50 },
  filterOn: {
    paddingHorizontal: 12,
    backgroundColor: '#37876C',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 0.5,
    elevation: 1,
  },
  filterLabel: { ...type(14, FONTS.medium), ...NO_TRACKING, color: '#6F6F6F' },
  filterLabelOn: { ...type(14, FONTS.medium), ...NO_TRACKING, color: '#FFFFFF' },
  filterButton: {
    width: 33,
    height: 33,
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

  sections: { marginTop: 20, gap: 32 },
  section: { gap: 20 },
  sectionHead: {
    height: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: PAD,
  },
  sectionName: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sectionLabel: { ...type(12, FONTS.semibold), color: '#6F6F6F' },
  sectionRule: { flex: 1, minWidth: 0, height: 0 },
  chevronUp: { transform: [{ rotate: '180deg' }] },

  rows: { gap: 18 },
  rowRule: { marginBottom: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: PAD },
  avatar: { width: AVATAR, height: AVATAR, borderRadius: AVATAR / 2 },
  rowBody: { flex: 1, minWidth: 0, gap: 4, marginLeft: -8 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  handle: { ...type(14, FONTS.medium), ...NO_TRACKING, color: '#121212', flexShrink: 1 },
  preview: { ...type(12, FONTS.medium), ...NO_TRACKING, color: '#6F6F6F' },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  streakCount: { ...type(13, FONTS.medium), ...NO_TRACKING, color: '#121212' },
  rowTail: { alignItems: 'flex-end', gap: 10 },
  at: { ...type(12, FONTS.medium), ...NO_TRACKING, color: '#6F6F6F' },
  badge: {
    width: BADGE,
    height: BADGE,
    borderRadius: BADGE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#37876C',
  },
  badgeOff: { opacity: 0 },
  badgeCount: { ...type(10, FONTS.medium), ...NO_TRACKING, color: '#FFFFFF' },
});
