import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ActionPill, actionRow } from './ActionPill';
import { BULLET_GAP, Bullet } from './Bullet';
import { LikePill } from './LikePill';
import { RepostPill } from './RepostPill';
import { SavePill } from './SavePill';
import { CommentIcon } from './icons/CommentIcon';
import { DiamondIcon } from './icons/DiamondIcon';
import { PlaylistIcon } from './icons/PlaylistIcon';
import { ShareForwardIcon } from './icons/ShareForwardIcon';
import { ThreeCirclesIcon } from './icons/ThreeCirclesIcon';
import type { Post } from '../constants/feed';
import { useThreads } from '../state/threads';
import { FONTS, NO_TRACKING, type } from '../theme/typography';

const PHOTO_W = 272;
const PHOTO_H = 280;
/**
 * One post: who, what they said, the photos, and what you can do with it.
 *
 * `onOpen` makes everything above the action row a target for opening the
 * post's own page. The pills are deliberately left outside it: they are
 * separate controls, and a tap meant for "like" must not also navigate.
 *
 * The author is the one exception inside that target. Their face and their
 * handle open *them*, not the post — which is what a reader expects of an
 * avatar anywhere, and the only way to reach a profile from the feed.
 */
export function PostCard({
  post,
  onOpen,
  onOpenAuthor,
  onComment,
  gutter = 0,
}: {
  post: Post;
  onOpen?: () => void;
  /** The avatar and handle, which open the person rather than the post. */
  onOpenAuthor?: () => void;
  /** Raise the composer on this post. The chip answers, not the whole card. */
  onComment?: () => void;
  /**
   * How far the card's text rows are held off the right edge, for a parent that
   * insets only the left so the photo row can run past the screen.
   *
   * The feed pads both sides itself and leaves this at 0; the post detail
   * screen sets it, because Figma draws the photographs bleeding off the right
   * there while the handle, the body, the tags and the share pill all stop at
   * the same 20pt gutter as everything else on the page.
   */
  gutter?: number;
}) {
  // What the post was drawn with, plus anything said on it since.
  const { added } = useThreads();
  const comments = post.comments + added(post.id);

  return (
    <View style={styles.post}>
      {/*
        The words are one target; the photographs are their own, below. They
        cannot share this Pressable: a `Pressable` claims the touch the moment a
        finger lands, and a horizontal `ScrollView` inside one never gets the
        drag — which is why the photo row would not scroll in the feed. Each
        photograph carries the same `onPress` instead, and a press inside a
        scroll view yields to the scroll as soon as the finger travels.
      */}
      <Pressable
        accessibilityRole={onOpen ? 'button' : undefined}
        accessibilityLabel={onOpen ? `Open ${post.handle}'s post` : undefined}
        onPress={onOpen}
        style={[styles.body_, { paddingRight: gutter }]}
      >
        <View style={styles.head}>
          {/*
            Nested inside the card's own target on purpose. A `Pressable` inside
            a `Pressable` wins the touch that lands on it, so the face and the
            handle open the person while everywhere else around them still
            opens the post.
          */}
          <Pressable
            accessibilityRole={onOpenAuthor ? 'button' : undefined}
            accessibilityLabel={onOpenAuthor ? `Open ${post.handle}'s profile` : undefined}
            onPress={onOpenAuthor}
            style={styles.who}
          >
            <Image source={post.avatar} style={styles.avatar} />
            <View style={styles.identity}>
              <View style={styles.nameRow}>
                <View style={styles.nameGroup}>
                  <Text style={styles.handle}>{post.handle}</Text>
                  {post.verified ? <DiamondIcon size={14} /> : null}
                </View>
                <Bullet />
                <Text style={[styles.meta, styles.time]}>{post.ago}</Text>
              </View>
              <View style={styles.trackRow}>
                <PlaylistIcon size={14} />
                <Text style={styles.meta} numberOfLines={1}>
                  {post.track}
                </Text>
              </View>
            </View>
          </Pressable>

          <Pressable accessibilityRole="button" accessibilityLabel="More" hitSlop={8}>
            <ThreeCirclesIcon size={20} />
          </Pressable>
        </View>

        <Text style={styles.body}>{post.body}</Text>

        <View style={styles.tags}>
          {post.tags.map((t) => (
            <Text key={t} style={styles.tag}>
              {t}
            </Text>
          ))}
        </View>
      </Pressable>

      {/* A pair of photos is wider than the column, so the row scrolls. A lone
          photo fills the column instead of sitting at a fixed width. Neither is
          held off the right edge: the photographs are the one row meant to run
          past the gutter rather than stop at it. */}
      {post.images.length > 1 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.photos}
        >
          {post.images.map((src, i) => (
            <Pressable
              key={i}
              accessibilityRole={onOpen ? 'imagebutton' : undefined}
              accessibilityLabel={onOpen ? `Open ${post.handle}'s post` : undefined}
              onPress={onOpen}
            >
              <Image source={src} style={styles.photo} resizeMode="cover" />
            </Pressable>
          ))}
        </ScrollView>
      ) : (
        <Pressable
          accessibilityRole={onOpen ? 'imagebutton' : undefined}
          accessibilityLabel={onOpen ? `Open ${post.handle}'s post` : undefined}
          onPress={onOpen}
        >
          <Image source={post.images[0]} style={styles.photoWide} resizeMode="cover" />
        </Pressable>
      )}

      <View style={[actionRow.row, { paddingRight: gutter }]}>
        <View style={actionRow.group}>
          <ActionPill
            label={`${comments} comments`}
            count={comments}
            onPress={onComment}
          >
            <CommentIcon size={16} />
          </ActionPill>
          <LikePill likes={post.likes} liked={post.liked} />
          <RepostPill reposts={post.reposts} />
          <SavePill saves={post.saves} itemId={post.id} />
        </View>

        <ActionPill label="Share" counts={false}>
          <ShareForwardIcon size={16} />
        </ActionPill>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  post: { gap: 8 },
  // The tappable part of the card. It carries the same 8pt rhythm the card
  // itself does, so wrapping the rows in it changes nothing about the layout.
  body_: { gap: 8 },

  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  who: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  avatar: { width: 32, height: 32, borderRadius: 16 },
  identity: { gap: 4, flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: BULLET_GAP },
  nameGroup: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  handle: { ...type(14, FONTS.medium), ...NO_TRACKING, color: '#121212' },
  meta: { ...type(12, FONTS.medium), ...NO_TRACKING, color: '#6F6F6F' },
  // The timestamp alone opens up, layered over `meta` so the override is
  // visible at the call site rather than buried in a near-duplicate style.
  // Positive tracking is against the file's -2% rule and the feed's own
  // `NO_TRACKING`, but "15mins ago" is small, grey and set beside a much
  // heavier handle, and it reads as cramped at 0 where the track line below
  // it does not.
  time: { letterSpacing: 0.4 },
  trackRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },

  body: { ...type(14, FONTS.medium, 21), ...NO_TRACKING, color: '#121212' },
  tags: { flexDirection: 'row', gap: 8 },
  tag: { ...type(14, FONTS.medium, 21), ...NO_TRACKING, color: '#37876C' },

  photos: { gap: 10 },
  // No placeholder fill. Nothing in the feed decodes after the screen has
  // loaded — every post is mounted once and filtering only hides them — so a
  // ground under the photo would never be covering anything, and a grey block
  // resolving into a picture is its own flash.
  photo: {
    width: PHOTO_W,
    height: PHOTO_H,
    borderRadius: 20,
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  photoWide: {
    width: '100%',
    height: PHOTO_H,
    borderRadius: 20,
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
});
