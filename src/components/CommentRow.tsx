import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { ActionPill, actionRow } from './ActionPill';
import { BULLET_GAP, Bullet } from './Bullet';
import { LikePill } from './LikePill';
import { RepostPill } from './RepostPill';
import { SavePill } from './SavePill';
import { CommentIcon } from './icons/CommentIcon';
import { ShareForwardIcon } from './icons/ShareForwardIcon';
import { ThreeCirclesIcon } from './icons/ThreeCirclesIcon';
import type { Comment } from '../constants/feed';
import { PRESS_EASE, PRESS_IN_MS, PRESS_OUT_MS } from '../theme/press';
import { FONTS, NO_TRACKING, type } from '../theme/typography';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** The avatar, and so half of it — where the bracket meets a comment. */
const AVATAR = 32;
const AVATAR_MID = AVATAR / 2;

/** The overflow dots on a comment, which are smaller than the post's. */
const MORE_ICON = 14;

/* The bracket that gathers a comment and its replies — Figma node 1987:22462. */
const RAIL_W = 14;
/**
 * How far the ticks reach *into* the avatars they point at. The vertical rule
 * is then `RAIL_W` further out again, which is what keeps it clear of the
 * comment rather than running down the edge of the words.
 */
const RAIL_REACH = 3;
const RAIL_INSET = RAIL_REACH - RAIL_W;
const RAIL_COLOUR = '#CACACA';
const RAIL_STROKE = 0.8;

/** A comment, and the space before its first reply (Figma: 24). */
const REPLY_GAP = 24;
/** The comment's own words, and the row of pills under them. */
const ACTION_GAP = 12;

/**
 * How far a comment dims under a finger. A comment is a whole row of text, not
 * a chip, so it takes the press as a dim rather than the scale the controls
 * use — at `PRESS_SCALE` a full-width row visibly shifts sideways, which reads
 * as the page moving rather than as the row being pressed.
 */
const TAP_DIM = 0.38;

/**
 * One comment, and any replies under it — Figma node 1832:25870.
 *
 * The head is the post's own head one size down: avatar, handle, a grey
 * relation pill, and the timestamp on its own line underneath. The actions are
 * the same `ActionPill` the post uses, and a pill whose count the design omits
 * is rendered bare — `undefined` means "icon only", which is deliberately a
 * different thing from `0`.
 *
 * A reply is **not indented**. It renders through this same component at the
 * same left edge as the comment it answers, and what marks it as a reply is the
 * bracket out in the gutter: a 9pt rule that runs from the middle of the
 * parent's avatar to the middle of the last reply's, with a tick into each. A
 * thread of two or three replies stays readable at full width that way, where
 * an indent per level would have squeezed the third one into a column.
 *
 * `onOpen` and `onReply` are handed the comment they happened to, not the one
 * this row was given, so a tap on a reply opens that reply's own thread rather
 * than its parent's.
 */
