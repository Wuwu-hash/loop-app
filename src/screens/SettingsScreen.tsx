import { useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated from 'react-native-reanimated';

import { Divider } from '../components/Divider';
import { HomeTabBar, type HomeTab } from '../components/HomeTabBar';
import { PageHeader } from '../components/PageHeader';
import { ChevronRightIcon } from '../components/icons/ChevronRightIcon';
import { CommentFilledIcon } from '../components/icons/CommentFilledIcon';
import { DiamondIcon } from '../components/icons/DiamondIcon';
import { DocumentIcon } from '../components/icons/DocumentIcon';
import { EditIcon } from '../components/icons/EditIcon';
import { ExitDoorIcon } from '../components/icons/ExitDoorIcon';
import { EyeIcon } from '../components/icons/EyeIcon';
import { ForbidIcon } from '../components/icons/ForbidIcon';
import { InformationIcon } from '../components/icons/InformationIcon';
import { LinkIcon } from '../components/icons/LinkIcon';
import { ListCheckIcon } from '../components/icons/ListCheckIcon';
import { LockIcon } from '../components/icons/LockIcon';
import { MailIcon } from '../components/icons/MailIcon';
import { NotificationIcon } from '../components/icons/NotificationIcon';
import { PasterIcon } from '../components/icons/PasterIcon';
import { SearchIcon } from '../components/icons/SearchIcon';
import { SunIcon } from '../components/icons/SunIcon';
import { ToggleIcon } from '../components/icons/ToggleIcon';
import { WastebasketIcon } from '../components/icons/WastebasketIcon';
import type { Profile } from '../constants/profile';
import { CARET, RING_SPREAD, useFocusRing } from '../theme/focusRing';
import { PRESS_FILL, usePressFeedback } from '../theme/press';
import { FONTS, NO_TRACKING, type } from '../theme/typography';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** The page's gutter, and the room under the header row. */
const PAD = 20;
const HEADER_GAP = 24;
/** The white disc a row's glyph sits in, and the crown image inside one. */
const BADGE = 33;
/** Between a section's rule and its rows, and between the rows themselves. */
const HEAD_GAP = 19;
const ROW_GAP = 16;
/** Between one section and the next. */
const SECTION_GAP = 24;

/** The crown has no vector export, so the profile's own image stands in. */
const CROWN = require('../../assets/profile/crown.png');

type Row = {
  label: string;
  icon: React.ReactNode;
  /** A word on the right, before the chevron. */
  value?: string;
  /** A switch instead of a chevron. */
  toggle?: boolean;
};

type Section = { name: string; rows: Row[] };

/**
 * Everything the settings page lists — Figma node 1832:28195, in its order.
 *
 * Written out as data rather than markup so the page is a list of sections and
 * the rows are all the same component. The design draws sixteen of them and
 * they differ only in their glyph, their words, and whether the right-hand end
 * is a chevron, a value or a switch.
 */
const SECTIONS: Section[] = [
  {
    name: 'Account',
    rows: [
      { label: 'Email & password', icon: <MailIcon size={16} color="#121212" /> },
      { label: 'Linked accounts', icon: <LinkIcon size={16} color="#121212" /> },
    ],
  },
  {
    name: 'Subscriptions',
    rows: [
      { label: 'Loop pro', icon: <DiamondIcon size={16} />, value: 'Free' },
      {
        label: 'Creator subscriptions',
        icon: <Image source={CROWN} style={{ width: 16, height: 16 }} resizeMode="contain" />,
      },
    ],
  },
  {
    name: 'Privacy',
    rows: [
      { label: 'Who can message me', icon: <LockIcon size={16} /> },
      { label: 'Who can see my posts', icon: <EyeIcon size={16} color="#121212" /> },
      { label: 'Blocked accounts', icon: <ForbidIcon size={16} /> },
    ],
  },
  {
    name: 'Notifications',
    rows: [
      { label: 'Push notifications', icon: <NotificationIcon size={16} />, toggle: true },
      { label: 'Messages & replies', icon: <CommentFilledIcon size={16} color="#121212" /> },
    ],
  },
  {
    name: 'Preferences',
    rows: [
      { label: 'My interests', icon: <ListCheckIcon size={16} /> },
      { label: 'Dark mode', icon: <SunIcon size={16} /> },
      { label: 'Customization', icon: <PasterIcon size={16} /> },
    ],
  },
  {
    name: 'Support',
    rows: [
      { label: 'Help center', icon: <InformationIcon size={16} /> },
      { label: 'Terms & privacy policy', icon: <DocumentIcon size={16} /> },
    ],
  },
  {
    name: 'Account actions',
    rows: [
      { label: 'Log out', icon: <ExitDoorIcon size={16} /> },
      { label: 'Delete account', icon: <WastebasketIcon size={16} /> },
    ],
  },
];

/**
 * Settings — Figma node 1832:28195.
 *
 * A long list, and the only thing on it that answers is the push-notification
 * switch: every other row opens a page that has not been designed yet, so they
 * are drawn and inert rather than wired to a guess. The search field is live in
 * the same sense as the one on the search screen — it takes typing and nothing
 * comes back.
 */
export function SettingsScreen({
  profile,
  tab,
  onSelectTab,
  onCompose,
  onBack,
}: {
  profile: Profile;
  tab: HomeTab;
  onSelectTab: (tab: HomeTab) => void;
  onCompose: () => void;
  /** Back to the profile this was opened from. */
  onBack: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [push, setPush] = useState(true);

  return (
    <View style={styles.screen}>
      {/*
        The file's own header — Figma node 2036:21289 draws exactly it: the back
        button, the title centred on the frame, and a button on the right at
        zero opacity holding the middle in place. `PageHeader`'s spacer is that
        same invisible weight, so this needs nothing of its own.
      */}
      {/* 24 under the row — everything below it, the field, the profile line
          and the sections, starts from there. */}
      <PageHeader title="Settings" onBack={onBack} gap={HEADER_GAP} />

      <ScrollView
        contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 120 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.top}>
          <SearchField />

          <View style={styles.me}>
            <Image source={profile.avatar} style={styles.avatar} />
            <View style={styles.meText}>
              <Text style={styles.handle}>{profile.handle}</Text>
              <Text style={styles.bio} numberOfLines={1}>
                {profile.bio}
              </Text>
            </View>
            <RoundButton label="Edit profile">
              <EditIcon size={16} />
            </RoundButton>
          </View>

          <Promo />
        </View>

        {SECTIONS.map((section) => (
          <View key={section.name} style={styles.section}>
            <View style={styles.sectionHead}>
              <Text style={styles.sectionLabel}>{section.name}</Text>
              <View style={styles.sectionRule}>
                <Divider />
              </View>
            </View>

            <View style={styles.rows}>
              {section.rows.map((row, i) => (
                <View key={row.label}>
                  {i === 0 ? null : (
                    <View style={styles.rowRule}>
                      <Divider />
                    </View>
                  )}
                  <SettingRow
                    row={row}
                    on={push}
                    onToggle={() => setPush((was) => !was)}
                  />
                </View>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>

      <HomeTabBar tab={tab} onSelect={onSelectTab} onCompose={onCompose} />
    </View>
  );
}

/** One row: a glyph in a disc, a label, and whatever sits on the right. */
function SettingRow({ row, on, onToggle }: { row: Row; on: boolean; onToggle: () => void }) {
  const press = usePressFeedback();

  return (
    <AnimatedPressable
      accessibilityRole={row.toggle ? 'switch' : 'button'}
      accessibilityState={row.toggle ? { checked: on } : undefined}
      accessibilityLabel={row.label}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={row.toggle ? onToggle : undefined}
      style={[styles.row, press.style]}
    >
      <View style={styles.badge}>{row.icon}</View>
      <Text style={styles.rowLabel} numberOfLines={1}>
        {row.label}
      </Text>

      {row.toggle ? (
        <ToggleIcon size={34} on={on} />
      ) : (
        <View style={styles.rowTail}>
          {row.value === undefined ? null : <Text style={styles.rowValue}>{row.value}</Text>}
          <ChevronRightIcon size={20} />
        </View>
      )}
    </AnimatedPressable>
  );
}

/**
 * The card selling Loop pro.
 *
 * The mascot is placed and turned exactly as the design has it — off the card's
 * right edge, above its top, and leaning back eighteen degrees — and the card
 * clips it, which is what makes it read as reaching out of the box rather than
 * sitting in it.
 */
function Promo() {
  const press = usePressFeedback(PRESS_FILL.white);

  return (
    <View style={styles.promo}>
      {/* The gradient fills the card edge to edge. It has to sit outside the
          padding — an absolutely positioned image inside a padded box resolves
          its width against the *content* box, which left the card's own colour
          showing as a hard block down one side. */}
      <Image
        source={require('../../assets/settings/promo-bg.png')}
        style={styles.promoBg}
        resizeMode="cover"
      />
      <Image
        source={require('../../assets/settings/promo-mascot.png')}
        style={styles.promoMascot}
        resizeMode="contain"
      />

      <View style={styles.promoInner}>
        <View style={styles.promoText}>
          <Text style={styles.promoTitle}>Get closer to friends!</Text>
          <Text style={styles.promoBlurb}>
            Unlock custom profile themes, and priority access to new features.
          </Text>
        </View>

        <AnimatedPressable
          accessibilityRole="button"
          accessibilityLabel="Go pro"
          onPressIn={press.onPressIn}
          onPressOut={press.onPressOut}
          style={[styles.pro, press.style]}
        >
          <Text style={styles.proLabel}>Go pro!</Text>
        </AnimatedPressable>
      </View>
    </View>
  );
}

/** The field at the top. Live, and answered by nothing, like the others. */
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
            placeholder="Search"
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

/** A white disc — the edit button, and the row glyph's own background. */
function RoundButton({ label, children }: { label: string; children: React.ReactNode }) {
  const press = usePressFeedback(PRESS_FILL.white);

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      hitSlop={8}
      style={[styles.badge, press.style]}
    >
      {children}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F4F4F4' },

  // No top padding of its own: the header's `gap` is the whole of the space.
  body: { gap: SECTION_GAP },
  top: { gap: 24, paddingHorizontal: PAD },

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

  me: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  avatar: { width: 44, height: 44, borderRadius: 22 },
  meText: { flex: 1, minWidth: 0, gap: 4 },
  handle: { ...type(14, FONTS.medium), ...NO_TRACKING, color: '#121212' },
  bio: { ...type(12, FONTS.medium), ...NO_TRACKING, color: '#6F6F6F' },

  // No padding here, so the gradient has the whole box to fill.
  promo: {
    height: 135,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 4,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 1,
    elevation: 1,
  },
  promoInner: {
    flex: 1,
    paddingTop: 14,
    paddingBottom: 16,
    paddingHorizontal: 12,
    justifyContent: 'space-between',
  },
  promoBg: { position: 'absolute', width: '100%', height: '100%' },
  /*
    Figma wraps this in a 279.8 box at (144, -18) and centres the 221.8 image
    inside it, so the image's own corner is 29 further in on both axes — using
    the wrapper's origin put it low and right, hanging out of the bottom of the
    card. No `zIndex`: the order it is written in is the order it stacks, which
    is over the gradient and under the words.
  */
  promoMascot: {
    position: 'absolute',
    left: 173,
    top: 11,
    width: 222,
    height: 222,
    transform: [{ rotate: '-18.11deg' }],
  },
  promoText: { gap: 6, width: 236 },
  promoTitle: { ...type(20, FONTS.semibold), color: '#FFFFFF' },
  promoBlurb: { ...type(12, FONTS.medium, 18), ...NO_TRACKING, color: '#FFFFFF', width: 201 },
  pro: {
    width: 128,
    height: 34,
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
  proLabel: { ...type(14, FONTS.medium), ...NO_TRACKING, color: '#37876C' },

  section: { gap: HEAD_GAP },
  sectionHead: {
    height: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: PAD,
  },
  sectionLabel: { ...type(14, FONTS.semibold), color: '#6F6F6F' },
  sectionRule: { flex: 1, minWidth: 0, height: 0 },

  rows: { gap: ROW_GAP, paddingHorizontal: PAD },
  rowRule: { marginBottom: ROW_GAP },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  badge: {
    width: BADGE,
    height: BADGE,
    borderRadius: BADGE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 0.5,
    elevation: 1,
  },
  rowLabel: { ...type(14, FONTS.medium), ...NO_TRACKING, color: '#121212', flex: 1, minWidth: 0 },
  rowTail: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowValue: { ...type(14, FONTS.medium), ...NO_TRACKING, color: '#6F6F6F' },
});
