/**
 * A profile, as the prototype knows one.
 *
 * **The variant is data, not a prop.** A profile either has stickers or it does
 * not, and which of the two screens the reader sees falls out of that — there
 * is no flag anywhere saying "show the sticker version". `MOCK_PROFILES` is the
 * only thing a backend replaces; the screen reads a `Profile` and draws whatever
 * it finds.
 */

import type { ComponentType } from 'react';

import { ForkKnifeIcon } from '../components/icons/ForkKnifeIcon';
import { MovieIcon } from '../components/icons/MovieIcon';
import { MusicIcon } from '../components/icons/MusicIcon';
import { SofaIcon } from '../components/icons/SofaIcon';

/**
 * A sticker on a profile.
 *
 * It stands for something the reader keeps coming back to, which is why it is
 * not a decoration the profile's owner chose: with real data these would be
 * derived from what they actually interact with, and `weight` is the seam for
 * that — the three heaviest win. It is carried here so the ordering is not
 * something the screen has to invent.
 */
export type Sticker = {
  id: string;
  /** What it is about, for the reader who cannot see pictures. */
  label: string;
  image: number;
  /**
   * Where it rests, in the design's own frame coordinates — measured off Figma
   * node 1832:29507, where the frame is 390 wide and its status bar is 60 tall.
   * The screen converts to the device's real inset.
   */
  x: number;
  y: number;
  size: number;
  /** How much of it they do. Only the order matters; the numbers are mock. */
  weight: number;
};

/** An interest, shown where the stickers would be when there are none. */
export type Interest = {
  label: string;
  Icon: ComponentType<{ size?: number; color?: string }>;
};

/** One tile of the two ragged columns. */
export type GridPost = {
  image: number;
  /** Its height in pt, off the design — the columns are ragged by design. */
  height: number;
  /** The count in its corner, or nothing. Already formatted. */
  views?: string;
};

export type Profile = {
  handle: string;
  /** The diamond beside the handle. */
  verified: boolean;
  bio: string;
  avatar: number;
  posts: number;
  followers: number;
  following: number;
  /** The three facts under the buttons: where, what link, what badge. */
  place: string;
  link: string;
  badge: string;
  /** Whether the reader already follows them. */
  following_them: boolean;
  /**
   * What they interact with most, heaviest first. Empty is a real answer — it
   * is what makes this the profile *without* stickers, and the interests are
   * shown in their place.
   */
  stickers: Sticker[];
  interests: Interest[];
  /** The grid: two columns, each read top to bottom. */
  posts_grid: GridPost[][];
};

const IMAGES = {
  avatar: require('../../assets/profile/avatar.png'),
  guitar: require('../../assets/profile/sticker-guitar.png'),
  chef: require('../../assets/profile/sticker-chef.png'),
  painter: require('../../assets/profile/sticker-painter.png'),
  /*
    The grid, one file per slot, all six from the design.

    Cropped to each slot's own aspect when the assets were prepared rather than
    at draw time: the tiles are three different shapes, and a photograph
    `cover`-fitted into a tall one loses most of its subject.
  */
  t1: require('../../assets/profile/grid-1.png'),
  t2: require('../../assets/profile/grid-2.png'),
  t3: require('../../assets/profile/grid-3.png'),
  t4: require('../../assets/profile/grid-4.png'),
  t5: require('../../assets/profile/grid-5.png'),
  t6: require('../../assets/profile/grid-6.png'),
};

/** How many stickers a profile may ever show, however many it has earned. */
export const MAX_STICKERS = 3;

/**
 * The three the design draws, at the positions it draws them — nodes
 * 1832:29636, 1832:29634 and 1832:29635.
 *
 * Each box is a good deal larger than the character in it: the artwork carries
 * its own transparent margin, so the box is where the sticker *sits* and not
 * where its ink lands. Moving one means moving the box.
 */
const STICKERS: Sticker[] = [
  { id: 'music', label: 'Music', image: IMAGES.guitar, x: 93.7, y: 44, size: 95.23, weight: 9 },
  { id: 'food', label: 'Cooking', image: IMAGES.chef, x: 277, y: 160, size: 98.05, weight: 7 },
  { id: 'art', label: 'Art', image: IMAGES.painter, x: 22.87, y: 173, size: 87.58, weight: 5 },
];

/**
 * The grid, straight off the design: two columns, ragged, 8 apart.
 *
 * Heights, photographs and counts are all the design's.
 */
const GRID: GridPost[][] = [
  [
    { image: IMAGES.t1, height: 169, views: '11.8k' },
    { image: IMAGES.t2, height: 217, views: '1k' },
    { image: IMAGES.t3, height: 169, views: '100k' },
  ],
  [
    { image: IMAGES.t4, height: 217, views: '8k' },
    { image: IMAGES.t5, height: 130, views: '250' },
    { image: IMAGES.t6, height: 169, views: '23.2k' },
  ],
];

