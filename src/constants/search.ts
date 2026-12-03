import type { ImageSourcePropType } from 'react-native';

import type { Post } from './feed';

/**
 * What the search tab shows before anything has been searched for — Figma node
 * 1832:27772. Mock content, in the same shape a feed endpoint would hand back.
 */

/** One of the wide cards at the top: a collection, not a post. */
export type Highlight = {
  id: string;
  title: string;
  blurb: string;
  image: ImageSourcePropType;
};

/**
 * The carousel above "Curated for you". The design ships one slide and a page
 * indicator; the indicator is drawn from this list, so the row of dots is
 * however many collections there are rather than a fixed row of eight.
 *
 * Only the first is the designed one. The other two are placeholder copy over
 * art borrowed from the grid below, so the paging has something to page — swap
 * them for real collections when there are any.
 */
export const HIGHLIGHTS: Highlight[] = [
  {
    id: 'breakfast',
    title: 'Breakfast ideas',
    blurb: 'Quick recipes to start your morning right',
    image: require('../../assets/search/hero-breakfast.png'),
  },
  {
    id: 'slow-mornings',
    title: 'Slow mornings',
    blurb: 'Coffee, pastry, and somewhere to sit for an hour',
    image: require('../../assets/search/cards/coffee-cake.png'),
  },
  {
    id: 'golden-hour',
    title: 'Golden hour',
    blurb: 'The half hour everyone reaches for their camera',
    image: require('../../assets/search/cards/sunset-shore.png'),
  },
];

/**
 * One tile of the two-column grid. `height` is the card's own height in pt,
 * taken from the design: the columns are ragged by design rather than by a
 * measurement, which is what lets the grid lay out without measuring anything.
 */
export type Discovery = {
  id: string;
  // `number`, not `ImageSourcePropType`: these are all `require`d assets, and
  // the feed's own `Post` types its pictures the same way — so a tile can hand
  // its picture straight to the post it opens without a cast.
  image: number;
  avatar: number;
  /** Already formatted — there is no number behind it to format yet. */
  views: string;
  height: number;
  /** Who posted it, and what it says — the post behind the tile. */
  handle: string;
  ago: string;
  track: string;
  body: string;
  tags: string[];
};

/** The left column, top to bottom. */
export const DISCOVER_LEFT: Discovery[] = [
  {
    id: 'sunset-shore',
    image: require('../../assets/search/cards/sunset-shore.png'),
    avatar: require('../../assets/search/avatars/a1.png'),
    handle: '@lanetide',
    ago: '2hrs ago',
    track: 'Sunrise – Norah Jones',
    body: "Stayed out until the water went gold. Worth every cold minute.",
    tags: ['#goldenhour', '#shoreline'],
    views: '11.8k',
    height: 169,
  },
  {
    id: 'coffee-cake',
    image: require('../../assets/search/cards/coffee-cake.png'),
    avatar: require('../../assets/search/avatars/a2.png'),
    handle: '@brewandbutter',
    ago: '40mins ago',
    track: 'Espresso – Kali Uchis',
    body: "Coffee, cake, and nowhere else to be for an hour.",
    tags: ['#slowmornings', '#coffee'],
    views: '8.7k',
    height: 157,
  },
  {
    id: 'salad-bowl',
    image: require('../../assets/search/cards/salad-bowl.png'),
    avatar: require('../../assets/search/avatars/a3.png'),
    handle: '@greenhousekit',
    ago: '1hr ago',
    track: 'Feels Like Summer – Childish Gambino',
    body: "Everything in this came off the balcony except the feta.",
    tags: ['#homegrown', '#lunch'],
    views: '22.1k',
    height: 174,
  },
  {
    id: 'silk-flower',
    image: require('../../assets/search/cards/silk-flower.png'),
    avatar: require('../../assets/search/avatars/a4.png'),
    handle: '@petal.study',
    ago: '3hrs ago',
    track: 'Flowers – Miley Cyrus',
    body: "Bought one stem to draw and ended up with the whole bunch.",
    tags: ['#stilllife', '#flowers'],
    views: '5.3k',
    height: 192,
  },
  {
    id: 'croissant',
    image: require('../../assets/search/cards/croissant.png'),
    avatar: require('../../assets/search/avatars/a5.png'),
    handle: '@bakedbymo',
    ago: '25mins ago',
    track: 'Butter – BTS',
    body: "Third attempt at laminating and the layers finally showed up.",
    tags: ['#bakingday', '#croissant'],
    views: '19.8k',
    height: 167,
  },
  {
    id: 'knit-blanket',
    image: require('../../assets/search/cards/knit-blanket.png'),
    avatar: require('../../assets/search/avatars/a6.png'),
    handle: '@woolandquiet',
    ago: '5hrs ago',
    track: 'Cardigan – Taylor Swift',
    body: "Six weeks of evenings, one blanket. Not moving for the rest of winter.",
    tags: ['#knitting', '#slowmade'],
    views: '11.8k',
    height: 224,
  },
];

