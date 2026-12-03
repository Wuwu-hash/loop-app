import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import type { HomeTab } from '../components/HomeTabBar';
import { POSTS, type Post } from '../constants/feed';
import { CHATS, type Chat } from '../constants/inbox';
import { MOCK_PROFILES, profileFor, type Profile } from '../constants/profile';
import { HIGHLIGHTS, type Highlight } from '../constants/search';
import { RESUMING, useSaveSpot } from '../dev/resume';
import { ReplyOverlay } from '../components/ReplyOverlay';
import { useToast } from '../components/Toast';
import { useThreads } from '../state/threads';
import { CanvasScreen } from './CanvasScreen';
import { ChatScreen } from './ChatScreen';
import { CreatePostScreen } from './CreatePostScreen';
import { HomeScreen } from './HomeScreen';
import { InboxScreen } from './InboxScreen';
import { PostDetailScreen } from './PostDetailScreen';
import { ProfileScreen } from './ProfileScreen';
import { SearchScreen } from './SearchScreen';
import { SettingsScreen } from './SettingsScreen';

/** The tabs that have a screen behind them. The dock shows four. */
const BUILT: HomeTab[] = ['home', 'search', 'messages', 'profile'];

/**
 * How long one tab dissolves into the other. Short — this is a change of
 * place, not a transition with something to say — but not nothing, because a
 * hard cut between two full screens of photographs is what reads as a flash.
 */
const TAB_FADE_MS = 190;
const TAB_EASE = Easing.out(Easing.quad);

/** Where a resumed web session left off — only ever set on the web demo. */
const BACK = RESUMING?.stage === 'home' ? RESUMING : null;

/** A visited profile is stored by handle; its face comes from wherever they posted or chatted. */
function avatarOf(handle: string): number | undefined {
  return (
    POSTS.find((p) => p.handle === handle)?.avatar ?? CHATS.find((c) => c.handle === handle)?.avatar
  );
}

const TAB_NAMES: Record<HomeTab, string> = {
  home: 'Home',
  search: 'Search',
  messages: 'Messages',
  profile: 'Your profile',
};

/**
 * What the dock switches between.
 *
 * Both screens stay mounted and *rendered* — the one not in front is held at
 * zero opacity rather than hidden with `display: 'none'`, and that distinction
 * is the whole point. A view that is `display: 'none'` is not drawn at all, so
 * its photos have never been decoded and the first visit to the tab decodes a
 * screenful of them at once, which is exactly the flash the feed used to have.
 * Held transparent, a tab is drawn and decoded from the first frame of the app
 * and is simply waiting: switching to it costs nothing, and it keeps its scroll
 * position and its pixels while it waits.
 *
 * Search sits above home and carries the whole transition in its own opacity.
 * Both screens are opaque, so fading the top one is a complete dissolve in
 * either direction — there is no frame where the two are both half-there over
 * bare background, which is what a symmetric cross-fade would give.
 *
 * Messages and profile have no screen yet, so selecting them does nothing at
 * all. Deliberately nothing: moving the selection to a tab that cannot draw
 * anything would leave the reader on a blank page with no way to read it as
 * "not built yet" rather than "broken".
 */