export function CommentRow({
  comment,
  showReplies = true,
  onOpen,
  onReply,
  onAvatarMid,
}: {
  comment: Comment;
  /**
   * Whether the replies under it are drawn. A thread page opens *on* a comment
   * and lists its answers underneath as a section of their own, so there the
   * comment is asked to stand on its own and hand its replies over.
   */
  showReplies?: boolean;
  onOpen?: (comment: Comment) => void;
  onReply?: (comment: Comment) => void;
  /**
   * Where this row's avatar is centred, reported upwards so the comment above
   * can point its bracket at it. Internal — only a reply is ever asked.
   */
  onAvatarMid?: (mid: number) => void;
}) {
  const pressed = useSharedValue(0);
  const tap = useAnimatedStyle(() => ({ opacity: 1 - TAP_DIM * pressed.get() }));

  /**
   * Where the bracket starts and stops: the centre of this row's avatar, and
   * the centre of the last reply's.
   *
   * Both are measured rather than assumed. The avatar is centred in its head
   * row, so its middle is the row's middle — and the row is taller than the
   * avatar whenever the handle and timestamp stack, which is why taking half
   * the avatar put the tick two points high on every comment that had a
   * relation pill. Until the first layout the rail has no height and is not
   * drawn at all, so it arrives with the text rather than jumping into place.
   */
  const [avatarMid, setAvatarMid] = useState(AVATAR_MID);
  const [replyTop, setReplyTop] = useState(0);
  const [replyMid, setReplyMid] = useState(0);
  const replies = showReplies ? comment.replies ?? [] : [];
  const last = replies.length - 1;

  /**
   * What the bubble counts: the replies you cannot already see.
   *
   * Not the total. The replies shown under a comment are right there to be
   * read, so counting them again on the button above them tells the reader
   * something they can see for themselves — and with the "View more replies"
   * fold gone, this number is the only thing left that says there is more
   * behind a comment. Answered in full, it disappears: a bare bubble means
   * "this is all of it", which is the same thing the pills already do with a
   * count of nought elsewhere.
   */
  const unseen = (comment.comments ?? 0) - replies.length;

  const headLaid = (height: number) => {
    const mid = height / 2;
    setAvatarMid(mid);
    onAvatarMid?.(mid);
  };

  /** The run from this avatar's centre down to the last reply's. */
  const railH = replyTop && replyMid ? replyTop + replyMid - avatarMid : 0;

  return (
    <View style={styles.root}>
      {railH > 0 ? <View style={[styles.rail, { top: avatarMid, height: railH }]} /> : null}

      <View style={styles.wrap}>
        {/*
          Only the words are the way in. The pills sit outside this Pressable on
          purpose: they are their own actions, and a comment whose whole body
          including its buttons navigated away would make Like a coin toss
          between liking and leaving the page.
        */}
        <AnimatedPressable
          accessibilityRole={onOpen ? 'button' : undefined}
          accessibilityLabel={onOpen ? `Open ${comment.handle}'s comment` : undefined}
          disabled={!onOpen}
          onPressIn={() =>
            pressed.set(withTiming(1, { duration: PRESS_IN_MS, easing: PRESS_EASE }))
          }
          onPressOut={() =>
            pressed.set(withTiming(0, { duration: PRESS_OUT_MS, easing: PRESS_EASE }))
          }
          onPress={() => onOpen?.(comment)}
          style={[styles.block, tap]}
        >
          <View
            style={styles.head}
            onLayout={(e) => headLaid(e.nativeEvent.layout.height)}
          >
            <View style={styles.who}>
              <Image source={comment.avatar} style={styles.avatar} />
              <Identity comment={comment} />
            </View>

            {/* Smaller than the post's own (Figma 1987:22772): a comment's
                overflow is the quietest control on the page, and at the post's
                20 it read as the loudest thing in the row. */}
            <Pressable accessibilityRole="button" accessibilityLabel="More" hitSlop={10}>
              <ThreeCirclesIcon size={MORE_ICON} />
            </Pressable>
          </View>

          <Text style={styles.body}>{comment.body}</Text>
        </AnimatedPressable>

        <View style={actionRow.row}>
          <View style={actionRow.group}>
            <ActionPill
              label="Reply"
              count={unseen > 0 ? unseen : undefined}
              onPress={() => onReply?.(comment)}
            >
              <CommentIcon size={16} />
            </ActionPill>
            <LikePill likes={comment.likes} liked={comment.liked} />
            <RepostPill reposts={comment.reposts} />
            <SavePill saves={comment.saves} itemId={comment.id} />
          </View>

          <ActionPill label="Share" counts={false}>
            <ShareForwardIcon size={16} />
          </ActionPill>
        </View>
      </View>

      {replies.map((reply, i) => (
        <View
          key={reply.id}
          // Only the last one is measured, and only it decides where the
          // bracket ends — every reply above it is inside the run by
          // definition.
          onLayout={i === last ? (e) => setReplyTop(e.nativeEvent.layout.y) : undefined}
        >
          <CommentRow
            comment={reply}
            onOpen={onOpen}
            onReply={onReply}
            onAvatarMid={i === last ? setReplyMid : undefined}
          />
        </View>
      ))}

    </View>
  );
}

/**
 * A comment's head, which is one line — Figma nodes 1832:25873 and 1832:25911.
 *
 * Handle, who they are to you, a dot, when they said it. A post stacks a second
 * line under this one for the track it is playing; a comment has nothing to put
 * there, so the timestamp comes up beside the handle rather than sitting alone
 * under it with the row half empty.
 *
 * The relation keeps the quiet treatment "Friends" has always had here — 12pt
 * medium, grey, or the app's green when it is the creator answering in their
 * own thread — rather than the heavier cut the design gives "Creator".
 */
function Identity({ comment }: { comment: Comment }) {
  return (
    <View style={styles.identity}>
      <View style={styles.nameGroup}>
        <Text style={styles.handle} numberOfLines={1}>
          {comment.handle}
        </Text>
        {comment.relation ? (
          <Text style={[styles.meta, comment.accent && styles.accent]}>{comment.relation}</Text>
        ) : null}
      </View>
      <Bullet />
      <Text style={styles.meta}>{comment.ago}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: REPLY_GAP },
  wrap: { gap: ACTION_GAP },
  block: { gap: 8 },

  rail: {
    position: 'absolute',
    left: RAIL_INSET,
    width: RAIL_W,
    borderColor: RAIL_COLOUR,
    borderLeftWidth: RAIL_STROKE,
    borderTopWidth: RAIL_STROKE,
    borderBottomWidth: RAIL_STROKE,
    // Rounded on the left only: the two ticks run out to nothing on the right
    // rather than closing into a box.
    borderTopLeftRadius: 4,
    borderBottomLeftRadius: 4,
  },

  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  who: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  avatar: { width: AVATAR, height: AVATAR, borderRadius: AVATAR_MID },
  // `flexShrink` on the group and not on the time: a long handle gives way
  // before the timestamp does, because the timestamp is the same four words on
  // every row and truncating it would look like a fault.
  identity: { flexDirection: 'row', alignItems: 'center', gap: BULLET_GAP, flex: 1 },
  nameGroup: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 },
  handle: { ...type(14, FONTS.medium), ...NO_TRACKING, color: '#121212' },
  meta: { ...type(12, FONTS.medium), ...NO_TRACKING, color: '#6F6F6F' },
  /** The creator answering in their own thread, in the app's green. */
  accent: { color: '#37876C' },

  body: { ...type(14, FONTS.medium, 21), ...NO_TRACKING, color: '#121212' },

});
