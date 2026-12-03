import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedKeyboard, useAnimatedStyle } from 'react-native-reanimated';

import { FormField } from '../components/FormField';
import { Reveal, REVEAL_STAGGER_MS } from '../components/Reveal';
import { SetupButton } from '../components/SetupButton';
import { SetupNav } from '../components/SetupNav';
import { keyboardLift, setup } from '../theme/setup';

type Props = {
  value: string;
  onChange: (v: string) => void;
  onBack: () => void;
  onContinue: () => void;
};

/** Step one: the name everyone else will find them by. */
export function NicknameScreen({ value, onChange, onBack, onContinue }: Props) {
  const insets = useSafeAreaInsets();
  const keyboard = useAnimatedKeyboard();

  const ready = value.trim().length > 0;

  // The action bar rides the keyboard rather than being covered by it.
  const barStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -keyboardLift(keyboard.height.get(), insets.bottom + 10) }],
  }));

  return (
    <View style={setup.screen}>
      <StatusBar style="dark" />
      <Reveal>
        <SetupNav step={1} onBack={onBack} />
      </Reveal>

      <Reveal delayMs={REVEAL_STAGGER_MS} style={setup.header}>
        <Text style={setup.title}>What should we call you?</Text>
        <Text style={setup.subtitle}>This is how your friends will find you</Text>
      </Reveal>

      <Reveal delayMs={REVEAL_STAGGER_MS * 2} style={styles.field}>
        <FormField
          value={value}
          onChangeText={onChange}
          placeholder="Enter your nickname here"
          autoCapitalize="words"
          autoCorrect={false}
          returnKeyType="done"
          onSubmitEditing={() => ready && onContinue()}
        />
      </Reveal>

      <Animated.View style={[styles.bar, barStyle]} pointerEvents="box-none">
        <LinearGradient
          colors={['rgba(244,244,244,0.32)', '#F4F4F4']}
          locations={[0, 0.55943]}
          style={StyleSheet.absoluteFill}
        />
        <Reveal delayMs={REVEAL_STAGGER_MS * 3} stretch>
          <View style={[styles.barInner, { paddingBottom: insets.bottom + 10 }]}>
            <SetupButton label="Continue" enabled={ready} onPress={onContinue} style={setup.wide} />
          </View>
        </Reveal>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Figma puts the field at y=276, 87 below the heading pair's y=189 bottom.
  field: { marginTop: 87, paddingHorizontal: 20 },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  barInner: { paddingHorizontal: 20, paddingTop: 10 },
});
