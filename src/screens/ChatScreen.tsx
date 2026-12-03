import { useCallback, useMemo, useRef, useState } from 'react';
import {
  Image,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedKeyboard, useAnimatedStyle } from 'react-native-reanimated';

import { Divider } from '../components/Divider';
import { StreakCelebration } from '../components/StreakCelebration';
import { AttachmentIcon } from '../components/icons/AttachmentIcon';
import { BackIcon } from '../components/icons/BackIcon';
import { FireIcon } from '../components/icons/FireIcon';
import { PhoneIcon } from '../components/icons/PhoneIcon';
import { SendIcon } from '../components/icons/SendIcon';
import { ThreeCirclesIcon } from '../components/icons/ThreeCirclesIcon';
import { ME_AVATAR } from '../constants/feed';
import type { Chat, ChatMessage } from '../constants/inbox';
import { isMilestone, streakOf } from '../constants/streak';
import { CELEBRATE_STREAK } from '../dev/flags';
import { CARET } from '../theme/focusRing';
import { PRESS_FILL, usePressFeedback } from '../theme/press';
import { FONTS, NO_TRACKING, type } from '../theme/typography';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** The header's inset; the thread's own is one point tighter — Figma has 18. */
const PAD = 20;
const THREAD_PAD = 18;
const HEADER_H = 40;

/** A bubble: 10 across, 6 down, and the corner the design rounds it to. */
const BUBBLE_PAD_H = 10;
const BUBBLE_PAD_V = 6;
const BUBBLE_RADIUS = 16;
/** Between two bubbles from the same person, and between one group and the next. */
const BUBBLE_GAP = 4;
const GROUP_GAP = 16;
/** The little avatar over a group, and the drop from it to the first bubble. */
const GROUP_AVATAR = 24;
const AVATAR_GAP = 8;

/** The wash under the header and over the composer. */
const BAND_H = 108;
const BAND_STOP = 0.55943;
const KEY_GAP = 14;

/** Mine, and theirs. */
const MINE = '#37876C';

/**
 * A conversation — Figma node 1832:26147.
 *
 * Messages are grouped rather than drawn one by one: consecutive lines from the
 * same person share an avatar and a clock, which is what the design draws and
 * what makes a run of three short replies read as one thought instead of three
 * events. The grouping is derived from the thread here rather than stored on
 * it, so the data stays a flat list of what was said.
 *
 * The list is bottom-anchored. A conversation is read from its end, so it opens
 * there and stays there when the keyboard arrives — `maintainVisibleContentPosition`
 * is what keeps the last line still while the view shrinks around it.
 */
