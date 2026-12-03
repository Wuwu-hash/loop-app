import type { ComponentType } from 'react';

import { ForkKnifeIcon } from '../components/icons/ForkKnifeIcon';
import { ForkKnifeRegularIcon } from '../components/icons/ForkKnifeRegularIcon';
import { MovieIcon } from '../components/icons/MovieIcon';
import { MovieRegularIcon } from '../components/icons/MovieRegularIcon';
import { MusicIcon } from '../components/icons/MusicIcon';
import { MusicRegularIcon } from '../components/icons/MusicRegularIcon';
import { SofaIcon } from '../components/icons/SofaIcon';
import { SofaRegularIcon } from '../components/icons/SofaRegularIcon';
import { UserFilledIcon } from '../components/icons/UserFilledIcon';
import { UserRegularIcon } from '../components/icons/UserRegularIcon';

/**
 * The home feed's placeholder content, from Figma node 1832:25091.
 *
 * It is shaped the way a real payload would be rather than baked into the
 * screen, so swapping in an API later is a change of source and not a rewrite
 * of the markup.
 *
 * The images are copies under `assets/feed/`, not the `figma-exports/` originals:
 * Metro's asset server URL-encodes the path it is given and then fails to read
 * it back, so any require whose directory or filename contains a space resolves
 * to a blank image. Keep these paths space-free.
 */

export type Story = {
  handle: string;
  image: number;
  avatar: number;
  /** How long ago it was posted, and what was playing — the story view's header. */
  ago: string;
  track: string;
};

/** The first tile is the composer, not a story, so it has only an avatar. */
export const ADD_STORY_AVATAR = require('../../assets/feed/stories/avatar-add.png');

/**
 * The story photos, exported from the Figma rail tiles at 4x — 364x476.
 *
 * 4x is Figma's ceiling for a frame export: the rail tile is 91x119, and the
 * export scale caps there however it is asked for. `StoryViewer` draws the same
 * asset full screen (~1170x2178px on a 3x device), so these are upscaled ~4.6x
 * under `cover` and will not be perfectly crisp. That is the trade — every
 * asset here comes from an export, with no dependency on anything outside the
 * repo.
 *
 * Sharper is possible but not by exporting: `download_assets` in the Figma MCP
 * returns a `rawImages` array — the designer's original uploads behind the
 * image fills, 676-736px wide here, which need only ~2x. If the stories ever
 * need to be sharper than this, that is the route, not a bigger export.
 *
 * Rail tiles: softgold 1930:25291, hazyhues 1930:25298, mara 1930:25305,
 * velvetnoon 1930:25312, in file qsudCXtc6t7UHMC0d93Q0b. Sources live in
 * `assets/figma-exports/Story images/` as Image 1-4, in that order.
 */
export const STORIES: Story[] = [
  {
    handle: '@softgold',
    ago: '20mins ago',
    track: 'Snooze \u2013 SZA',
    image: require('../../assets/feed/stories/softgold.png'),
    avatar: require('../../assets/feed/stories/avatar-softgold.png'),
  },
  {
    handle: '@hazyhues',
    ago: '45mins ago',
    track: 'Sunset Lover \u2013 Petit Biscuit',
    image: require('../../assets/feed/stories/hazyhues.png'),
    avatar: require('../../assets/feed/stories/avatar-hazyhues.png'),
  },
  {
    handle: '@drifting.mara',
    ago: '1hr ago',
    track: 'Cherry Wine \u2013 Hozier',
    image: require('../../assets/feed/stories/mara.png'),
    avatar: require('../../assets/feed/stories/avatar-mara.png'),
  },
  {
    handle: '@velvetnoon',
    ago: '2hrs ago',
    track: 'Redbone \u2013 Childish Gambino',
    image: require('../../assets/feed/stories/velvetnoon.png'),
    avatar: require('../../assets/feed/stories/avatar-velvetnoon.png'),
  },
  // The last three double as post authors below. Figma only ever exported four
  // story photos, so these borrow their own posts' images rather than invent a
  // fifth look — the same people turning up in both places is what a real feed
  // does anyway, and the collapsed cluster needs the extra faces.
  {
    handle: '@marie.creates',
    ago: '30min ago',
    track: 'As It Was \u2013 Harry Styles',
    image: require('../../assets/feed/posts/city-night.png'),
    avatar: require('../../assets/feed/avatars/marie.png'),
  },
  {
    handle: '@jordan.adventures',
    ago: '2hrs ago',
    track: 'Last Last \u2013 Burna Boy',
    image: require('../../assets/feed/posts/trail-run.png'),
    avatar: require('../../assets/feed/avatars/jordan.png'),
  },
  {
    handle: '@sophiebeee',
    ago: '1hr ago',
    track: 'Flowers \u2013 Miley Cyrus',
    image: require('../../assets/feed/posts/picnic.png'),
    avatar: require('../../assets/feed/avatars/sophiebeee.png'),
  },
  {
    handle: '@mauelch',
    ago: '15mins ago',
    track: 'Good Days \u2013 SZA',
    image: require('../../assets/feed/posts/portrait.png'),
    avatar: require('../../assets/feed/avatars/mauelch.png'),
  },
];

