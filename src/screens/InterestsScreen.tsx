import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated from 'react-native-reanimated';

import { Reveal, REVEAL_STAGGER_MS } from '../components/Reveal';
import { SetupButton } from '../components/SetupButton';
import { SetupNav } from '../components/SetupNav';
import { AddIcon } from '../components/icons/AddIcon';
import { CheckIcon } from '../components/icons/CheckIcon';
import { INTEREST_CATEGORIES, INTEREST_TARGET } from '../constants/interests';
import { PRESS_FILL, usePressFeedback } from '../theme/press';
import { setup } from '../theme/setup';
import { FONTS, type } from '../theme/typography';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** The list starts after the heading pair has arrived. */
const LIST_LEAD_IN_MS = REVEAL_STAGGER_MS * 2;
/** Gap between each category heading. */
const CATEGORY_STAGGER_MS = 90;
/**
 * Gap between chips within a category. Much tighter than the category gap, so
 * each group reads as one thing filling in rather than a queue of separate
 * pills — at the category's own spacing the last row would still be arriving
 * long after the first.
 */
const CHIP_STAGGER_MS = 22;

type Props = {
  picked: string[];
  onToggle: (tag: string) => void;
  onBack: () => void;
  onFinish: () => void;
  onSkip: () => void;
};

/** Step three: what they are into, which is what the feed is built from. */
export function InterestsScreen({ picked, onToggle, onBack, onFinish, onSkip }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <View style={setup.screen}>
      <StatusBar style="dark" />
      <Reveal>
        <SetupNav step={3} onBack={onBack} />
      </Reveal>

      <Reveal delayMs={REVEAL_STAGGER_MS} style={setup.header}>
        <Text style={setup.title}>What are you into?</Text>
        <Text style={setup.subtitle}>Pick as many as you like across any category.</Text>
      </Reveal>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollBody, { paddingBottom: insets.bottom + 120 }]}
        showsVerticalScrollIndicator={false}
      >
        {INTEREST_CATEGORIES.map(({ name, Icon, tags }, c) => (
          <View key={name} style={styles.category}>
            <Reveal delayMs={LIST_LEAD_IN_MS + c * CATEGORY_STAGGER_MS} style={styles.categoryHead}>
              <Icon size={16} />
              <Text style={styles.categoryName}>{name}</Text>
            </Reveal>
            <View style={styles.chips}>
              {tags.map((tag, t) => (
                <Reveal
                  key={tag}
                  delayMs={
                    LIST_LEAD_IN_MS + c * CATEGORY_STAGGER_MS + (t + 1) * CHIP_STAGGER_MS
                  }
                >
                  <Chip
                    label={tag}
                    on={picked.includes(tag)}
                    onPress={() => onToggle(tag)}
                  />
                </Reveal>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={styles.bar} pointerEvents="box-none">
        <LinearGradient
          colors={['rgba(244,244,244,0)', '#F4F4F4']}
          locations={[0, 0.45]}
          style={StyleSheet.absoluteFill}
        />
        <Reveal delayMs={REVEAL_STAGGER_MS * 3} stretch>
        <View style={[styles.barInner, { paddingBottom: insets.bottom + 10 }]}>
          <SetupButton label="Skip" variant="ghost" onPress={onSkip} style={styles.skip} />
          <SetupButton
            label="Finish"
            suffix={`(${picked.length}/${INTEREST_TARGET})`}
            enabled={picked.length > 0}
            onPress={onFinish}
            style={styles.finish}
          />
        </View>
        </Reveal>
      </View>
    </View>
  );
}

/**
 * One interest. Unpicked it is a dashed outline with a plus — an empty slot;
 * picked it fills with green and the plus becomes a tick, so a glance down the
 * list reads as chosen or not without needing to read the labels.
 */
function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const press = usePressFeedback(on ? PRESS_FILL.primary : PRESS_FILL.chip);

  return (
    <AnimatedPressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={onPress}
      hitSlop={4}
      style={[styles.chip, on && styles.chipOn, press.style]}
    >
      <Text style={on ? styles.chipLabelOn : styles.chipLabel}>{label}</Text>
      {on ? <CheckIcon size={14} /> : <AddIcon size={14} color="#6F6F6F" />}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, marginTop: 20 },
  scrollBody: { paddingHorizontal: 20, gap: 28 },

  category: { gap: 12 },
  categoryHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  categoryName: { ...type(15, FONTS.medium), color: '#121212' },

  // The chips wrap for themselves rather than sitting in the design's fixed
  // rows, so a longer label or a narrower phone reflows instead of clipping.
  chips: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 14, columnGap: 12 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 50,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#CFCFCF',
  },
  chipOn: { borderColor: 'transparent', borderStyle: 'solid' },
  chipLabel: { ...type(14, FONTS.medium), color: '#6F6F6F' },
  chipLabelOn: { ...type(14, FONTS.medium), color: '#FFFFFF' },

  bar: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  barInner: { flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingTop: 21 },
  skip: { width: 110 },
  finish: { flex: 1 },
});
