import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { AuthButton } from '../components/AuthButton';
import { EmailSignUpSheet } from '../components/EmailSignUpSheet';
import { useAuthLink } from '../lib/authLink';
import { AppleIcon } from '../components/icons/AppleIcon';
import { GoogleIcon } from '../components/icons/GoogleIcon';
import { MailIcon } from '../components/icons/MailIcon';
import { PopCard } from '../components/PopCard';
import { CollageEditor } from '../dev/CollageEditor';
import { EDIT_COLLAGE } from '../dev/flags';
import {
  COLLAGE_HEIGHT,
  DESIGN_WIDTH,
  ONBOARDING_CARDS,
  POP_ORDER,
} from '../constants/onboardingImages';
import { ONBOARDING_TIMING, type OnboardingTiming } from '../constants/onboardingTiming';
import { TimingPanel } from '../dev/TimingPanel';
import { TUNE_TIMING } from '../dev/flags';
import { FONTS, type } from '../theme/typography';

/** How far the headline travels up as it sharpens, in pt. */
const HEADLINE_RISE = 24;
/** How far a button travels up as it fades in, in pt. */
const BUTTON_RISE = 20;

/**
 * A gentle cubic ease-out. The old expo curve dumped nearly all its travel in
 * the first few frames, which reads as a snap; this decelerates over the whole
 * duration so overlapping items feel like one flowing cascade.
 */
const EASE_OUT = Easing.bezier(0.33, 1, 0.68, 1);

/** One button in the cascade: rises and fades in on its own beat. */
function CascadeItem({
  delayMs,
  durationMs,
  runId = 0,
  children,
}: {
  delayMs: number;
  durationMs: number;
  /** Change this to play the entrance again. */
  runId?: number;
  children: React.ReactNode;
}) {
  const p = useSharedValue(0);

  useEffect(() => {
    p.set(0);
    p.set(
      withDelay(delayMs, withTiming(1, { duration: durationMs, easing: EASE_OUT, reduceMotion: ReduceMotion.System })),
    );
  }, [delayMs, durationMs, runId, p]);

  const style = useAnimatedStyle(() => ({
    opacity: p.get(),
    transform: [{ translateY: BUTTON_RISE * (1 - p.get()) }],
  }));

  return <Animated.View style={style}>{children}</Animated.View>;
}

type Props = {
  /**
   * Fires once they are through the email step — either by tapping through the
   * confirmation, or by a magic link arriving from outside the app.
   */
  onVerified: () => void;
};