/** The filter labels, which are also what a post's `categories` refer to. */
export type FeedCategory = 'Food' | 'Lifestyle' | 'Film & TV' | 'Music';

type FilterIcon = ComponentType<{ size?: number; color?: string }>;

export type FeedFilter = {
  label: string;
  /** The resting cut of the glyph — the outline. */
  Icon: FilterIcon;
  /** The selected cut: the same glyph, filled. The weight is what marks the tab. */
  IconOn: FilterIcon;
  /**
   * Figma draws the music glyph two points smaller than the others and opens
   * the gap beside it by the same two, so every label sits the same distance
   * from its icon's ink rather than from its icon's box. Left off everywhere
   * the common 16/6 pairing is right.
   */
  iconSize?: number;
  gap?: number;
};

/** "For you" is not a category — it is the absence of one. */
export const FOR_YOU = 'For you';

export const FEED_FILTERS: FeedFilter[] = [
  { label: 'For you', Icon: UserRegularIcon, IconOn: UserFilledIcon },
  { label: 'Food', Icon: ForkKnifeRegularIcon, IconOn: ForkKnifeIcon },
  { label: 'Lifestyle', Icon: SofaRegularIcon, IconOn: SofaIcon },
  { label: 'Film & TV', Icon: MovieRegularIcon, IconOn: MovieIcon },
  {
    label: 'Music',
    Icon: MusicRegularIcon,
    IconOn: MusicIcon,
    iconSize: 14,
    gap: 8,
  },
];

export type Post = {
  /** Stable list key. The same author appears more than once, so the handle
      cannot serve as one. */
  id: string;
  handle: string;
  avatar: number;
  /** The diamond beside the handle. */
  verified?: boolean;
  ago: string;
  /** What they were listening to, shown under the handle. */
  track: string;
  /**
   * Which filters this post answers to. A post can belong to more than one —
   * a brunch with friends is food and lifestyle both — which is what keeps
   * every tab populated from a small set of posts rather than needing a
   * separate feed per tab.
   */
  categories: FeedCategory[];
  body: string;
  tags: string[];
  images: number[];
  comments: number;
  likes: number;
  /** A liked post shows the filled thumb in the design's red. */
  liked?: boolean;
  reposts: number;
  saves: number;
};

