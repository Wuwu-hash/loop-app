import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated from 'react-native-reanimated';

import { PasterRegularIcon } from './icons/PasterRegularIcon';
import { PhotoAlbumRegularIcon } from './icons/PhotoAlbumRegularIcon';
import { ME_AVATAR } from '../constants/feed';
import { PRESS_FILL, usePressFeedback } from '../theme/press';
import { FONTS, NO_TRACKING, type } from '../theme/typography';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** The page's inset, matched to the screens the bar docks on. */
const PAD = 20;
/* The composer bar, from Figma node 1832:25989. */
export const BAR_PAD = 10;
/** The row's own height: the field's, which is the taller of the two. */
export const COMPOSER_H = 44;
/**
 * The avatar beside it, a size down. It is the only picture on a bar that is
 * otherwise a prompt, and at the field's full height it was the loudest thing
 * on the page it sits over.
 */
const AVATAR = 36;
/** Where the wash under the bar reaches the page's own colour. */
const BAR_STOP = 0.55943;

/**
 * What the bar covers, so a list behind it can be scrolled clear of the bar
 * rather than ending underneath it.
 */
export function commentBarHeight(bottomInset: number) {
  return BAR_PAD * 2 + COMPOSER_H + bottomInset;
}

/**
 * The docked composer — Figma nodes 1832:25989 and 1987:22724.
 *
 * It is a button, not a field. Tapping it is what raises the real composer
 * (`ReplyOverlay`), which is the only place text is ever typed: keeping one
 * live input in the app means the keyboard has exactly one owner, and a bar
 * that is only ever a button can sit under a scrolling list without fighting it
 * for focus.
 *
 * The post page and the thread page draw the identical bar, so it lives here
 * rather than on either of them.
 */
export function CommentBar({
  placeholder = 'Add a comment',
  onPress,
  bottomInset,
}: {
  placeholder?: string;
  onPress?: () => void;
  bottomInset: number;
}) {
  const press = usePressFeedback(PRESS_FILL.white);

  return (
    <View style={[styles.bar, { paddingBottom: BAR_PAD + bottomInset }]} pointerEvents="box-none">
      {/*
        The same wash the story viewer's reply bar wears: it reaches the page's
        colour just over halfway up, so a comment scrolling underneath dissolves
        into the bar rather than sliding behind a hard edge.
      */}
      <LinearGradient
        colors={['rgba(244,244,244,0)', 'rgba(244,244,244,0.9)']}
        locations={[0, BAR_STOP]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      <View style={composer.row}>
        <Image source={ME_AVATAR} style={composer.me} />
        <AnimatedPressable
          accessibilityRole="button"
          accessibilityLabel={placeholder}
          onPressIn={press.onPressIn}
          onPressOut={press.onPressOut}
          onPress={onPress}
          style={[composer.pill, press.style]}
        >
          <Text style={composer.placeholder}>{placeholder}</Text>
          <View style={composer.icons}>
            <PhotoAlbumRegularIcon size={20} />
            <PasterRegularIcon size={20} />
          </View>
        </AnimatedPressable>
      </View>
    </View>
  );
}

/**
 * The composer's own parts, shared with the reply overlay — which draws the
 * same row with a live `TextInput` in place of the placeholder, and so has to
 * match this to the point.
 */
export const composer = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: PAD,
  },
  me: { width: AVATAR, height: AVATAR, borderRadius: AVATAR / 2 },
  pill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 50,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 0.5,
    elevation: 1,
  },
  placeholder: { ...type(14, FONTS.medium), ...NO_TRACKING, color: '#6F6F6F' },
  icons: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: BAR_PAD,
  },
});