export function OnboardingScreen({ onVerified }: Props) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  /** Everything from Figma is in a 390pt-wide frame; scale it to this device. */
  const s = width / DESIGN_WIDTH;
  /** Dev only: hands the collage over to the drag editor. See src/dev. */
  const editing = __DEV__ && EDIT_COLLAGE;
  /** Dev only: puts the entrance rhythm on sliders. */
  const tuning = __DEV__ && TUNE_TIMING;

  /**
   * The entrance rhythm. Held in state so the dev panel can move it while the
   * screen is up; `runId` is what makes a change playable — bumping it restarts
   * every animation on the screen at once.
   */
  const [timing, setTiming] = useState<OnboardingTiming>(ONBOARDING_TIMING);
  const [runId, setRunId] = useState(0);
  const replay = useCallback(() => setRunId((n) => n + 1), []);

  /**
   * One sweep down the screen. The collage fills in top-left to bottom-right,
   * and the headline and buttons are simply the next beats of that same rhythm
   * rather than a separate phase — so the cascade never stops, it just runs out
   * of cards and carries on into the type.
   *
   * Each item is still in flight when the next starts, which is what makes it
   * read as one movement instead of a queue.
   */
  const headlineDelay = timing.leadInMs + ONBOARDING_CARDS.length * timing.cardStaggerMs;
  const buttonsDelay = headlineDelay + timing.buttonStaggerMs;

  const [emailOpen, setEmailOpen] = useState(false);
  const openEmail = useCallback(() => setEmailOpen(true), []);
  const closeEmail = useCallback(() => setEmailOpen(false), []);

  /**
   * Both ways into the app land here: tapping through from the confirmation, and
   * the magic link itself arriving from outside. Either way the sheet has done
   * its job, and profile setup is what comes next.
   */
  useAuthLink(onVerified);

  const headline = useSharedValue(0);

  useEffect(() => {
    headline.set(0);
    headline.set(
      withDelay(
        headlineDelay,
        withTiming(1, {
          duration: timing.headlineMs,
          easing: EASE_OUT,
          reduceMotion: ReduceMotion.System,
        }),
      ),
    );
  }, [headline, headlineDelay, timing.headlineMs, runId]);

  const headlineStyle = useAnimatedStyle(() => ({
    opacity: headline.get(),
    transform: reduced ? [] : [{ translateY: HEADLINE_RISE * (1 - headline.get()) }],
  }));

  /**
   * The blur half of the reveal. `BlurView` blurs whatever sits behind it, so a
   * static blur laid over the headline and faded out sharpens the text without
   * ever animating `intensity` — which would re-render the blur every frame.
   */
  const blurStyle = useAnimatedStyle(() => ({ opacity: 1 - headline.get() }));

  return (
    <View style={styles.fill}>
      <StatusBar style="dark" />

      <LinearGradient
        colors={['#37876C', '#E8F6F0', '#FFFFFF']}
        locations={[0.13462, 0.72596, 0.83173]}
        style={StyleSheet.absoluteFill}
      />

      {/* While the collage is being positioned the cards are static and
          draggable instead — a popping card cannot be aimed at. The editor
          draws its own, so this holds nothing then. */}
      <View style={[styles.collage, { height: COLLAGE_HEIGHT * s }]}>
        {editing
          ? null
          : ONBOARDING_CARDS.map((card, i) => (
              <PopCard
                key={i}
                card={card}
                scale={s}
                delayMs={timing.leadInMs + POP_ORDER.indexOf(i) * timing.cardStaggerMs}
                popMs={timing.cardPopMs}
                bounce={timing.cardBounce}
                runId={runId}
              />
            ))}
      </View>

      {/* The design's scrim: light at the very top, fading out over 101pt. */}
      <LinearGradient
        colors={['rgba(244,244,244,0.9)', 'rgba(244,244,244,0)']}
        locations={[0.44057, 1]}
        style={[styles.scrim, { height: 101 * s }]}
      />

      <View style={[styles.content, { paddingBottom: insets.bottom + 14 }]}>
        <View>
          <Animated.Text style={[styles.headline, headlineStyle]}>
            Find your people,{'\n'}one interest at a time
          </Animated.Text>
          {!reduced && (
            <Animated.View style={[styles.blur, blurStyle]}>
              <BlurView intensity={22} tint="light" style={StyleSheet.absoluteFill} />
            </Animated.View>
          )}
        </View>

        <View style={styles.actions}>
          <CascadeItem delayMs={buttonsDelay} durationMs={timing.buttonMs} runId={runId}>
            <AuthButton
              variant="primary"
              label="Sign up with Email"
              icon={<MailIcon size={22} color="#FFFFFF" />}
              onPress={openEmail}
            />
          </CascadeItem>
          <CascadeItem delayMs={buttonsDelay + timing.buttonStaggerMs} durationMs={timing.buttonMs} runId={runId}>
            <AuthButton label="Sign up with Google" icon={<GoogleIcon size={22} />} />
          </CascadeItem>
          <CascadeItem delayMs={buttonsDelay + timing.buttonStaggerMs * 2} durationMs={timing.buttonMs} runId={runId}>
            <AuthButton label="Sign up with Apple" icon={<AppleIcon size={22} color="#121212" />} />
          </CascadeItem>
        </View>

        <CascadeItem delayMs={buttonsDelay + timing.buttonStaggerMs * 3} durationMs={timing.buttonMs} runId={runId}>
          <Text style={styles.legal}>
            By signing up, you agree to our <Text style={styles.link}>Terms of condition</Text> and{' '}
            <Text style={styles.link}>Privacy Policy</Text>
          </Text>
        </CascadeItem>
      </View>

      <EmailSignUpSheet visible={emailOpen} onClose={closeEmail} onOpenMail={onVerified} />

      {editing ? <CollageEditor scale={s} /> : null}
      {tuning ? <TimingPanel timing={timing} onChange={setTiming} onReplay={replay} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#37876C' },
  collage: { position: 'absolute', top: 0, left: 0, right: 0 },
  // `pointerEvents` belongs in the style in RN 0.86; as a prop it is deprecated.
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, pointerEvents: 'none' },
  content: {
    position: 'absolute',
    left: 20,
    right: 20,
    bottom: 0,
    alignItems: 'center',
    gap: 24,
  },
  headline: {
    ...type(30, FONTS.semibold, 38),
    color: '#121212',
    textAlign: 'center',
  },
  // Sits over the headline only, and never eats a touch.
  blur: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, pointerEvents: 'none' },
  actions: { alignSelf: 'stretch', gap: 12 },
  legal: {
    ...type(14, FONTS.medium, 22),
    // Inter Display sets wider than the face Figma measured with, so this is
    // widened past the design's 228 to keep the copy on two lines.
    maxWidth: 256,
    color: '#6F6F6F',
    textAlign: 'center',
    marginTop: -10,
  },
  link: { color: '#0F6E56' },
});
