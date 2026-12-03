import { useCallback, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated from 'react-native-reanimated';

import { Divider } from '../components/Divider';
import { HeaderButton, PageHeader } from '../components/PageHeader';
import { SetupButton } from '../components/SetupButton';
import { AiIcon } from '../components/icons/AiIcon';
import { CameraIcon } from '../components/icons/CameraIcon';
import { ChartBarIcon } from '../components/icons/ChartBarIcon';
import { ChevronRightIcon } from '../components/icons/ChevronRightIcon';
import { GroupIcon } from '../components/icons/GroupIcon';
import { LocationIcon } from '../components/icons/LocationIcon';
import { PhotoAlbumIcon } from '../components/icons/PhotoAlbumIcon';
import { ThreeCirclesIcon } from '../components/icons/ThreeCirclesIcon';
import { ToggleIcon } from '../components/icons/ToggleIcon';
import { ME_AVATAR } from '../constants/feed';
import { CARET } from '../theme/focusRing';
import { PRESS_FILL, usePressFeedback } from '../theme/press';
import { FONTS, NO_TRACKING, type } from '../theme/typography';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** The page's inset, shared with the header above it. */
const PAD = 20;
/** The composer card — Figma node 1832:26032. */
const CARD_H = 365;
const CARD_RADIUS = 18;
/** The row of buttons in the card's foot, and the chips further down. */
const ACTION_H = 36;
/** The foot of the page: the avatar, the button, and the 14 between them. */
const SEND_H = 44;
const SEND_GAP = 14;
/** The wash under it, shaped like the comment bar's so the two agree. */
const BAND_STOP = 0.55943;
const BAND_TOP_PAD = 13;

/** What the audio row offers. Placeholders until there is a library behind it. */
const TRACKS = [
  'Opera mini by Seyi vibez',
  'Paint The Town Red – Doja Cat',
  'Snooze – SZA',
];

/** And the location row. */
const PLACES = ['Nairobi, Kenya', 'London, UK', 'Lisbon, Portugal', 'Bali, Indonesia'];

/**
 * The composer — Figma node 1832:26022.
 *
 * A page rather than a sheet: it is where you go from the plus in the dock, and
 * it covers the tabs completely, so it carries the file's own `PageHeader` with
 * a second button on the right.
 *
 * What is live and what is not is worth stating, because the design draws them
 * identically. The text, the two rows of chips, the AI switch and Send are
 * real. The three buttons in the card's foot and the three disclosure chevrons
 * are not: each of them opens something — an attachment tray, a music library,
 * a place search, an audience picker — that has no design yet, and a control
 * that opens nothing is better left visibly inert than wired to a guess.
 */
export function CreatePostScreen({
  onBack,
  onPost,
}: {
  onBack: () => void;
  /** The post's body. Sending is the caller's business — this only collects it. */
  onPost: (body: string) => void;
}) {
  const insets = useSafeAreaInsets();

  const [body, setBody] = useState('');
  const [track, setTrack] = useState<string | null>(null);
  const [place, setPlace] = useState<string | null>(null);
  const [ai, setAi] = useState(false);

  const ready = body.trim().length > 0;
  const send = useCallback(() => {
    if (!ready) return;
    onPost(body.trim());
  }, [body, onPost, ready]);

  const bottomPad = Math.max(PAD, insets.bottom + 10);
  const barH = BAND_TOP_PAD + SEND_H + bottomPad;

  return (
    <View style={styles.screen}>
      <PageHeader
        title="Create post"
        onBack={onBack}
        trailing={
          <HeaderButton label="Post options">
            <ThreeCirclesIcon size={20} />
          </HeaderButton>
        }
      />

      {/*
        No `autoFocus`: the card is 365 tall and the options under it are most
        of the page, so opening straight into a keyboard put everything below
        the composer out of reach before the reader had seen it. The card is
        one tap away and the whole page is legible until they take it.

        `automaticallyAdjustKeyboardInsets` is what keeps the last row reachable
        once they do — the bar lifts off the keyboard, and without this the row
        it lifts over would be behind it.
      */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.body, { paddingBottom: barH + PAD }]}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}
      >
        {/* The card. Its foot is pinned to the bottom of a fixed 365 rather
            than following the text, which is what the design draws — the
            buttons are where the thumb expects them however much is typed. */}
        <View style={styles.card}>
          <TextInput
            style={styles.input}
            value={body}
            onChangeText={setBody}
            placeholder="What&rsquo;s going on!"
            placeholderTextColor="#6F6F6F"
            selectionColor={CARET}
            cursorColor={CARET}
            multiline
            accessibilityLabel="What's going on"
          />

          <View style={styles.cardFoot}>
            <CardButton label="Add photos">
              <PhotoAlbumIcon size={16} color="#121212" />
            </CardButton>
            <CardButton label="Take a photo">
              <CameraIcon size={16} color="#121212" />
            </CardButton>
            <CardButton label="Add a poll">
              <ChartBarIcon size={16} />
            </CardButton>
          </View>
        </View>

        <View style={styles.options}>
          <View style={styles.block}>
            <OptionRow icon={<GroupIcon size={16} />} label="Add audio" />
            <Chips>
              {TRACKS.map((name) => (
                <Chip
                  key={name}
                  label={name}
                  art
                  picked={track === name}
                  onPress={() => setTrack(track === name ? null : name)}
                />
              ))}
            </Chips>
          </View>

          <Divider />

          <View style={styles.block}>
            <OptionRow icon={<LocationIcon size={16} />} label="Location" />
            <Chips>
              {PLACES.map((name) => (
                <Chip
                  key={name}
                  label={name}
                  picked={place === name}
                  onPress={() => setPlace(place === name ? null : name)}
                />
              ))}
            </Chips>
          </View>

          <Divider />

          <OptionRow
            icon={<GroupIcon size={16} />}
            label="Who can view this post"
            value="Everyone"
          />

          <Divider />

          {/* The one row on the page whose control answers, so it is a button
              rather than a row with a chevron that does nothing. */}
          <AnimatedPressable
            accessibilityRole="switch"
            accessibilityState={{ checked: ai }}
            accessibilityLabel="Label post as AI generated"
            onPress={() => setAi((was) => !was)}
            style={styles.row}
          >
            <View style={styles.rowLead}>
              <AiIcon size={16} />
              <Text style={styles.rowLabel}>Label post as AI generated</Text>
            </View>
            <ToggleIcon size={32} on={ai} />
          </AnimatedPressable>
        </View>
      </ScrollView>

      {/*
        Stays at the foot of the page when the keyboard is up rather than riding
        above it.

        Every other bar in the app lifts, but those all hold the field being
        typed into. This one does not — the writing happens in the card above,
        and the only things down here are an avatar and a button. Lifted, they
        climbed over the middle of the card and covered the post being written,
        which is the one thing the reader needs to see. Left alone, the keyboard
        simply covers them until it is dismissed.
      */}
      <View style={[styles.bar, { paddingBottom: bottomPad }]}>
        <LinearGradient
          colors={['rgba(244,244,244,0)', 'rgba(244,244,244,0.9)']}
          locations={[0, BAND_STOP]}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        <View style={styles.sendRow}>
          <Image source={ME_AVATAR} style={styles.me} />
          <SetupButton
            label="Send post"
            enabled={ready}
            onPress={send}
            style={styles.send}
          />
        </View>
      </View>
    </View>
  );
}

