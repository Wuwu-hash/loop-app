import { useCallback, useMemo, useRef, useState } from 'react';
import { Image, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CARD_SOURCE_NAMES } from './flags';
import {
  CARD_BORDER,
  CARD_BORDER_COLOR,
  CARD_RADIUS,
  ONBOARDING_CARDS,
  type OnboardingCard,
} from '../constants/onboardingImages';

/** How far a nudge moves a card, in design units. */
const NUDGE = 1;
/** How much one tilt step turns a card, in degrees. */
const TILT = 0.5;
/** How much one size step grows or shrinks a card. */
const SIZE_STEP = 0.02;

type Props = {
  /** Design-space units per point, the same scale the collage is drawn at. */
  scale: number;
};

/**
 * A dev-only editor for the onboarding collage.
 *
 * It replaces the popping cards with static, draggable ones so the layout holds
 * still while it is being worked on. Drag to move; the toolbar tilts, resizes
 * and nudges whichever card was last touched; LOG prints the whole array back
 * out in the shape the constants file wants.
 *
 * Everything is kept in design units — the drag divides by `scale` on the way
 * in — so the numbers that come out are the ones that go into the file, whatever
 * device this was tuned on.
 */
export function CollageEditor({ scale: s }: Props) {
  const insets = useSafeAreaInsets();
  const [cards, setCards] = useState<OnboardingCard[]>(() =>
    ONBOARDING_CARDS.map((c) => ({ ...c })),
  );
  const [selected, setSelected] = useState(0);

  const move = useCallback((i: number, cx: number, cy: number) => {
    setCards((list) => list.map((c, j) => (j === i ? { ...c, cx, cy } : c)));
  }, []);

  const edit = useCallback(
    (patch: (c: OnboardingCard) => Partial<OnboardingCard>) => {
      setCards((list) => list.map((c, j) => (j === selected ? { ...c, ...patch(c) } : c)));
    },
    [selected],
  );

  const log = useCallback(() => {
    if (CARD_SOURCE_NAMES.length !== cards.length) {
      console.warn(
        `[collage] CARD_SOURCE_NAMES has ${CARD_SOURCE_NAMES.length} entries but there are ${cards.length} cards — fix src/dev/collageFlags.ts before trusting this output.`,
      );
    }
    const n = (v: number) => Number(v.toFixed(3));
    const lines = cards.map((c, i) => {
      const name = CARD_SOURCE_NAMES[i] ?? `UNKNOWN-${i}`;
      return `  { source: require('../../assets/figma-exports/Onboarding cards/${name}'), cx: ${n(c.cx)}, cy: ${n(c.cy)}, width: ${n(c.width)}, height: ${n(c.height)}, rotate: ${n(c.rotate)} },`;
    });
    console.log(
      `\n[collage] paste over ONBOARDING_CARDS in src/constants/onboardingImages.ts:\n\nexport const ONBOARDING_CARDS: OnboardingCard[] = [\n${lines.join('\n')}\n];\n`,
    );
  }, [cards]);

  const reset = useCallback(() => {
    setCards(ONBOARDING_CARDS.map((c) => ({ ...c })));
  }, []);

  const current = cards[selected];

  return (
    <View style={styles.layer} pointerEvents="box-none">
      {cards.map((card, i) => (
        <DraggableCard
          key={i}
          card={card}
          index={i}
          scale={s}
          selected={i === selected}
          onSelect={setSelected}
          onMove={move}
        />
      ))}

      <View style={[styles.bar, { paddingBottom: insets.bottom + 8 }]} pointerEvents="box-none">
        <View style={styles.panel}>
          <Text style={styles.title}>
            {`card ${selected + 1}/${cards.length} · ${CARD_SOURCE_NAMES[selected] ?? '?'}`}
          </Text>
          <Text style={styles.readout}>
            {`x ${current.cx.toFixed(1)}  y ${current.cy.toFixed(1)}  w ${current.width.toFixed(1)}  h ${current.height.toFixed(1)}  ${current.rotate.toFixed(2)}°`}
          </Text>

          <View style={styles.row}>
            <Key label="←" onPress={() => edit((c) => ({ cx: c.cx - NUDGE }))} />
            <Key label="→" onPress={() => edit((c) => ({ cx: c.cx + NUDGE }))} />
            <Key label="↑" onPress={() => edit((c) => ({ cy: c.cy - NUDGE }))} />
            <Key label="↓" onPress={() => edit((c) => ({ cy: c.cy + NUDGE }))} />
            <Key label="⟲" onPress={() => edit((c) => ({ rotate: c.rotate - TILT }))} />
            <Key label="⟳" onPress={() => edit((c) => ({ rotate: c.rotate + TILT }))} />
            <Key
              label="−"
              onPress={() =>
                edit((c) => ({
                  width: c.width * (1 - SIZE_STEP),
                  height: c.height * (1 - SIZE_STEP),
                }))
              }
            />
            <Key
              label="+"
              onPress={() =>
                edit((c) => ({
                  width: c.width * (1 + SIZE_STEP),
                  height: c.height * (1 + SIZE_STEP),
                }))
              }
            />
          </View>

          <View style={styles.row}>
            <Key label="LOG" wide onPress={log} />
            <Key label="RESET" wide onPress={reset} />
          </View>
        </View>
      </View>
    </View>
  );
}

