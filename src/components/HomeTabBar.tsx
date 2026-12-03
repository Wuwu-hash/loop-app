import { Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { AddRegularIcon } from './icons/AddRegularIcon';
import { CommentFilledIcon } from './icons/CommentFilledIcon';
import { PentagonIcon } from './icons/PentagonIcon';
import { SearchIcon } from './icons/SearchIcon';
import { UserIcon } from './icons/UserIcon';
import { PRESS_FILL, usePressFeedback } from '../theme/press';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** The resting colour of an unselected tab. */
const IDLE = '#B0B0B0';
/**
 * The selected tab. It is the only one sitting on a filled green square, so it
 * inverts — white on the fill, for whichever tab is selected rather than only
 * for the one that happened to be selected when this was written.
 */
const ACTIVE = '#FFFFFF';

/** The pill's own height: a 32pt icon with 12pt of padding either side. */
const PILL_H = 56;
/** `styles.dock`'s own padding above and below the row. */
const DOCK_PAD_Y = 20;
/**
 * A little further than the dock is tall. The pills cast a wide soft shadow
 * that outlives their box, so travelling exactly the height leaves a grey
 * smudge along the bottom edge.
 */
const SHADOW_CLEAR = 18;

/**
 * How far down the dock has to travel to be off the screen entirely.
 *
 * Exported as a function of the inset rather than a constant, because the
 * bottom inset is only known inside a component — and `HomeScreen` needs the
 * same number to drive the hiding, so it has to come from here or the two
 * would drift.
 */
export const dockTravel = (bottomInset: number) =>
  PILL_H + DOCK_PAD_Y + bottomInset + SHADOW_CLEAR;

export type HomeTab = 'home' | 'search' | 'messages' | 'profile';

type Props = {
  tab: HomeTab;
  onSelect: (tab: HomeTab) => void;
  onCompose?: () => void;
  /**
   * How far down the dock is currently pushed, in pt — 0 fully out,
   * `dockTravel(inset)` fully away. Owned by the screen that reads the scroll,
   * so the dock does not need to know anything about the feed.
   */
  hideY?: SharedValue<number>;
};

/**
 * The floating navigation: four tabs in one pill and the composer in its own,
 * over a gradient that fades the feed out rather than cutting it off.
 *
 * It answers to the scroll gesture and to nothing else on the screen — not to
 * the header, not to the stories. Going down pushes it away, coming up brings
 * it back, and it is always out at the top of the feed.
 */
export function HomeTabBar({ tab, onSelect, onCompose, hideY }: Props) {
  const insets = useSafeAreaInsets();
  const compose = usePressFeedback(PRESS_FILL.white);

  const slide = useAnimatedStyle(() => ({
    transform: [{ translateY: hideY ? hideY.get() : 0 }],
  }));

  return (
    <Animated.View
      style={[styles.dock, { paddingBottom: insets.bottom + 10 }, slide]}
      pointerEvents="box-none"
    >
      <LinearGradient
        colors={['rgba(244,244,244,0)', 'rgba(244,244,244,0.9)']}
        locations={[0, 0.55943]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      <View style={styles.row}>
        <View style={styles.pill}>
          <Tab
            label="Home"
            active={tab === 'home'}
            onPress={() => onSelect('home')}
            icon={(c) => <PentagonIcon size={20} color={c} />}
          />
          <Tab
            label="Search"
            active={tab === 'search'}
            onPress={() => onSelect('search')}
            icon={(c) => <SearchIcon size={22} color={c} />}
          />
          <Tab
            label="Messages"
            active={tab === 'messages'}
            onPress={() => onSelect('messages')}
            icon={(c) => <CommentFilledIcon size={22} color={c} />}
          />
          <Tab
            label="Profile"
            active={tab === 'profile'}
            onPress={() => onSelect('profile')}
            icon={(c) => <UserIcon size={22} color={c} />}
          />
        </View>

        <AnimatedPressable
          accessibilityRole="button"
          accessibilityLabel="New post"
          onPressIn={compose.onPressIn}
          onPressOut={compose.onPressOut}
          onPress={onCompose}
          style={[styles.pill, styles.compose, compose.style]}
        >
          <AddRegularIcon size={24} />
        </AnimatedPressable>
      </View>
    </Animated.View>
  );
}

function Tab({
  label,
  active,
  onPress,
  icon,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  icon: (color: string) => React.ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.tab, active && styles.tabActive]}
    >
      {icon(active ? ACTIVE : IDLE)}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingTop: 10,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 13 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 12,
    borderRadius: 50,
    backgroundColor: '#FFFFFF',
    // The design stacks five shadows to get a soft lift off the feed; one wide,
    // low-opacity shadow reads the same on iOS and costs a great deal less.
    shadowColor: '#ADADAD',
    shadowOpacity: 0.5,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 6,
    elevation: 4,
  },
  compose: { gap: 0 },
  tab: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabActive: { backgroundColor: '#37876C' },
});