/** One of the three in the card's foot: a grey disc with a 16pt glyph in it. */
function CardButton({ label, children }: { label: string; children: React.ReactNode }) {
  const press = usePressFeedback(PRESS_FILL.secondary);

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={[styles.cardButton, press.style]}
    >
      {children}
    </AnimatedPressable>
  );
}

/**
 * A settings row: a glyph, a label, and on the right either a value and a
 * chevron or just the chevron.
 *
 * Drawn at the design's 80%, which is what says these are settings rather than
 * the post — the card above them is the thing at full strength.
 */
function OptionRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value?: string;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.rowLead}>
        {icon}
        <Text style={styles.rowLabel}>{label}</Text>
      </View>
      <View style={styles.rowTail}>
        {value === undefined ? null : <Text style={styles.rowValue}>{value}</Text>}
        <ChevronRightIcon size={16} />
      </View>
    </View>
  );
}

/**
 * A row of chips that runs off the edge.
 *
 * The design draws them wider than the page — 459 of tracks in 354 of room —
 * so they scroll rather than wrap. `keyboardShouldPersistTaps` matters here:
 * the field above has focus while these are being chosen, and without it the
 * first tap on a chip is spent dismissing the keyboard.
 */
function Chips({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.chipRow}
    >
      {children}
    </ScrollView>
  );
}