const BASE: Omit<Profile, 'stickers'> = {
  handle: '@ducky_bach',
  verified: true,
  bio: 'Just a girl in a field of dandelions',
  avatar: IMAGES.avatar,
  posts: 278,
  followers: 278,
  following: 278,
  place: 'Lisbon, Portugal',
  link: 'Dubachluckies.com',
  badge: 'Music lover',
  following_them: false,
  interests: [
    { label: 'Coffee culture', Icon: ForkKnifeIcon },
    { label: 'Vinyl', Icon: MusicIcon },
    { label: 'Slow mornings', Icon: SofaIcon },
    { label: 'A24 films', Icon: MovieIcon },
  ],
  posts_grid: GRID,
};

/**
 * Mock: the two profiles the prototype can show.
 *
 * The same person twice, once with stickers and once without, because the point
 * is to be able to see both screens — not because two people happen to differ.
 */
export const MOCK_PROFILES: Record<'stickered' | 'plain', Profile> = {
  stickered: { ...BASE, stickers: STICKERS },
  plain: { ...BASE, stickers: [] },
};

/**
 * The stickers a profile actually shows: its heaviest, capped.
 *
 * The cap lives here rather than in the screen so that a profile arriving from
 * a backend with ten of them cannot put ten on the page.
 */
export function stickersFor(profile: Profile): Sticker[] {
  return [...profile.stickers].sort((a, b) => b.weight - a.weight).slice(0, MAX_STICKERS);
}

/**
 * Everyone the app can open a profile for, written out.
 *
 * Each is a different person rather than one profile wearing a different name:
 * their own bio, their own place, their own numbers, and their own answer to
 * whether they have earned any stickers. Two of them have none, which is what
 * makes the plain variant reachable by tapping around rather than by editing
 * code.
 *
 * Only the fields that differ are listed; the rest come from `BASE`.
 */
const PEOPLE: Record<string, Partial<Profile> & Pick<Profile, 'stickers'>> = {
  '@mauelch': {
    bio: 'Sourdough, slow mornings, and one very loud cat',
    place: 'Lagos, Nigeria',
    link: 'mauelch.cooks',
    badge: 'Top creator',
    posts: 412,
    followers: 18400,
    following: 302,
    stickers: [STICKERS[1], STICKERS[0]],
  },
  '@sophiebeee': {
    bio: 'Making things up and writing them down',
    place: 'Berlin, Germany',
    link: 'sophie.studio',
    badge: 'Early adopter',
    posts: 96,
    followers: 2140,
    following: 611,
    stickers: [],
  },
  '@jordan.adventures': {
    bio: 'Trails, tents, and questionable weather decisions',
    place: 'Cape Town, South Africa',
    link: 'jordanwalks.co',
    badge: 'Explorer',
    posts: 233,
    followers: 9870,
    following: 184,
    stickers: [STICKERS[2]],
  },
  '@marie.creates': {
    bio: 'Painting at night because the light lies in the day',
    place: 'Lisbon, Portugal',
    link: 'marie.paints',
    badge: 'Art club',
    posts: 158,
    followers: 5320,
    following: 425,
    stickers: [STICKERS[2], STICKERS[0], STICKERS[1]],
  },
  '@noah.t': {
    bio: 'Colour theory enjoyer. Deck apologist.',
    place: 'Amsterdam, Netherlands',
    link: 'noah.design',
    badge: 'Music lover',
    posts: 71,
    followers: 1280,
    following: 940,
    stickers: [],
  },
  '@theelenaa': {
    bio: 'Outside is free and I intend to use it',
    place: 'Nairobi, Kenya',
    link: 'elena.outdoors',
    badge: 'Explorer',
    posts: 187,
    followers: 6410,
    following: 233,
    stickers: [STICKERS[2]],
  },
};

/**
 * The profile behind a handle.
 *
 * Mock, but the *shape* is honest: a handle goes in, a whole profile comes out,
 * and the screen cannot tell this from a fetch. Replace the body of this
 * function and nothing above it changes.
 *
 * Somebody with no entry still gets a profile — the app has more handles in it
 * than are written out here, and a tap that opened nothing would read as a
 * broken control rather than as missing data.
 */
export function profileFor(handle: string, avatar: number): Profile {
  const known = PEOPLE[handle];
  if (known) return { ...BASE, handle, avatar, ...known };

  // Not written out. Their stickers are decided from the handle rather than at
  // random, so an unwritten person is at least the same person twice.
  const earned = [...handle].reduce((n, c) => n + c.charCodeAt(0), 0) % 2 === 0;
  return { ...BASE, handle, avatar, stickers: earned ? STICKERS : [] };
}

/** The design's frame is 390 wide with a 60pt status bar above the content. */

export const DESIGN_W = 390;
export const DESIGN_STATUS_H = 60;