/** The right column, top to bottom. */
export const DISCOVER_RIGHT: Discovery[] = [
  {
    id: 'friends-grass',
    image: require('../../assets/search/cards/friends-grass.png'),
    avatar: require('../../assets/search/avatars/a7.png'),
    handle: '@sundaycrew',
    ago: '1hr ago',
    track: 'Good Days – SZA',
    body: "No plans, one blanket, everybody horizontal by two o'clock.",
    tags: ['#sundays', '#nothingday'],
    views: '15.4k',
    height: 193,
  },
  {
    id: 'wall-light',
    image: require('../../assets/search/cards/wall-light.png'),
    avatar: require('../../assets/search/avatars/a8.png'),
    handle: '@roomsafterdark',
    ago: '4hrs ago',
    track: 'Nightcall – Kavinsky',
    body: "Moved one lamp and the whole room changed its mind.",
    tags: ['#interiors', '#warmlight'],
    views: '14.8k',
    height: 157,
  },
  {
    id: 'ceramics',
    image: require('../../assets/search/cards/ceramics.png'),
    avatar: require('../../assets/search/avatars/a9.png'),
    handle: '@claylanestudio',
    ago: '2hrs ago',
    track: 'Glaze – Ryuichi Sakamoto',
    body: "Out of the kiln this morning. The glaze pooled exactly where I hoped it would.",
    tags: ['#ceramics', '#handmade'],
    views: '11.5k',
    height: 144,
  },
  {
    id: 'picnic-nap',
    image: require('../../assets/search/cards/picnic-nap.png'),
    avatar: require('../../assets/search/avatars/a10.png'),
    handle: '@parkhoursclub',
    ago: '50mins ago',
    track: 'Daydreaming – Radiohead',
    body: "Came for the picnic, stayed for the nap under the tree.",
    tags: ['#picnic', '#parkday'],
    views: '9.2k',
    height: 223,
  },
  {
    id: 'record-shop',
    image: require('../../assets/search/cards/record-shop.png'),
    avatar: require('../../assets/search/avatars/a11.png'),
    handle: '@bsidebasement',
    ago: '6hrs ago',
    track: 'Vinyl – Paolo Nutini',
    body: "Went in for one record, left with four and no lunch money.",
    tags: ['#crateDigging', '#vinyl'],
    views: '13.6k',
    height: 153,
  },
  {
    id: 'gallery-wall',
    image: require('../../assets/search/cards/gallery-wall.png'),
    avatar: require('../../assets/search/avatars/a12.png'),
    handle: '@frameitfriday',
    ago: '3hrs ago',
    track: 'Paintings – Yot Club',
    body: "Took all weekend to hang and I still moved three of them this morning.",
    tags: ['#galleryWall', '#homeproject'],
    views: '17.4k',
    height: 174,
  },
];

/**
 * The post behind a tile.
 *
 * The grid is a wall of photographs with no captions, and tapping one has to
 * land on a whole post — so each tile carries the words that go with its
 * picture, and this assembles them into the same `Post` the feed hands to the
 * detail screen. One picture, because that is what was tapped: a tile that
 * opened onto a second, unseen photograph would read as the wrong post.
 *
 * The counts are derived from the view count rather than written down twice:
 * they are a plausible fraction of it, they cannot drift from the number on the
 * tile, and they are the same on every visit because nothing here is random.
 */
export function postFor(item: Discovery): Post {
  const views = seen(item.views);

  return {
    id: `search-${item.id}`,
    handle: item.handle,
    avatar: item.avatar,
    ago: item.ago,
    track: item.track,
    // No category: these are not in the feed, so no filter chip can claim them.
    categories: [],
    body: item.body,
    tags: item.tags,
    images: [item.image],
    comments: Math.round(views * 0.012),
    likes: Math.round(views * 0.09),
    reposts: Math.round(views * 0.004),
    saves: Math.round(views * 0.018),
  };
}

/** "11.8k" back into 11800. */
function seen(views: string): number {
  const n = parseFloat(views);
  return views.trim().toLowerCase().endsWith('k') ? n * 1000 : n;
}