/**
 * One chip. Picked, it takes the app's green — the same promotion a chosen
 * interest gets on the setup screens, so being selected looks the same
 * wherever it happens.
 */
function Chip({
  label,
  art,
  picked,
  onPress,
}: {
  label: string;
  /** Tracks carry a 20pt square where their artwork will go; places do not. */
  art?: boolean;
  picked: boolean;
  onPress: () => void;
}) {
  const press = usePressFeedback(picked ? PRESS_FILL.primary : PRESS_FILL.white);

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={{ selected: picked }}
      accessibilityLabel={label}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={onPress}
      style={[styles.chip, art ? styles.chipArt : styles.chipPlain, press.style]}
    >
      {art ? <View style={[styles.art, picked && styles.artOn]} /> : null}
      <Text
        style={[styles.chipLabel, picked && styles.chipLabelOn, art && styles.chipLabelArt]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F4F4F4' },
  scroll: { flex: 1 },
  body: { paddingHorizontal: PAD, gap: 16 },

  card: {
    height: CARD_H,
    borderRadius: CARD_RADIUS,
    backgroundColor: '#FFFFFF',
    paddingTop: 14,
    paddingBottom: 16,
    paddingHorizontal: 12,
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 0.5,
    elevation: 1,
  },
  // Takes the room the foot does not, and lays its text from the top — this is
  // a composer, not a field, so a short post starts at the top of the card.
  input: {
    flex: 1,
    padding: 0,
    textAlignVertical: 'top',
    ...type(14, FONTS.medium),
    ...NO_TRACKING,
    color: '#121212',
  },
  cardFoot: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardButton: {
    height: ACTION_H,
    minWidth: ACTION_H,
    paddingHorizontal: 10,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F4F4F4',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 0.5,
    elevation: 1,
  },

  options: { gap: 16 },
  block: { gap: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 12,
    opacity: 0.8,
  },
  rowLead: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 },
  rowLabel: { ...type(14, FONTS.medium), ...NO_TRACKING, color: '#121212' },
  rowTail: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  rowValue: { ...type(13, FONTS.medium), ...NO_TRACKING, color: '#6F6F6F' },

  chipRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 6,
    borderRadius: 50,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 0.5,
    elevation: 1,
  },
  chipArt: { paddingLeft: 6, paddingRight: 8 },
  chipPlain: { paddingLeft: 10, paddingRight: 11 },
  art: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#ECECEC' },
  // On a green chip the blank artwork has to lift off the fill, not sink into it.
  artOn: { backgroundColor: 'rgba(255,255,255,0.28)' },
  chipLabel: { ...type(13, FONTS.medium), ...NO_TRACKING, color: '#121212' },
  chipLabelOn: { color: '#FFFFFF' },
  // The design caps a track at 110 and lets the name truncate; a place is short
  // enough to sit at its own width.
  chipLabelArt: { width: 110 },

  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: BAND_TOP_PAD,
    paddingHorizontal: PAD,
  },
  sendRow: { flexDirection: 'row', alignItems: 'center', gap: SEND_GAP },
  me: { width: SEND_H, height: SEND_H, borderRadius: SEND_H / 2 },
  send: { flex: 1 },
});