export function MainTabs() {
  const [tab, setTab] = useState<HomeTab>(BACK?.tab ?? 'home');

  /**
   * The post being read, or nothing.
   *
   * It lives here rather than on either tab because both open posts — the feed
   * from a card, search from a tile — and the page has to cover the dock as
   * well as whichever tab it was opened from. Held as the post itself rather
   * than an id, so the detail screen never has to look one up and cannot be
   * handed an id that no longer resolves.
   */
  const [reading, setReading] = useState<Post | null>(
    () => POSTS.find((p) => p.id === BACK?.post) ?? null,
  );
  const closePost = useCallback(() => setReading(null), []);

  /**
   * The canvas being explored, or nothing.
   *
   * It sits here, between the tabs and a post's page, and that stacking is what
   * makes going back from a post free: the canvas is never unmounted while a
   * post is open, so its pan position, its momentum and every card's place are
   * simply still there when the page above it closes. Nothing is saved and
   * restored because nothing was ever taken away.
   */
  const [canvas, setCanvas] = useState<Highlight | null>(
    () => HIGHLIGHTS.find((h) => h.id === BACK?.canvas) ?? null,
  );
  const closeCanvas = useCallback(() => setCanvas(null), []);

  /**
   * Whether the composer is up. The plus in the dock is on both tabs and the
   * page covers both, so it belongs here rather than on either of them.
   */
  const [composing, setComposing] = useState(false);
  const openComposer = useCallback(() => setComposing(true), []);
  const closeComposer = useCallback(() => setComposing(false), []);

  /**
   * The conversation being read, or nothing. Held as the chat itself for the
   * same reason `reading` holds the post: the screen never has to look one up.
   */
  const [chat, setChat] = useState<Chat | null>(
    () => CHATS.find((c) => c.id === BACK?.chat) ?? null,
  );
  const closeChat = useCallback(() => setChat(null), []);

  /**
   * Somebody else's profile, opened from their face or their handle.
   *
   * Separate from the profile *tab*, which is the reader's own: this is a place
   * you went to from a post and back out of, so it covers everything the way a
   * post's page does, while the tab sits down with the other tabs.
   */
  /** Whether settings is up, opened by the gear on the reader's own profile. */
  const [settings, setSettings] = useState(BACK?.settings ?? false);
  const openSettings = useCallback(() => setSettings(true), []);
  const closeSettings = useCallback(() => setSettings(false), []);

  const [visiting, setVisiting] = useState<Profile | null>(() => {
    const avatar = BACK?.visiting ? avatarOf(BACK.visiting) : undefined;
    return BACK?.visiting && avatar !== undefined ? profileFor(BACK.visiting, avatar) : null;
  });

  // Labelled by whatever is on top, so the mockup's button names the screen
  // the visitor was actually looking at.
  useSaveSpot(
    () => ({
      tab,
      chat: chat?.id ?? null,
      post: reading?.id ?? null,
      canvas: canvas?.id ?? null,
      visiting: visiting?.handle ?? null,
      settings,
      label: reading
        ? `${reading.handle}'s post`
        : chat
          ? `Chat with ${chat.handle}`
          : visiting
            ? `${visiting.handle}'s profile`
            : settings
              ? 'Settings'
              : canvas
                ? canvas.title
                : TAB_NAMES[tab],
    }),
    [tab, chat, reading, canvas, visiting, settings],
  );
  const closeVisit = useCallback(() => setVisiting(null), []);
  const visit = useCallback(
    (handle: string, avatar: number) => setVisiting(profileFor(handle, avatar)),
    [],
  );


  /**
   * The post being answered from the feed, or nothing.
   *
   * The comment chip on a card raises the composer where the reader is, rather
   * than carrying them to the post's own page first — so the composer is
   * mounted here, over the tabs and the dock, and the card it shows carries the
   * post and its photographs so it is clear what is being answered.
   */
  const [replying, setReplying] = useState<Post | null>(null);
  const closeReply = useCallback(() => setReplying(null), []);

  const { say } = useThreads();
  const toast = useToast();
  /**
   * Sending. There is nowhere for a new post to go yet — the feed is a
   * constant — so this closes the page and says so, which is the seam to post
   * from once there is a backend.
   */
  const post = useCallback(() => {
    setComposing(false);
    toast('Post shared');
  }, [toast]);

  /** A comment on the post, from the feed. It is waiting when you open it. */
  const send = useCallback(
    (body: string) => {
      if (!replying) return;
      say(replying.id, body);
      toast('Reply sent');
    },
    [replying, say, toast],
  );
  /*
    One value per tab that sits *over* home, rather than a single 0→1.

    Home is always drawn underneath; the other two are held transparent above
    it and fade in when chosen. With two of them a single value no longer says
    enough — it cannot express "search is going out while the inbox comes in" —
    so each carries its own, and every switch is one fading up while another
    fades down over the same ground.
  */
  // Seeded from the starting tab, which is only ever not home on a resumed web session.
  const searchShown = useSharedValue(tab === 'search' ? 1 : 0);
  const inboxShown = useSharedValue(tab === 'messages' ? 1 : 0);
  const profileShown = useSharedValue(tab === 'profile' ? 1 : 0);

  const select = useCallback(
    (next: HomeTab) => {
      if (!BUILT.includes(next)) return;
      setTab(next);
      const fade = { duration: TAB_FADE_MS, easing: TAB_EASE };
      searchShown.set(withTiming(next === 'search' ? 1 : 0, fade));
      inboxShown.set(withTiming(next === 'messages' ? 1 : 0, fade));
      profileShown.set(withTiming(next === 'profile' ? 1 : 0, fade));
    },
    [inboxShown, profileShown, searchShown],
  );

  const search = useAnimatedStyle(() => ({ opacity: searchShown.get() }));
  const inbox = useAnimatedStyle(() => ({ opacity: inboxShown.get() }));
  const profile = useAnimatedStyle(() => ({ opacity: profileShown.get() }));

  return (
    <View style={styles.root}>
      <View style={styles.page}>
        <HomeScreen
          tab={tab}
          onSelectTab={select}
          onOpenPost={setReading}
          onOpenProfile={visit}
          onCommentPost={setReplying}
          onCompose={openComposer}
        />
      </View>

      {/*
        `pointerEvents` follows the state rather than the animation: the moment
        a tab is chosen it owns the touches, so a tap that lands during the
        dissolve goes to the screen the reader is looking at rather than the one
        they just left.
      */}
      <Animated.View
        style={[styles.page, search]}
        pointerEvents={tab === 'search' ? 'auto' : 'none'}
      >
        <SearchScreen
          tab={tab}
          onSelectTab={select}
          onOpenPost={setReading}
          onOpenCanvas={setCanvas}
          onCompose={openComposer}
        />
      </Animated.View>

      <Animated.View
        style={[styles.page, inbox]}
        pointerEvents={tab === 'messages' ? 'auto' : 'none'}
      >
        <InboxScreen
          tab={tab}
          onSelectTab={select}
          onCompose={openComposer}
          onOpenChat={setChat}
        />
      </Animated.View>

      {/*
        A profile. The design draws it with a back button, so going back is what
        its own control does — here that means returning to whichever tab the
        reader came from, which is the feed.

        `MOCK_PROFILES.stickered` is what the tab shows. The other key is the
        same profile with an empty `stickers` array, which is what draws the
        plain variant — see `constants/profile.ts`.
      */}
      <Animated.View
        style={[styles.page, profile]}
        pointerEvents={tab === 'profile' ? 'auto' : 'none'}
      >
        <ProfileScreen
          profile={MOCK_PROFILES.stickered}
          onOpenSettings={openSettings}
          dockTab={tab}
          onSelectTab={select}
          onCompose={openComposer}
        />
      </Animated.View>

      {/* A conversation covers the inbox it was opened from, and the dock with
          it: it is a place you go, not a panel on the tab. */}
      {chat ? (
        <View style={StyleSheet.absoluteFill}>
          <ChatScreen chat={chat} onBack={closeChat} />
        </View>
      ) : null}

      {/* Over the tabs and under a post, for the reasons `canvas` gives. */}
      {canvas ? (
        <View style={StyleSheet.absoluteFill}>
          <CanvasScreen highlight={canvas} onOpenPost={setReading} onBack={closeCanvas} />
        </View>
      ) : null}

      {/*
        A post's own page, over everything: it is a place you go, not a panel on
        a tab, so both screens and the dock belong behind it.
      */}
      {reading ? (
        <View style={StyleSheet.absoluteFill}>
          <PostDetailScreen post={reading} onBack={closePost} onOpenProfile={visit} />
        </View>
      ) : null}

      {/* The composer, over everything: it is a page you go to from the dock,
          and the tabs and the dock belong behind it. */}
      {composing ? (
        <View style={StyleSheet.absoluteFill}>
          <CreatePostScreen onBack={closeComposer} onPost={post} />
        </View>
      ) : null}

      {/*
        Settings, over the profile it was opened from. It carries the dock,
        because the design draws it as a place inside the profile tab rather
        than a page laid over everything — going back is the dock, or the
        reader choosing another tab.
      */}
      {settings ? (
        <View style={StyleSheet.absoluteFill}>
          <SettingsScreen
            profile={MOCK_PROFILES.stickered}
            tab={tab}
            onSelectTab={(next) => {
              setSettings(false);
              select(next);
            }}
            onCompose={openComposer}
            onBack={closeSettings}
          />
        </View>
      ) : null}

      {/* Somebody else's profile, over the post it was opened from. */}
      {visiting ? (
        <View style={StyleSheet.absoluteFill}>
          <ProfileScreen profile={visiting} onBack={closeVisit} />
        </View>
      ) : null}

      {/* Over the feed, but under nothing: a post opened while the composer is
          up would be the reader going somewhere else entirely, so the two are
          never on screen together. */}
      <ReplyOverlay
        visible={replying !== null}
        to={replying}
        onClose={closeReply}
        onSubmit={send}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  // Stacked rather than laid out in a row: each page is the whole screen, and
  // the one in front covers the other completely.
  page: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
});
