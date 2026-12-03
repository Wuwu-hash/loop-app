import { useCallback, useEffect, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedKeyboard, useAnimatedStyle } from 'react-native-reanimated';

import {
  ONBOARDING_TIMING,
  TIMING_RANGES,
  type OnboardingTiming,
} from '../constants/onboardingTiming';

type Props = {
  timing: OnboardingTiming;
  onChange: (next: OnboardingTiming) => void;
  /** Runs the whole entrance again so a change can actually be watched. */
  onReplay: () => void;
};

const KEYS = Object.keys(TIMING_RANGES) as (keyof OnboardingTiming)[];

/**
 * A dev-only panel for the onboarding entrance: type a number for each beat, or
 * step it with the arrows, then REPLAY to watch it and LOG to print it back out.
 *
 * These were sliders first. Dragging one is fiddly for a value you already know,
 * and a slider cannot be parked on a round number, so they are typed instead —
 * the arrows cover nudging, which is the only thing dragging was better at.
 */
export function TimingPanel({ timing, onChange, onReplay }: Props) {
  const insets = useSafeAreaInsets();
  const keyboard = useAnimatedKeyboard();
  const [open, setOpen] = useState(true);

  // The panel is docked to the bottom, which is exactly where the number pad
  // comes up, so it rides above it.
  const lift = useAnimatedStyle(() => ({ transform: [{ translateY: -keyboard.height.get() }] }));

  const set = useCallback(
    (key: keyof OnboardingTiming, value: number) => onChange({ ...timing, [key]: value }),
    [onChange, timing],
  );

  const replay = useCallback(() => {
    Keyboard.dismiss();
    onReplay();
  }, [onReplay]);

  const log = useCallback(() => {
    Keyboard.dismiss();
    const body = KEYS.map((k) => `  ${k}: ${Number(timing[k].toFixed(2))},`).join('\n');
    console.log(
      `\n[timing] paste over ONBOARDING_TIMING in src/constants/onboardingTiming.ts:\n\nexport const ONBOARDING_TIMING: OnboardingTiming = {\n${body}\n};\n`,
    );
  }, [timing]);

  const reset = useCallback(() => {
    Keyboard.dismiss();
    onChange({ ...ONBOARDING_TIMING });
  }, [onChange]);

  if (!open) {
    return (
      <View style={[styles.dock, { paddingBottom: insets.bottom + 8 }]} pointerEvents="box-none">
        <Pressable onPress={() => setOpen(true)} style={styles.tab}>
          <Text style={styles.tabLabel}>timing</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <Animated.View
      style={[styles.dock, { paddingBottom: insets.bottom + 8 }, lift]}
      pointerEvents="box-none"
    >
      <View style={styles.panel}>
        {KEYS.map((key) => (
          <Row key={key} name={key} value={timing[key]} onCommit={(v) => set(key, v)} />
        ))}

        <View style={styles.row}>
          <Key label="REPLAY" onPress={replay} />
          <Key label="LOG" onPress={log} />
          <Key label="RESET" onPress={reset} />
          <Key
            label="HIDE"
            onPress={() => {
              Keyboard.dismiss();
              setOpen(false);
            }}
          />
        </View>
      </View>
    </Animated.View>
  );
}

/**
 * One typed value. The field keeps its own text while it is being edited — the
 * committed number cannot round-trip through the input, or a half-typed "12"
 * on the way to "120" would be clamped up to the minimum under the cursor.
 */
function Row({
  name,
  value,
  onCommit,
}: {
  name: keyof OnboardingTiming;
  value: number;
  onCommit: (v: number) => void;
}) {
  const { label, min, max, step } = TIMING_RANGES[name];
  const decimals = step < 1 ? 2 : 0;
  const show = useCallback((v: number) => String(Number(v.toFixed(decimals))), [decimals]);

  const [text, setText] = useState(() => show(value));
  const [editing, setEditing] = useState(false);

  // Follow the value while it is being changed from elsewhere — RESET, or the
  // step arrows — but never while a cursor is in the field.
  useEffect(() => {
    if (!editing) setText(show(value));
  }, [value, editing, show]);

  const clamp = (v: number) => Math.min(max, Math.max(min, v));

  const commit = (raw: string) => {
    const n = Number(raw);
    if (raw.trim() === '' || Number.isNaN(n)) {
      setText(show(value));
      return;
    }
    const next = clamp(n);
    onCommit(next);
    setText(show(next));
  };

  const nudge = (dir: 1 | -1) => {
    Keyboard.dismiss();
    onCommit(clamp(Number((value + dir * step).toFixed(2))));
  };

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Pressable onPress={() => nudge(-1)} style={styles.step} hitSlop={6}>
        <Text style={styles.stepLabel}>−</Text>
      </Pressable>
      <TextInput
        value={text}
        onChangeText={setText}
        onFocus={() => setEditing(true)}
        onBlur={() => {
          setEditing(false);
          commit(text);
        }}
        onSubmitEditing={() => commit(text)}
        keyboardType="decimal-pad"
        selectTextOnFocus
        style={styles.input}
      />
      <Pressable onPress={() => nudge(1)} style={styles.step} hitSlop={6}>
        <Text style={styles.stepLabel}>+</Text>
      </Pressable>
      <Text style={styles.range}>{`${min}–${max}`}</Text>
    </View>
  );
}

function Key({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.key}>
      <Text style={styles.keyLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
  panel: {
    margin: 10,
    padding: 12,
    borderRadius: 14,
    gap: 6,
    backgroundColor: 'rgba(18,18,18,0.94)',
  },
  tab: {
    margin: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(18,18,18,0.94)',
  },
  tabLabel: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },

  field: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { color: '#FFFFFF', fontSize: 12, width: 84 },
  step: {
    width: 30,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  stepLabel: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  input: {
    width: 66,
    height: 32,
    borderRadius: 8,
    paddingHorizontal: 8,
    textAlign: 'center',
    color: '#FFFFFF',
    fontSize: 13,
    fontVariant: ['tabular-nums'],
    backgroundColor: 'rgba(255,255,255,0.10)',
  },
  range: { color: 'rgba(255,255,255,0.4)', fontSize: 10, width: 52 },

  row: { flexDirection: 'row', gap: 6, marginTop: 4 },
  key: {
    flex: 1,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  keyLabel: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
});
