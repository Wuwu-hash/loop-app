import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useBookmarkPicker } from '../components/BookmarkPicker';
import { CommentBar, commentBarHeight } from '../components/CommentBar';
import { CommentRow } from '../components/CommentRow';
import { Divider } from '../components/Divider';
import { PageHeader } from '../components/PageHeader';
import { PostCard } from '../components/PostCard';
import { ReplyOverlay, type ReplyTarget } from '../components/ReplyOverlay';
import { type Comment, type Post } from '../constants/feed';
import { useThreads } from '../state/threads';
import { useToast } from '../components/Toast';
import { CommentThreadScreen } from './CommentThreadScreen';

/** The page's inset, shared by the header, the post and every comment. */
const PAD = 20;
/** Post to the rule that closes it (Figma: 439 → 459). */
const POST_GAP = 20;
/** The thread's own rhythm: rule to comment and comment to rule alike. */
const THREAD_GAP = 18;

/**
 * A post and its thread — Figma node 1832:25728.
 *
 * The post itself is the feed's own `PostCard`, unchanged: the design draws the
 * identical card here, so rendering a second near-copy of it would mean every
 * later change to a post had to be made twice. What this screen adds is the
 * header, the comments under a rule, and the composer.
 *
 * It scrolls as one list rather than a post pinned above a scrolling thread,
 * which is what the design shows — the photographs go up and out of the way as
 * you read, and the only thing that stays is the composer.
 *
 * It also owns the two places a thread can go from here: a comment opened on
 * its own page, and the raised composer. Both are held as state rather than
 * pushed anywhere, because both are still this post — going back from either
 * lands on this screen, and neither should cost the reader their scroll
 * position in the thread.
 */
export function PostDetailScreen({
  post,
  onBack,
  onOpenProfile,
}: {
  post: Post;
  onBack: () => void;
  /** The author, opened from their face or their handle on the card. */
  onOpenProfile?: (handle: string, avatar: number) => void;
}) {
  const insets = useSafeAreaInsets();
  /** The list holds still while a bookmark collection is being chosen. */
  const { picking } = useBookmarkPicker();
  /**
   * The thread as it stands, which is the post's own, or the stand-in one for a
   * post that was never written for the feed — plus anything said since. Read
   * from the store rather than the constant so a reply sent from here shows up
   * under it without the page having to be reopened.
   */
  const { thread: threadOn, say } = useThreads();
  const toast = useToast();
  const comments = threadOn(post.id);

  /** The comment being read on its own page, or nothing. */
  const [thread, setThread] = useState<Comment | null>(null);
  const closeThread = useCallback(() => setThread(null), []);

  /**
   * The raised composer, and who it is answering.
   *
   * Wrapped in an object because `null` inside it is meaningful: a reply with
   * no target is a comment on the post, which is what the bar itself raises.
   * The outer `null` is the only thing that means "not open".
   */
  const [reply, setReply] = useState<{ to: ReplyTarget | null; parentId?: string } | null>(null);
  const replyTo = useCallback((to: Comment) => setReply({ to, parentId: to.id }), []);
  // The bar raises the same composer the comment chip does, and shows the post
  // in it: by the time the keyboard is up the page is behind the blur, so the
  // card is the only thing left saying what is being answered.
  const addComment = useCallback(() => setReply({ to: post }), [post]);
  const closeReply = useCallback(() => setReply(null), []);

  /**
   * Sending it. The composer closes itself; this puts the words in the thread
   * and says so. Without a `parentId` it is a comment on the post, and with one
   * it is an answer to that comment.
   */
  const send = useCallback(
    (body: string) => {
      say(post.id, body, reply?.parentId);
      toast('Reply sent');
    },
    [post.id, reply?.parentId, say, toast],
  );

  /** What the bar covers, so the last comment can be scrolled clear of it. */
  const barH = commentBarHeight(insets.bottom);

  return (
    <View style={styles.root}>
      <PageHeader title="Post details" onBack={onBack} />

      <ScrollView
        // Still while a bookmark collection is being chosen: the finger is
        // already busy, and a list moving under the picker would take the post
        // it is pointing at away with it.
        scrollEnabled={!picking}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: barH + PAD }}
      >
        {/* Left inset here, right inset handed to the card: everything in it
            stops at the gutter except the photo row, which is meant to run off
            the edge of the screen. */}
        <View style={styles.postWrap}>
          <PostCard
            post={post}
            gutter={PAD}
            onOpenAuthor={
              onOpenProfile ? () => onOpenProfile(post.handle, post.avatar) : undefined
            }
            onComment={() => setReply({ to: post })}
          />
        </View>

        <Divider />

        <View style={styles.thread}>
          {comments.map((c) => (
            <View key={c.id} style={styles.threadItem}>
              <View style={styles.commentWrap}>
                <CommentRow comment={c} onOpen={setThread} onReply={replyTo} />
              </View>
              {/*
                The rule runs the full width of the screen while the comment it
                follows is inset — that contrast is what makes it read as a
                division of the page rather than a border on the comment.
                Including after the last one: the design closes the thread with
                a rule of its own ("Divider 8"), which is what stops the list
                from appearing to trail off under the composer's wash.
              */}
              <Divider />
            </View>
          ))}
        </View>
      </ScrollView>

      <CommentBar bottomInset={insets.bottom} onPress={addComment} />

      {/*
        A comment's own page, over this one for the same reason this one is over
        the feed: it is a place you go, not a panel. Mounted only while there is
        one to read, so the page starts at the top of its own thread each time
        rather than where it was left.
      */}
      {thread ? (
        <View style={StyleSheet.absoluteFill}>
          <CommentThreadScreen
            comment={thread}
            comments={comments}
            onBack={closeThread}
            onReply={replyTo}
            onAddComment={addComment}
          />
        </View>
      ) : null}

      {/*
        Last of everything: the composer is raised *over* whichever of the two
        pages the reader is on, and its scrim is meant to take the whole screen
        including the header.
      */}
      <ReplyOverlay
        visible={reply !== null}
        to={reply?.to ?? null}
        onClose={closeReply}
        onSubmit={send}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F4F4F4' },

  // Left inset only. The photo row is meant to run past the right edge, as it
  // does in the feed, so padding it on both sides would crop the second photo.
  postWrap: { paddingLeft: PAD, paddingBottom: POST_GAP },

  /*
    No `gap` on the two together: the rhythm is not even. Figma sets 20 between
    the post and the rule that closes it, and 18 everywhere inside the thread —
    rule to comment, comment to rule, all the way down. One gap would have to be
    both.
  */
  thread: { paddingTop: THREAD_GAP, gap: THREAD_GAP },
  threadItem: { gap: THREAD_GAP },
  commentWrap: { paddingHorizontal: PAD },
});
