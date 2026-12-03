import { POSTS } from './feed';
import { DISCOVER_LEFT, DISCOVER_RIGHT } from './search';

/**
 * A bookmark collection: a name, and what has been saved into it.
 *
 * Items are post ids, not pictures. The picker draws each collection from what
 * is actually in it — save something and its preview changes — so a copy of the
 * artwork kept here would be a second truth to keep in step.
 */
export type Collection = {
  id: string;
  name: string;
  /** Post ids, newest first: the picker previews the two most recent. */
  items: string[];
};

/**
 * What the reader has already collected. Three, as the design draws — and each
 * seeded from posts that are actually in the app, so every preview shows real
 * content from the first run rather than a grey square waiting for one.
 */
export const COLLECTIONS: Collection[] = [
  {
    id: 'recipes',
    name: 'Recipes',
    items: ['search-croissant', 'brunch-plate', 'search-salad-bowl', 'search-coffee-cake'],
  },
  {
    id: 'watch',
    name: 'Fun games to play',
    items: ['film-cinematography', 'film-night-in', 'late-night-art'],
  },
  {
    id: 'places',
    name: 'Places to visit',
    items: ['search-sunset-shore', 'trail-walk', 'search-picnic-nap'],
  },
];

/**
 * Every picture the app can show for a post id, in one map.
 *
 * The feed's posts and the search grid's tiles are separate lists that never
 * meet anywhere else, and a collection can hold either — so this is the one
 * place that knows a post id can come from two places, and the only place a
 * third source would have to be added.
 */
const IMAGES: Record<string, number> = {
  ...Object.fromEntries(POSTS.map((post) => [post.id, post.images[0]])),
  ...Object.fromEntries(
    [...DISCOVER_LEFT, ...DISCOVER_RIGHT].map((tile) => [`search-${tile.id}`, tile.image]),
  ),
};

/** The picture for a saved post, or nothing if it has none we can reach. */
export function postImage(id: string): number | undefined {
  return IMAGES[id];
}