export function ChatScreen({ chat, onBack }: { chat: Chat; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const keyboard = useAnimatedKeyboard();
  const list = useRef<ScrollView>(null);
  const streak = streakOf(chat.id);

  /**
   * Whether the celebration is up.
   *
   * Decided once, when the conversation is opened, from the streak it was
   * handed — not from a date, a timer or anything it has to keep. Dismissing it
   * sets this false and it does not come back while the chat is open, which is
   * what makes it a moment rather than a thing in the way.
   */
  const [celebrating, setCelebrating] = useState(
    () => CELEBRATE_STREAK || isMilestone(streak),
  );
  const dismiss = useCallback(() => setCelebrating(false), []);

  /** Anything said from here, after what the thread arrived with. */
  const [sent, setSent] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const ready = draft.trim().length > 0;

  const send = useCallback(() => {
    if (!ready) return;
    setSent((was) => [
      ...was,
      { id: `me-${Date.now()}`, mine: true, body: draft.trim(), at: 'now' },
    ]);
    setDraft('');
    // Down to it, once the row is in the tree.
    requestAnimationFrame(() => list.current?.scrollToEnd({ animated: true }));
  }, [draft, ready]);

  /** The thread as one list, then cut into runs by who was speaking. */
  const groups = useMemo(() => runs([...chat.messages, ...sent]), [chat.messages, sent]);

  const bottomPad = Math.max(PAD, insets.bottom + 10);
  const barH = 13 + 44 + bottomPad;

  const lift = useAnimatedStyle(() => ({
    transform: [
      { translateY: -Math.max(0, keyboard.height.get() + KEY_GAP - bottomPad) },
    ],
  }));

  return (
    <View style={styles.screen}>
      <ScrollView
        ref={list}
        contentContainerStyle={[
          styles.thread,
          { paddingTop: insets.top + HEADER_H + 24, paddingBottom: barH + 16 },
        ]}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
      >
        {groups.map((group) => (
          <View key={group.messages[0].id}>
            {group.day === undefined ? null : <DayRule label={group.day} />}
            <Group group={group} chat={chat} />
          </View>
        ))}
      </ScrollView>

      {/* The header's own wash, so a bubble scrolling up dissolves under it
          rather than sliding behind a hard edge. */}
      <LinearGradient
        colors={['rgba(244,244,244,0.9)', 'rgba(244,244,244,0)']}
        locations={[1 - BAND_STOP, 1]}
        style={[styles.band, { top: 0, height: insets.top + BAND_H }]}
        pointerEvents="none"
      />

      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <RoundButton label="Back" onPress={onBack}>
          <BackIcon size={22} />
        </RoundButton>

        {/* Spans the whole header to centre on the frame, so it must let taps
            through to the buttons it lies over. */}
        <View style={[styles.who, { top: insets.top + 8 }]} pointerEvents="none">
          <Text style={styles.handle}>{chat.handle}</Text>
          {streak === 0 ? null : (
            <View style={styles.streak}>
              <FireIcon size={14} />
              <Text style={styles.streakCount}>{streak}</Text>
            </View>
          )}
        </View>

        <View style={styles.headerTail}>
          <RoundButton label="Call">
            <PhoneIcon size={20} />
          </RoundButton>
          <RoundButton label="Conversation options">
            <ThreeCirclesIcon size={20} />
          </RoundButton>
        </View>
      </View>

      <Animated.View style={[styles.bar, { paddingBottom: bottomPad }, lift]}>
        <LinearGradient
          colors={['rgba(244,244,244,0)', 'rgba(244,244,244,0.9)']}
          locations={[0, BAND_STOP]}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        <View style={styles.composer}>
          <SmallButton label="Attach something">
            <AttachmentIcon size={16} />
          </SmallButton>

          <View style={styles.field}>
            <TextInput
              style={styles.fieldInput}
              value={draft}
              onChangeText={setDraft}
              placeholder="Type your text here"
              placeholderTextColor="#A9A9A9"
              selectionColor={CARET}
              cursorColor={CARET}
              returnKeyType="send"
              onSubmitEditing={send}
              accessibilityLabel="Type your text here"
            />
          </View>

          <SendButton ready={ready} onPress={send} />
        </View>
      </Animated.View>

      {/* Over the conversation it belongs to, and over the composer: it is the
          thing to be looked at while it is up. */}
      {celebrating ? (
        <StreakCelebration
          chat={chat}
          streak={streak}
          onClose={dismiss}
          onShare={dismiss}
        />
      ) : null}
    </View>
  );
}

type Run = { mine: boolean; from?: string; messages: ChatMessage[]; day?: string };

/**
 * Cut a thread into runs of consecutive messages from the same person.
 *
 * Two things break a run besides the side it is on. A change of speaker, which
 * matters in a group where "not mine" covers several people — without it three
 * people in a row would share one avatar and read as one person. And a day
 * marker, because the rule has to go *between* two groups rather than land in
 * the middle of one.
 */
function runs(messages: ChatMessage[]): Run[] {
  const out: Run[] = [];

  for (const message of messages) {
    const last = out[out.length - 1];
    const same = last && last.mine === message.mine && last.from === message.from;
    if (same && message.day === undefined) {
      last.messages.push(message);
    } else {
      out.push({
        mine: message.mine,
        from: message.from,
        messages: [message],
        day: message.day,
      });
    }
  }

  return out;
}

/**
 * One run: an avatar, the bubbles, and the clock the last of them was sent at.
 *
 * In a group it is the face alone that says who is speaking — no name beside
 * it. `from` still cuts the runs, so each person keeps their own avatar and
 * their own clock rather than three people sharing one.
 */
function Group({ group, chat }: { group: Run; chat: Chat }) {
  const { mine, from, messages } = group;
  const at = messages[messages.length - 1].at;
  const face = mine ? ME_AVATAR : (from && chat.people?.[from]) || chat.avatar;

  return (
    <View style={[styles.group, mine && styles.groupMine]}>
      <Image source={face} style={styles.groupAvatar} />

      <View style={[styles.bubbles, mine && styles.bubblesMine]}>
        {messages.map((message) =>
          message.images === undefined ? (
            <View key={message.id} style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
              <Text style={mine ? styles.bodyMine : styles.body}>{message.body}</Text>
            </View>
          ) : (
            <Photos key={message.id} images={message.images} />
          ),
        )}
      </View>

      <Text style={styles.at}>{at}</Text>
    </View>
  );
}

/**
 * Pictures in a message: two of them, propped against each other.
 *
 * The design tilts them a few degrees apart and lets them overlap, which is the
 * whole of the effect — squared up in a row they would read as an attachment
 * list rather than as photographs someone sent.
 */
function Photos({ images }: { images: number[] }) {
  return (
    <View style={styles.photos}>
      {images.slice(0, 2).map((image, i) => (
        <View key={i} style={[styles.photo, i === 0 ? styles.photoBack : styles.photoFront]}>
          <Image source={image} style={styles.photoImage} resizeMode="cover" />
        </View>
      ))}
    </View>
  );
}

/** The rule that names a day, with the date sitting in a gap in it. */
function DayRule({ label }: { label: string }) {
  return (
    <View style={styles.day}>
      <View style={styles.dayRule}>
        <Divider />
      </View>
      <Text style={styles.dayLabel}>{label}</Text>
      <View style={styles.dayRule}>
        <Divider />
      </View>
    </View>
  );
}

/** A 40pt white disc — the header wears three of them. */
function RoundButton({
  label,
  onPress,
  children,
}: {
  label: string;
  onPress?: () => void;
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
      style={[styles.round, press.style]}
    >
      {children}
    </AnimatedPressable>
  );
}

/** The composer's 36pt discs. */
function SmallButton({ label, children }: { label: string; children: React.ReactNode }) {
  const press = usePressFeedback(PRESS_FILL.white);

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={[styles.small, press.style]}
    >
      {children}
    </AnimatedPressable>
  );
}