export const POSTS: Post[] = [
  {
    id: 'brunch-plate',
    handle: '@mauelch',
    avatar: require('../../assets/feed/avatars/mauelch.png'),
    verified: true,
    ago: '15mins ago',
    track: 'Good Days – SZA',
    categories: ['Food'],
    body: 'Sunday brunch hits different when you actually put effort in. Avo toast + eggs, 10/10.',
    tags: ['#brunchtime', '#avotoast'],
    images: [
      require('../../assets/feed/posts/brunch-plate.png'),
      require('../../assets/feed/posts/brunch-berries.png'),
    ],
    comments: 288,
    likes: 988,
    liked: true,
    reposts: 124,
    saves: 249,
  },
  {
    id: 'brunch-crew',
    handle: '@sophiebeee',
    avatar: require('../../assets/feed/avatars/sophiebeee.png'),
    ago: '1hr ago',
    track: 'Flowers – Miley Cyrus',
    categories: ['Food', 'Lifestyle'],
    body: "Spontaneous brunch day with this crew turned into one of those days you don't want to end. No real plans, just good music, way too many snacks, and the kind of laughing that makes your face hurt. This is exactly the energy I needed this week.",
    tags: ['#brunchday', '#goodvibes'],
    images: [
      require('../../assets/feed/posts/picnic.png'),
      require('../../assets/feed/posts/portrait.png'),
    ],
    comments: 32,
    likes: 78,
    reposts: 12,
    saves: 10,
  },
  {
    id: 'trail-walk',
    handle: '@jordan.adventures',
    avatar: require('../../assets/feed/avatars/jordan.png'),
    ago: '2hrs ago',
    track: 'Last Last – Burna Boy',
    categories: ['Lifestyle'],
    body: 'Explored the hidden trails behind the city today. The views were breathtaking, and I even found a quiet spot to read for a while. Nature really is the best therapy.',
    tags: ['#naturetherapy', '#trailwalk'],
    images: [
      require('../../assets/feed/posts/trail-run.png'),
      require('../../assets/feed/posts/greenery.png'),
    ],
    comments: 45,
    likes: 102,
    reposts: 18,
    saves: 22,
  },
  {
    id: 'late-night-art',
    handle: '@marie.creates',
    avatar: require('../../assets/feed/avatars/marie.png'),
    ago: '30min ago',
    track: 'As It Was – Harry Styles',
    categories: ['Lifestyle'],
    body: 'Just finished a late-night painting session inspired by the city lights. Sometimes, the silence and the colors blend into the perfect creative spark.',
    tags: ['#latenightart'],
    images: [require('../../assets/feed/posts/city-night.png')],
    comments: 27,
    likes: 56,
    reposts: 9,
    saves: 14,
  },
  {
    id: 'film-cinematography',
    handle: '@marie.creates',
    avatar: require('../../assets/feed/avatars/marie.png'),
    ago: '4hrs ago',
    track: 'As It Was \u2013 Harry Styles',
    categories: ['Film & TV'],
    body: 'Rewatched an old favourite last night purely for the way it lights a city at 3am. Half the story is in what the camera refuses to show you.',
    tags: ['#cinematography', '#filmnight'],
    images: [require('../../assets/feed/posts/city-night.png')],
    comments: 61,
    likes: 214,
    reposts: 31,
    saves: 88,
  },
  {
    id: 'film-night-in',
    handle: '@sophiebeee',
    avatar: require('../../assets/feed/avatars/sophiebeee.png'),
    ago: '6hrs ago',
    track: 'Flowers \u2013 Miley Cyrus',
    categories: ['Film & TV'],
    body: 'Started a Sunday film club with the flatmates. One pick each, no vetoes, everyone has to sit through it. Tonight was a three-hour epic and nobody made it to the end.',
    tags: ['#filmclub', '#sundayin'],
    images: [require('../../assets/feed/posts/portrait.png')],
    comments: 19,
    likes: 64,
    reposts: 7,
    saves: 12,
  },
  {
    id: 'music-walking-set',
    handle: '@jordan.adventures',
    avatar: require('../../assets/feed/avatars/jordan.png'),
    ago: '8hrs ago',
    track: 'Last Last \u2013 Burna Boy',
    categories: ['Music', 'Lifestyle'],
    body: 'Built a playlist for the long walks and it has quietly become the best thing I made this month. Forty minutes, no skips, all of it earned.',
    tags: ['#playlist', '#walkingmusic'],
    images: [require('../../assets/feed/posts/greenery.png')],
    comments: 38,
    likes: 91,
    reposts: 26,
    saves: 54,
  },
  {
    id: 'music-live-set',
    handle: '@mauelch',
    avatar: require('../../assets/feed/avatars/mauelch.png'),
    verified: true,
    ago: '11hrs ago',
    track: 'Good Days \u2013 SZA',
    categories: ['Music'],
    body: 'Caught a live set in a room that held maybe sixty people. No screens, no phones up, just the band and everyone leaning in. Worth every bit of the queue.',
    tags: ['#livemusic', '#smallvenues'],
    images: [require('../../assets/feed/posts/brunch-berries.png')],
    comments: 52,
    likes: 176,
    liked: true,
    reposts: 44,
    saves: 97,
  },
];

/**
 * One comment on a post — Figma node 1832:25728.
 *
 * Replies nest one level and no further, which is what the design draws: a
 * reply carries the elbow rule and sits indented under its parent, and the rest
 * of a long thread is folded behind "View N more replies" rather than indenting
 * again. So `replies` is a flat list on the top-level comment, not a tree.
 */
