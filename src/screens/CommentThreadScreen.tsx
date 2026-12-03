import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useBookmarkPicker } from '../components/BookmarkPicker';
import { CommentBar, commentBarHeight } from '../components/CommentBar';
import { CommentRow } from '../components/CommentRow';
import { Divider, LabelledDivider } from '../components/Divider';
import { PageHeader } from '../components/PageHeader';
import type { Comment } from '../constants/feed';

/** The page's inset, shared by the header and every comment. */
const PAD = 20;
/** The comment in hand, to the rule that closes it (Figma: 20). */
const FOCUS_GAP = 20;
/** The rest of the thread's own rhythm — rule to comment and back again. */
const THREAD_GAP = 16;

/**
 * One comment, read on its own — Figma node 1987:22463 ("other comments
 * screen").
 *
 * The comment that was tapped sits at the top with no rule above it, which is
 * what marks it as the subject of the page rather than the first item of a
 * list: the page opens *on* it. Everything else on the post follows underneath
 * behind a rule, in the order it appears on the post itself.
 *
 * Tapping another comment down there re-seats the page on that one rather than
 * stacking a second page on top. The thread is flat — every comment here is a
 * comment on the same post — so going "deeper" would be a fiction, and would
 * leave the reader with a back button that had to be pressed once per comment
 * they had glanced at.
 */
export function CommentThreadScreen({
  comment,
  comments,
  onBack,
  onReply,
  onAddComment,
}: {
  /** The comment the page opens on. */
  comment: Comment;
  /** Every comment on the post, this one included — it is filtered out below. */
  comments: Comment[];
  onBack: () => void;
  onReply: (comment: Comment) => void;
  /**
   * The bar raises a comment on the *post*, not a reply to the comment this
   * page is seated on — it says "Add a comment", and the page being about one
   * comment does not change what the words on the button promise. Answering
   * someone is what the Reply pill is for.
   */
  onAddComment: () => void;
}) {
  const insets = useSafeAreaInsets();
  /** The list holds still while a bookmark collection is being chosen. */
  const { picking } = useBookmarkPicker();

  /**
   * Which comment the page is seated on. It starts as the one that was tapped
   * to get here and moves when another is tapped; the page it belongs to does
   * not need to know, because leaving still means going back to the post.
   */
  /**
   * Which comment the page is seated on, held as an id rather than the comment
   * itself so it is read fresh from the thread on every render. Keeping the
   * object would mean a reply sent from this page landing in a copy the page
   * had stopped looking at, and the answer never appearing.
   */
  const [focusId, setFocusId] = useState(comment.id);
  const focus = find(comments, focusId) ?? comment;

  /**
   * What sits under the rule: the answers to the comment in hand first, then
   * the rest of the post's thread.
   *
   * A reply that was showing as a preview under its comment is not drawn a
   * second time in its bracket up top — the page is that comment's page, so its
   * answers belong in the section named for them rather than tucked under the
   * subject of the page. For the same reason a comment further down the list
   * drops its own preview of whichever reply is currently in hand.
   */
  const rest = [...(focus.replies ?? []), ...comments]
    .filter((c) => c.id !== focus.id)
    .map((c) =>
      c.replies?.some((r) => r.id === focus.id)
        ? { ...c, replies: c.replies.filter((r) => r.id !== focus.id) }
        : c,
    );

  const barH = commentBarHeight(insets.bottom);

  return (
    <View style={styles.root}>
      {/* The same title the post's own page wears: this is still that post,
          read from one of its comments rather than from the top. */}
      <PageHeader title="Post details" onBack={onBack} />

      <ScrollView
        // Still while a bookmark collection is being chosen: the finger is
        // already busy, and a list moving under the picker would take the post
        // it is pointing at away with it.
        scrollEnabled={!picking}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: barH + PAD }}
      >
        <View style={styles.focus}>
          {/* No `onOpen`: it is already open. Tapping it would re-seat the page
              on the comment it is already seated on, which is nothing. */}
          <CommentRow comment={focus} showReplies={false} onReply={onReply} />
        </View>

        <View style={styles.thread}>
          {rest.map((c, i) => (
            <View key={c.id} style={styles.threadItem}>
              {/*
                The first rule is the one that closes the comment the page opens
                on, so it carries the word for what comes after it. The rest run
                the full width of the screen while the comments they separate
                are inset — that contrast is what makes them read as divisions
                of the page rather than borders on a comment.
              */}
              {i === 0 ? <LabelledDivider label="Replies" /> : <Divider />}
              <View style={styles.commentWrap}>
                <CommentRow comment={c} onOpen={(next) => setFocusId(next.id)} onReply={onReply} />
              </View>
            </View>
          ))}
        </View>
      </ScrollView>

      <CommentBar bottomInset={insets.bottom} onPress={onAddComment} />
    </View>
  );
}

/** A comment anywhere in the thread — top level, or one reply down. */
function find(list: Comment[], id: string): Comment | undefined {
  for (const c of list) {
    if (c.id === id) return c;
    const reply = c.replies?.find((r) => r.id === id);
    if (reply) return reply;
  }
  return undefined;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F4F4F4' },

  focus: { paddingHorizontal: PAD, paddingBottom: FOCUS_GAP },
  /*
    The rules take no vertical space of their own (see `Divider`), so one gap
    here is both the space above a rule and the space below it.
  */
  thread: { gap: THREAD_GAP },
  threadItem: { gap: THREAD_GAP },
  commentWrap: { paddingHorizontal: PAD },
});
