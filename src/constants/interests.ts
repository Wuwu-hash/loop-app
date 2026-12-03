import type { ComponentType } from 'react';

import { ForkKnifeIcon } from '../components/icons/ForkKnifeIcon';
import { MovieIcon } from '../components/icons/MovieIcon';
import { MusicIcon } from '../components/icons/MusicIcon';
import { SofaIcon } from '../components/icons/SofaIcon';

export type InterestCategory = {
  name: string;
  Icon: ComponentType<{ size?: number; color?: string }>;
  tags: string[];
};

/**
 * The interest taxonomy, straight from the Preferences frame. Tags are listed in
 * the order the design lays them out; the chips wrap on their own, so the rows
 * Figma draws are not encoded here — they fall out of whatever width the device
 * has, which is what keeps the layout right on a narrow phone.
 */
export const INTEREST_CATEGORIES: InterestCategory[] = [
  {
    name: 'Food',
    Icon: ForkKnifeIcon,
    tags: ['Vegan', 'Street food', 'Coffee culture', 'Baking', 'Fine dining', 'Comfort food'],
  },
  {
    name: 'Lifestyle',
    Icon: SofaIcon,
    tags: [
      'Minimalism',
      'Self-care',
      'Home decor',
      'Productivity',
      'Slow living',
      'Sustainability',
    ],
  },
  {
    name: 'Film & TV',
    Icon: MovieIcon,
    tags: ['Anime', 'Horror', 'K-dramas', 'Documentaries', 'Sci-fi', 'Sitcoms'],
  },
  {
    name: 'Music',
    Icon: MusicIcon,
    tags: ['Afrobeats', 'Hip-hop', 'Lo-fi', 'Live music', 'Vinyl collecting', 'Indie'],
  },
];

/** How many interests the Finish button counts up to, per the design's (0/7). */
export const INTEREST_TARGET = 7;