export type Comment = {
  id: string;
  handle: string;
  avatar: number;
  /**
   * The word after the handle. Only the creator wears one now — the post's own
   * author, answering in their thread, tinted green by `accent`. "Friends" used
   * to sit here on everyone you follow and it crowded the line: at a glance it
   * was the same word under every comment, and it cost the handle and the
   * timestamp the room they needed. The dot before the timestamp is drawn by
   * `Bullet`, not carried in this string.
   */
  relation?: string;
  accent?: boolean;
  ago: string;
  body: string;
  /**
   * The counts. Each is optional because the design leaves a pill bare when its
   * count is zero rather than printing a nought — so `undefined` means "show
   * the icon alone", which is a different thing from `0`.
   */
  comments?: number;
  likes?: number;
  liked?: boolean;
  reposts?: number;
  saves?: number;
  /** Replies shown inline under this one. */
  replies?: Comment[];
  /**
   * How many more replies the thread is hiding. Carried, but not drawn: the
   * fold that used to sit under a thread has been taken out, so this is here
   * for whatever replaces it rather than for anything on screen today.
   */
  moreReplies?: number;
};

/**
 * The comments on the brunch post. Keyed by post id so the detail screen can
 * look up whichever post was opened; only the one the design draws has a
 * thread, and the rest fall back to nothing.
 */
/**
 * The thread a post shows when it has none of its own.
 *
 * The search grid opens posts that were never written for the feed, and an
 * empty thread under a photograph reads as broken rather than as quiet. These
 * are deliberately about the picture and nothing else, so they sit under any of
 * them without claiming to know what it is.
 */
export const GENERIC_COMMENTS: Comment[] = [
  {
    id: 'g-ada',
    handle: '@adaokonkwo',
    avatar: require('../../assets/feed/avatars/sophiebeee.png'),
    ago: '18mins ago',
    body: 'Saving this one. The light is doing all the work and I am not mad about it.',
    likes: 24,
    reposts: 1,
  },
  {
    id: 'g-theo',
    handle: '@theo.makes',
    avatar: require('../../assets/feed/avatars/noah.png'),
    ago: '42mins ago',
    body: 'Okay but where is this, asking for a weekend',
    comments: 1,
    likes: 7,
    replies: [
      {
        id: 'g-theo-r',
        handle: '@marie.creates',
        avatar: require('../../assets/feed/avatars/marie.png'),
        relation: 'Creator',
        accent: true,
        ago: '30mins ago',
        body: 'Ten minutes from the station, I will send it over',
        likes: 12,
      },
    ],
  },
  {
    id: 'g-jordan',
    handle: '@jordan.adventures',
    avatar: require('../../assets/feed/avatars/jordan.png'),
    ago: '1hr ago',
    body: 'This is going straight on the moodboard',
    likes: 15,
    liked: true,
  },
];