/**
 * One card under a finger. The pan reads from a ref rather than from props, so
 * rebuilding the responder mid-drag cannot lose the point the drag started from.
 */
function DraggableCard({
  card,
  index,
  scale: s,
  selected,
  onSelect,
  onMove,
}: {
  card: OnboardingCard;
  index: number;
  scale: number;
  selected: boolean;
  onSelect: (i: number) => void;
  onMove: (i: number, cx: number, cy: number) => void;
}) {
  const latest = useRef(card);
  latest.current = card;
  const start = useRef({ cx: 0, cy: 0 });

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          start.current = { cx: latest.current.cx, cy: latest.current.cy };
          onSelect(index);
        },
        onPanResponderMove: (_e, g) => {
          onMove(index, start.current.cx + g.dx / s, start.current.cy + g.dy / s);
        },
      }),
    [index, s, onMove, onSelect],
  );

  const width = card.width * s;
  const height = card.height * s;
  const border = CARD_BORDER * s;
  const radius = CARD_RADIUS * s;

  return (
    <View
      {...pan.panHandlers}
      style={[
        styles.card,
        {
          width,
          height,
          left: card.cx * s - width / 2,
          top: card.cy * s - height / 2,
          borderRadius: radius,
          padding: border,
          transform: [{ rotate: `${card.rotate}deg` }],
        },
      ]}
    >
      <Image
        source={card.source}
        style={{
          width: width - border * 2,
          height: height - border * 2,
          borderRadius: radius - border,
        }}
        resizeMode="cover"
      />
      {selected ? <View style={[styles.marker, { borderRadius: radius }]} pointerEvents="none" /> : null}
    </View>
  );
}

function Key({ label, wide, onPress }: { label: string; wide?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.key, wide && styles.keyWide]}>
      <Text style={styles.keyLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // The collage's own origin: the cards are placed from the top-left of the
  // screen, exactly as the real collage container is.
  layer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  card: {
    position: 'absolute',
    backgroundColor: CARD_BORDER_COLOR,
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 1,
    elevation: 2,
  },
  marker: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderWidth: 2,
    borderColor: '#FF2D55',
  },

  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
  panel: {
    margin: 12,
    padding: 10,
    borderRadius: 14,
    gap: 8,
    alignItems: 'center',
    backgroundColor: 'rgba(18,18,18,0.92)',
  },
  title: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  readout: { color: '#9BC3B5', fontSize: 12, fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', gap: 6 },
  key: {
    minWidth: 36,
    height: 36,
    paddingHorizontal: 8,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  keyWide: { minWidth: 96 },
  keyLabel: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
});