/** Grey until there is something to send, then the app's green. */
function SendButton({ ready, onPress }: { ready: boolean; onPress: () => void }) {
  const press = usePressFeedback(ready ? PRESS_FILL.primary : PRESS_FILL.disabledLike);

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel="Send"
      accessibilityState={{ disabled: !ready }}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={onPress}
      style={[styles.small, styles.send, press.style]}
    >
      <SendIcon size={16} color={ready ? '#FFFFFF' : '#8C8C8C'} />
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F4F4F4' },

  band: { position: 'absolute', left: 0, right: 0 },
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
  round: {
    width: HEADER_H,
    height: HEADER_H,
    borderRadius: HEADER_H / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 0.5,
    elevation: 1,
  },
  /*
    Absolutely centred on the *screen* rather than laid out between the buttons:
    the two ends are different widths — one button on the left, two on the right
    — so a flex middle would sit off-centre, and the design centres it on the
    frame.

    Given the button row's own height and offset rather than told to fill the
    header. An absolute child measures against the whole box, padding included,
    so left to fill it the handle centres on the status-bar inset as well and
    rides up above the buttons it is supposed to sit level with.
  */
  who: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: HEADER_H,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  handle: { ...type(16, FONTS.medium), ...NO_TRACKING, color: '#121212' },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  streakCount: { ...type(13, FONTS.medium), ...NO_TRACKING, color: '#121212' },
  headerTail: { flexDirection: 'row', alignItems: 'center', gap: 8 },

  /*
    Bottom-anchored. `flexGrow` lets the content fill a screen it does not
    otherwise reach, and `flex-end` puts it against the composer — so a
    conversation with three lines in it starts at the bottom and grows upward,
    the way a conversation does, rather than hanging under the header with the
    rest of the screen empty beneath it. A thread longer than the screen
    overflows and scrolls as normal; `flexGrow` does nothing once it does.
  */
  thread: {
    flexGrow: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: THREAD_PAD,
    gap: GROUP_GAP,
  },
  group: { alignItems: 'flex-start', gap: AVATAR_GAP },
  groupMine: { alignItems: 'flex-end' },
  groupAvatar: {
    width: GROUP_AVATAR,
    height: GROUP_AVATAR,
    borderRadius: GROUP_AVATAR / 2,
  },
  bubbles: { alignItems: 'flex-start', gap: BUBBLE_GAP, maxWidth: '84%' },
  bubblesMine: { alignItems: 'flex-end' },
  bubble: {
    paddingHorizontal: BUBBLE_PAD_H,
    paddingVertical: BUBBLE_PAD_V,
    borderRadius: BUBBLE_RADIUS,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 0.5,
    elevation: 1,
  },
  theirs: { backgroundColor: '#FFFFFF' },
  mine: { backgroundColor: MINE },
  body: { ...type(14, FONTS.medium, 20), ...NO_TRACKING, color: '#121212' },
  bodyMine: { ...type(14, FONTS.medium, 20), ...NO_TRACKING, color: '#FFFFFF' },
  at: { ...type(12, FONTS.medium), ...NO_TRACKING, color: '#6F6F6F' },

  // The pair lean opposite ways and overlap, so the box is narrower than the
  // two cards laid side by side would be.
  photos: { flexDirection: 'row', alignItems: 'center', height: 150 },
  photo: {
    width: 139,
    height: 138,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#ECECEC',
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  photoBack: { transform: [{ rotate: '-4deg' }] },
  photoFront: { marginLeft: -70, transform: [{ rotate: '4deg' }] },
  photoImage: { width: '100%', height: '100%' },

  day: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: GROUP_GAP },
  dayRule: { flex: 1, minWidth: 0, height: 0 },
  dayLabel: { ...type(12, FONTS.medium), ...NO_TRACKING, color: '#6F6F6F' },

  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 13,
    paddingHorizontal: PAD,
  },
  composer: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  small: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 0.5,
    elevation: 1,
  },
  send: { backgroundColor: '#E2E2E2' },
  field: {
    flex: 1,
    height: 44,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 50,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 0.5,
    elevation: 1,
  },
  fieldInput: { padding: 0, ...type(14, FONTS.medium), ...NO_TRACKING, color: '#121212' },
});