export const COMMENTS: Record<string, Comment[]> = {
  'brunch-plate': [
    {
      id: 'sophie',
      handle: '@sophiebee',
      avatar: require('../../assets/feed/avatars/sophiebeee.png'),
      ago: '12mins ago',
      body: 'This looks so good, definitely trying this weekend!',
      likes: 34,
      reposts: 1,
    },
    {
      id: 'jordan',
      handle: '@jordan.adventures',
      avatar: require('../../assets/feed/avatars/jordan.png'),
      ago: '19mins ago',
      body: 'Adding strawberries was such a good call, 100/100',
      likes: 1,
      liked: true,
    },
    {
      id: 'marie',
      handle: '@marie.creates',
      avatar: require('../../assets/feed/avatars/marie.png'),
      ago: '25mins ago',
      body: 'Need the exact toast recipe please, mine never looks this good',
      comments: 6,
      moreReplies: 5,
      replies: [
        {
          id: 'marie-reply-author',
          handle: '@maulech',
          avatar: require('../../assets/feed/avatars/mauelch.png'),
          relation: 'Creator',
          accent: true,
          ago: '1hr ago',
          body: "Haha it's just sourdough toasted till crispy, nothing fancy!",
          likes: 34,
        },
      ],
    },
    {
      id: 'noah',
      handle: '@noah.t',
      avatar: require('../../assets/feed/avatars/noah.png'),
      ago: '39mins ago',
      body: 'Okay but how do you get the yolk that perfect, mine always breaks',
      likes: 34,
    },
  ],
  'brunch-crew': [
    {
      id: 'bc-marie',
      handle: '@marie.creates',
      avatar: require('../../assets/feed/avatars/marie.png'),
      ago: '22mins ago',
      body: 'The no-plans days are always the best ones, this looks so warm',
      likes: 52,
      reposts: 2,
    },
    {
      id: 'bc-noah',
      handle: '@noah.t',
      avatar: require('../../assets/feed/avatars/noah.png'),
      ago: '41mins ago',
      body: 'Who took this one, the light is unreal',
      comments: 3,
      likes: 18,
      moreReplies: 2,
      replies: [
        {
          id: 'bc-noah-r',
          handle: '@sophiebeee',
          avatar: require('../../assets/feed/avatars/sophiebeee.png'),
          relation: 'Creator',
          accent: true,
          ago: '36mins ago',
          body: 'Propped the phone on a water glass and hoped for the best',
          likes: 27,
        },
      ],
    },
    {
      id: 'bc-jordan',
      handle: '@jordan.adventures',
      avatar: require('../../assets/feed/avatars/jordan.png'),
      ago: '1hr ago',
      body: "Right, next one I'm inviting myself",
      likes: 9,
      liked: true,
    },
  ],
  'trail-walk': [
    {
      id: 'tw-mauelch',
      handle: '@mauelch',
      avatar: require('../../assets/feed/avatars/mauelch.png'),
      ago: '18mins ago',
      body: 'Which entrance did you take, I always end up on the paved loop',
      comments: 4,
      likes: 31,
      moreReplies: 3,
      replies: [
        {
          id: 'tw-mauelch-r',
          handle: '@jordan.adventures',
          avatar: require('../../assets/feed/avatars/jordan.png'),
          relation: 'Creator',
          accent: true,
          ago: '12mins ago',
          body: "The gate behind the old waterworks, it's unmarked but it's there",
          likes: 44,
        },
      ],
    },
    {
      id: 'tw-marie',
      handle: '@marie.creates',
      avatar: require('../../assets/feed/avatars/marie.png'),
      ago: '52mins ago',
      body: 'Saving this for the weekend, I need a day that looks like this',
      likes: 26,
      reposts: 4,
    },
    {
      id: 'tw-sophie',
      handle: '@sophiebeee',
      avatar: require('../../assets/feed/avatars/sophiebeee.png'),
      ago: '1hr ago',
      body: 'Breathtaking is right, that second view stopped me scrolling',
      likes: 12,
    },
  ],
  'late-night-art': [
    {
      id: 'la-sophie',
      handle: '@sophiebeee',
      avatar: require('../../assets/feed/avatars/sophiebeee.png'),
      ago: '33mins ago',
      body: 'The quiet hours really do make the best work, this is gorgeous',
      likes: 48,
      reposts: 3,
    },
    {
      id: 'la-noah',
      handle: '@noah.t',
      avatar: require('../../assets/feed/avatars/noah.png'),
      ago: '1hr ago',
      body: 'What are you painting on, the texture is doing a lot here',
      comments: 2,
      likes: 7,
    },
    {
      id: 'la-jordan',
      handle: '@jordan.adventures',
      avatar: require('../../assets/feed/avatars/jordan.png'),
      ago: '2hrs ago',
      body: 'City lights as a palette, stealing that idea entirely',
      likes: 21,
      liked: true,
    },
  ],
  'film-cinematography': [
    {
      id: 'fc-mauelch',
      handle: '@mauelch',
      avatar: require('../../assets/feed/avatars/mauelch.png'),
      ago: '27mins ago',
      body: 'Half the story in the lighting is exactly it, nobody talks about this enough',
      likes: 63,
      reposts: 6,
    },
    {
      id: 'fc-noah',
      handle: '@noah.t',
      avatar: require('../../assets/feed/avatars/noah.png'),
      ago: '48mins ago',
      body: 'Okay but you have to tell us which film',
      comments: 5,
      likes: 29,
      moreReplies: 4,
      replies: [
        {
          id: 'fc-noah-r',
          handle: '@marie.creates',
          avatar: require('../../assets/feed/avatars/marie.png'),
          relation: 'Creator',
          accent: true,
          ago: '44mins ago',
          body: 'If I say it out loud it stops being my secret rewatch',
          likes: 38,
        },
      ],
    },
    {
      id: 'fc-sophie',
      handle: '@sophiebeee',
      avatar: require('../../assets/feed/avatars/sophiebeee.png'),
      ago: '1hr ago',
      body: '3am city scenes are a whole genre at this point',
      likes: 14,
    },
  ],
  'film-night-in': [
    {
      id: 'fn-jordan',
      handle: '@jordan.adventures',
      avatar: require('../../assets/feed/avatars/jordan.png'),
      ago: '21mins ago',
      body: 'No vetoes is brave. How long before someone picks a four hour one',
      comments: 7,
      likes: 41,
      moreReplies: 6,
      replies: [
        {
          id: 'fn-jordan-r',
          handle: '@sophiebeee',
          avatar: require('../../assets/feed/avatars/sophiebeee.png'),
          relation: 'Creator',
          accent: true,
          ago: '16mins ago',
          body: 'Week three. We are still recovering',
          likes: 56,
        },
      ],
    },
    {
      id: 'fn-marie',
      handle: '@marie.creates',
      avatar: require('../../assets/feed/avatars/marie.png'),
      ago: '55mins ago',
      body: 'Starting this with my flat, thank you for the format',
      likes: 23,
      reposts: 5,
    },
    {
      id: 'fn-noah',
      handle: '@noah.t',
      avatar: require('../../assets/feed/avatars/noah.png'),
      ago: '2hrs ago',
      body: "Sitting through someone else's pick is the whole point",
      likes: 17,
      liked: true,
    },
  ],
  'music-walking-set': [
    {
      id: 'mw-marie',
      handle: '@marie.creates',
      avatar: require('../../assets/feed/avatars/marie.png'),
      ago: '35mins ago',
      body: 'Forty minutes no skips is a real achievement, please share it',
      comments: 4,
      likes: 37,
      moreReplies: 3,
      replies: [
        {
          id: 'mw-marie-r',
          handle: '@jordan.adventures',
          avatar: require('../../assets/feed/avatars/jordan.png'),
          relation: 'Creator',
          accent: true,
          ago: '29mins ago',
          body: "Tidying the order first, it's close",
          likes: 19,
        },
      ],
    },
    {
      id: 'mw-sophie',
      handle: '@sophiebeee',
      avatar: require('../../assets/feed/avatars/sophiebeee.png'),
      ago: '1hr ago',
      body: 'Walking playlists hit differently when the sequencing is right',
      likes: 28,
      reposts: 2,
    },
    {
      id: 'mw-mauelch',
      handle: '@mauelch',
      avatar: require('../../assets/feed/avatars/mauelch.png'),
      ago: '3hrs ago',
      body: 'This is my commute sorted',
      likes: 11,
    },
  ],
  'music-live-set': [
    {
      id: 'ml-sophie',
      handle: '@sophiebeee',
      avatar: require('../../assets/feed/avatars/sophiebeee.png'),
      ago: '24mins ago',
      body: 'Sixty people and no phones up sounds like something from another decade',
      likes: 59,
      reposts: 8,
    },
    {
      id: 'ml-noah',
      handle: '@noah.t',
      avatar: require('../../assets/feed/avatars/noah.png'),
      ago: '1hr ago',
      body: "Where was this, I'll take the queue",
      comments: 3,
      likes: 22,
      moreReplies: 2,
      replies: [
        {
          id: 'ml-noah-r',
          handle: '@mauelch',
          avatar: require('../../assets/feed/avatars/mauelch.png'),
          relation: 'Creator',
          accent: true,
          ago: '51mins ago',
          body: 'Small room off the market, they announce a day before',
          likes: 33,
        },
      ],
    },
    {
      id: 'ml-jordan',
      handle: '@jordan.adventures',
      avatar: require('../../assets/feed/avatars/jordan.png'),
      ago: '2hrs ago',
      body: 'Worth every bit of the queue, every time',
      likes: 16,
      liked: true,
    },
  ],
};

/** The signed-in reader's own avatar, shown beside the comment composer. */
export const ME_AVATAR = require('../../assets/feed/avatars/me.png');

/**
 * What their comments are signed. A placeholder: the nickname screen already
 * asks for this and `App.tsx` drops the profile on the floor, so this is the
 * second half of that seam — both become real together, once there is somewhere
 * to keep a profile.
 */
export const ME_HANDLE = '@you';
