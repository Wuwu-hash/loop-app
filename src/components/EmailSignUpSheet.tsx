import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  LinearTransition,
  useReducedMotion,
  ReduceMotion,
  runOnJS,
  useAnimatedKeyboard,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { FormField } from './FormField';
import { MailSendIcon } from './icons/MailSendIcon';
import { MailboxIcon } from './icons/MailboxIcon';
import { SendPlaneIcon } from './icons/SendPlaneIcon';
import { WaveHandIcon } from './icons/WaveHandIcon';
import { PRESS_FILL, usePressFeedback } from '../theme/press';
import { keyboardLift } from '../theme/setup';
import { FONTS, type } from '../theme/typography';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** The design's `Overlay-Action`: an 8pt backdrop blur under a #2F3237 scrim. */
const SCRIM = 'rgba(47,50,55,0.3)';
const BLUR_INTENSITY = 20;

/** The green the sheet's own spinner picks up. */
const BRAND = '#37876C';

/**
 * How long Resend stays inert after it is used. Figma captures the countdown
 * mid-run at (00:23), so the start is inferred rather than specified.
 */
const RESEND_COOLDOWN_S = 30;
/**
 * How long the sheet waits before showing the confirmation. There is no backend
 * yet, so this stands in for the request; replace it with the real call.
 */
const SENDING_MS = 1400;
/** How long the sheet takes to resize between phases. */
const PHASE_MS = 320;
/** The resend line fades in under the button once a link has been sent. */
const RESEND_FADE_MS = 240;

/** The sheet rides in on a decelerating curve; the scrim just fades with it. */
const IN_MS = 420;
const OUT_MS = 260;
const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);
const EASE_IN = Easing.bezier(0.4, 0, 1, 1);

type Mode = 'signup' | 'login';

/**
 * Everything the two tabs swap: the icon, the copy and the action's label. The
 * layout around them is identical in both Figma frames, so only this differs.
 */
const COPY = {
  signup: {
    Icon: MailSendIcon,
    title: 'Create your account',
    subtitle: 'Enter your email address to get started.',
    action: 'Send magic link',
    busyAction: 'Sending magic link',
  },
  login: {
    Icon: WaveHandIcon,
    title: 'Welcome back',
    subtitle: 'Enter your email to continue.',
    action: 'Log in',
    busyAction: 'Logging you in',
  },
} as const;

type Props = {
  visible: boolean;
  onClose: () => void;
  /** Fires with the field's contents and which tab asked for it. */
  onSubmit?: (email: string, mode: Mode) => void;
  /**
   * Fires when they tap through from the confirmation. The magic link is the
   * real route in, but the button stays inside the app rather than handing them
   * off to a mail client they would have to come back from.
   */
  onOpenMail?: () => void;
};

/**
 * The email sign-up sheet: a bottom modal over a blurred, dimmed onboarding
 * screen. It renders inside the screen rather than in a `Modal`, so the blur has
 * the collage to blur — a `Modal` gets its own window and would come up empty.
 */
export function EmailSignUpSheet({ visible, onClose, onSubmit, onOpenMail }: Props) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();

  const [mounted, setMounted] = useState(visible);
  const [mode, setMode] = useState<Mode>('signup');
  const [email, setEmail] = useState('');
  const { Icon, title, subtitle, action, busyAction } = COPY[mode];

  /** The action turns from grey to the brand green once there is an address. */
  const ready = /\S+@\S+\.\S+/.test(email.trim());

  /**
   * `form` is the email field; `sending` is the same form with the resend line
   * under the button while the link goes out; `sent` is the confirmation.
   */
  const [phase, setPhase] = useState<'form' | 'sending' | 'sent'>('form');
  /** Seconds left before Resend can be used again; 0 means it is live. */
  const [cooldown, setCooldown] = useState(0);
  /**
   * What went wrong with the last attempt, or null. Shown under the field and
   * mirrored in the field's own stroke, and cleared the moment they edit.
   */
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setInterval(() => setCooldown((n) => Math.max(0, n - 1)), 1000);
    return () => clearInterval(id);
  }, [cooldown]);

  const send = () => {
    if (phase !== 'form') return;
    // Pressing the inert button is the only way to be told why it is inert.
    if (!ready) {
      setError(
        email.trim() ? 'That does not look like an email address.' : 'Enter your email address.',
      );
      return;
    }
    setError(null);
    onSubmit?.(email, mode);
    setPhase('sending');
  };

  useEffect(() => {
    if (phase !== 'sending') return;
    const id = setTimeout(() => setPhase('sent'), SENDING_MS);
    return () => clearTimeout(id);
  }, [phase]);

  // Closing returns the sheet to the form. The confirmation has no tab bar, so
  // without this a dismissed sheet reopens on it with no way back. The typed
  // address is kept — losing it to a stray tap on the scrim would be worse.
  useEffect(() => {
    if (visible) return;
    setPhase('form');
    setCooldown(0);
    setError(null);
  }, [visible]);

  /** Hand back to the form with a reason. The real send calls this on failure. */
  const fail = (reason: string) => {
    setPhase('form');
    setError(reason);
  };

  const resend = () => {
    if (cooldown > 0) return;
    onSubmit?.(email, mode);
    setCooldown(RESEND_COOLDOWN_S);
  };

  // Switching tabs starts the other flow clean.
  useEffect(() => {
    setPhase('form');
    setCooldown(0);
    setError(null);
  }, [mode]);

  /** 0 = offscreen, 1 = seated. */
  const progress = useSharedValue(0);
  const keyboard = useAnimatedKeyboard();

  useEffect(() => {
    if (visible) {
      setMounted(true);
      progress.set(
        withTiming(1, { duration: IN_MS, easing: EASE_OUT, reduceMotion: ReduceMotion.System }),
      );
      return;
    }
    progress.set(
      withTiming(
        0,
        { duration: OUT_MS, easing: EASE_IN, reduceMotion: ReduceMotion.System },
        (finished) => {
          // Only unmount once it has actually left, or the sheet vanishes mid-slide.
          if (finished) runOnJS(setMounted)(false);
        },
      ),
    );
  }, [visible, progress]);

  const scrimStyle = useAnimatedStyle(() => ({ opacity: progress.get() }));

  /** What the sheet keeps under its action when no keyboard is up. */
  const bottomPad = Math.max(44, insets.bottom + 24);

  const sheetStyle = useAnimatedStyle(() => ({
    // `height` is the travel: far enough that the sheet is fully clear of the
    // screen at rest whatever its own height turns out to be.
    transform: [
      { translateY: height * (1 - progress.get()) - keyboardLift(keyboard.height.get(), bottomPad) },
    ],
  }));

  if (!mounted) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <AnimatedPressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss"
        onPress={onClose}
        style={[StyleSheet.absoluteFill, scrimStyle]}
      >
        {/* Android draws no blur unless a method is named; iOS ignores the prop. */}
        <BlurView
          intensity={BLUR_INTENSITY}
          tint="dark"
          blurMethod="dimezisBlurView"
          style={StyleSheet.absoluteFill}
        />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: SCRIM }]} />
      </AnimatedPressable>

      {/*
        The dock claims any touch that lands on it.

        The scrim behind it is a full-screen `Pressable` that dismisses, and the
        sheet's own content is mostly text and plain views with no responder of
        their own — so a tap on the sheet found nothing to hold it and closed
        the thing the reader was trying to use. This is the barrier: it takes
        the touch and does nothing with it, which is exactly what a surface
        should do. The controls inside still win their own taps, because a
        responder is claimed from the deepest view up.
      */}
      <Animated.View
        style={[styles.dock, sheetStyle]}
        onStartShouldSetResponder={() => true}
      >
        <View style={styles.grabber} />

        {/* The sheet is a different height in each phase; laying the change out
            over time is what stops the confirmation appearing all at once. */}
        <Animated.View
          layout={LinearTransition.duration(PHASE_MS).easing(EASE_OUT.factory?.() ?? undefined)}
          style={[styles.sheet, { paddingBottom: bottomPad }]}
        >
          {phase === 'sent' ? (
            <Confirmation mode={mode} cooldown={cooldown} onResend={resend} onOpenMail={onOpenMail} />
          ) : (
            <>
          <View style={styles.body}>
            <Segmented mode={mode} onChange={setMode} />

            <View style={styles.block}>
              {/* Keyed on the tab so this subtree remounts — that is what
                  replays each icon's own entrance and staggers the copy in. */}
              <View style={styles.intro} key={mode}>
                <SwapIn grow>
                  <Icon size={34} />
                </SwapIn>
                <View style={styles.introText}>
                  <SwapIn delayMs={SWAP_STAGGER_MS}>
                    <Text style={styles.title}>{title}</Text>
                  </SwapIn>
                  <SwapIn delayMs={SWAP_STAGGER_MS * 2}>
                    <Text style={styles.subtitle}>{subtitle}</Text>
                  </SwapIn>
                </View>
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Email address</Text>
                <FormField
                  value={email}
                  invalid={!!error}
                  onChangeText={(next) => {
                    setEmail(next);
                    if (error) setError(null);
                  }}
                  placeholder="name@example.com"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  inputMode="email"
                  returnKeyType="go"
                  onSubmitEditing={send}
                />
                {error ? (
                  <Text style={styles.error} accessibilityLiveRegion="polite">
                    {error}
                  </Text>
                ) : null}
              </View>
            </View>
          </View>

          <View style={styles.actionArea}>
            <SheetButton
              label={phase === 'sending' ? busyAction : action}
              active={ready && phase === 'form'}
              busy={phase === 'sending'}
              onPress={send}
            />
          </View>
            </>
          )}
        </Animated.View>
      </Animated.View>
    </View>
  );
}

/**
 * How long the outgoing content takes to hand over to the incoming. Slow enough
 * that the copy reads as settling rather than snapping into place — at half this
 * the swap registers as a flicker instead of a change.
 */
const SWAP_MS = 380;
const SWAP_STAGGER_MS = 70;
const SWAP_SCALE = 0.94;
/** The text only lifts a few points — enough to register, not to distract. */
const SWAP_RISE = 6;
/** A softer curve than the UI default: this is copy settling, not a control. */
const SWAP_EASE = Easing.bezier(0.25, 0.8, 0.25, 1);

/**
 * Fades content in when the tab changes. The icon grows very slightly; the text
 * only lifts, because type sliding any further than this reads as a screen
 * transition rather than a label changing.
 */
function SwapIn({
  children,
  delayMs = 0,
  grow = false,
  stretch = false,
}: {
  children: React.ReactNode;
  delayMs?: number;
  grow?: boolean;
  /** The wrapper shrinks to its child by default; full-width rows need this. */
  stretch?: boolean;
}) {
  const reduced = useReducedMotion();
  const p = useSharedValue(0);

  useEffect(() => {
    p.set(0);
    p.set(
      withDelay(
        delayMs,
        withTiming(1, {
          duration: SWAP_MS,
          easing: SWAP_EASE,
          reduceMotion: ReduceMotion.System,
        }),
      ),
    );
  }, [p, delayMs]);

  const style = useAnimatedStyle(() => {
    const t = p.get();
    return {
      opacity: t,
      transform: reduced
        ? []
        : grow
          ? [{ scale: SWAP_SCALE + (1 - SWAP_SCALE) * t }]
          : [{ translateY: SWAP_RISE * (1 - t) }],
    };
  });

  return (
    <Animated.View style={[stretch && styles.stretch, style]}>{children}</Animated.View>
  );
}

/** The Sign up / Log in pill at the top of the sheet. */
function Segmented({ mode, onChange }: { mode: Mode; onChange: (m: Mode) => void }) {
  return (
    <View style={styles.segmented}>
      <SegmentedTab label="Sign up" active={mode === 'signup'} onPress={() => onChange('signup')} />
      <SegmentedTab label="Log in" active={mode === 'login'} onPress={() => onChange('login')} />
    </View>
  );
}

function SegmentedTab({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  // The inactive tab has no fill of its own, so it lightens from the sheet's
  // own white rather than from a colour it never shows.
  const press = usePressFeedback(active ? PRESS_FILL.primary : PRESS_FILL.white);

  return (
    <AnimatedPressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={onPress}
      style={[styles.tab, active && styles.tabActive, press.style]}
    >
      <Text style={active ? styles.tabLabelActive : styles.tabLabel}>{label}</Text>
    </AnimatedPressable>
  );
}

/**
 * The sheet once the link is on its way: the paper plane, the reassurance, and
 * a way back out to the mail app. Same 49 gap between block and action as the
 * form it replaces, so the sheet does not appear to re-space itself.
 */
function Confirmation({
  mode,
  cooldown,
  onResend,
  onOpenMail,
}: {
  /** Only sign-up offers a resend; logging in has nothing to send again. */
  mode: Mode;
  cooldown: number;
  onResend: () => void;
  onOpenMail?: () => void;
}) {
  const press = usePressFeedback(PRESS_FILL.white);

  return (
    <View style={styles.confirm}>
      <View style={styles.confirmBlock}>
        {/* The plane runs its own launch, so it needs no fade of its own; the
            copy and the action follow it in on the same stagger as the tabs. */}
        <SendPlaneIcon size={140} />
        <View style={styles.confirmText}>
          <SwapIn delayMs={SWAP_STAGGER_MS * 2}>
            <Text style={styles.confirmTitle}>Check your inbox</Text>
          </SwapIn>
          <SwapIn delayMs={SWAP_STAGGER_MS * 3}>
            <Text style={styles.confirmSubtitle}>
              We sent a magic link to confirm it&rsquo;s you. Tap it and you&rsquo;re in.
            </Text>
          </SwapIn>
        </View>
      </View>

      <SwapIn delayMs={SWAP_STAGGER_MS * 4} stretch>
        <View style={styles.actionArea}>
          <AnimatedPressable
            accessibilityRole="button"
            accessibilityLabel="Open your email"
            onPressIn={press.onPressIn}
            onPressOut={press.onPressOut}
            onPress={onOpenMail}
            pressRetentionOffset={16}
            style={[styles.action, styles.openMail, press.style]}
          >
            <MailboxIcon size={22} />
            <Text style={styles.actionLabel}>Open your email</Text>
          </AnimatedPressable>

          {mode === 'signup' ? (
            <ResendLine accent="confirm" cooldown={cooldown} onResend={onResend} />
          ) : null}
        </View>
      </SwapIn>
    </View>
  );
}

/** mm:ss, the way the design writes the countdown. */
function clock(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * The line under the button once a link has been sent. Resend is live and green
 * at rest; while it is cooling down it greys out and the remaining time takes
 * over the green, so only one thing on the line is ever the accent colour.
 */
function ResendLine({
  accent,
  cooldown,
  onResend,
}: {
  /** The frames use a different green on each screen; the type is the same. */
  accent: 'form' | 'confirm';
  cooldown: number;
  onResend: () => void;
}) {
  const waiting = cooldown > 0;
  const accentStyle = accent === 'form' ? styles.resendAccent : styles.resendAccentConfirm;
  const fade = useSharedValue(0);

  useEffect(() => {
    fade.set(
      withTiming(1, { duration: RESEND_FADE_MS, easing: EASE_OUT, reduceMotion: ReduceMotion.System }),
    );
  }, [fade]);

  const style = useAnimatedStyle(() => ({ opacity: fade.get() }));

  return (
    <Animated.View style={style}>
      <Text style={styles.resend}>
        Didn’t receive a link?{' '}
        {waiting ? (
          <Text>
            Resend{' '}
            <Text style={accentStyle}>({clock(cooldown)})</Text>
          </Text>
        ) : (
          <Text
            accessibilityRole="button"
            accessibilityLabel="Resend link"
            onPress={onResend}
            style={accentStyle}
          >
            Resend
          </Text>
        )}
      </Text>
    </Animated.View>
  );
}

/**
 * The sheet's own wide action button: grey until the field holds an address,
 * green while it can be used, and back to grey with a spinner while the link is
 * on its way — which is the state Figma draws in the two resend frames.
 */
function SheetButton({
  label,
  active,
  busy,
  onPress,
}: {
  label: string;
  active: boolean;
  busy: boolean;
  onPress: () => void;
}) {
  const press = usePressFeedback(active ? PRESS_FILL.primary : PRESS_FILL.disabledLike);

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: busy, busy }}
      disabled={busy}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={onPress}
      pressRetentionOffset={16}
      style={[styles.action, press.style]}
    >
      <Text style={active ? styles.actionLabelActive : styles.actionLabel}>{label}</Text>
      {busy && <ActivityIndicator size="small" color={BRAND} />}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', gap: 8 },
  grabber: { width: 64, height: 6, borderRadius: 12, backgroundColor: '#D9D9D9' },
  sheet: {
    alignSelf: 'stretch',
    backgroundColor: '#F4F4F4',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 22,
    paddingHorizontal: 20,
    gap: 49,
  },
  body: { gap: 20 },
  // The heading block to the field. The same on both tabs, so "Welcome back"
  // and "Create your account" sit the same distance above the input.
  block: { gap: 28 },
  intro: { gap: 12 },
  // The design caps this block at 277, but Inter Display sets wider than the
  // face Figma measured with and that cap wraps the subtitle Figma keeps on one
  // line. The sheet's 350 of content is the real bound.
  introText: { gap: 8 },
  title: { ...type(20, FONTS.semibold), color: '#121212' },
  subtitle: { ...type(16, FONTS.medium), color: '#6F6F6F' },

  field: { gap: 10 },
  label: { ...type(16, FONTS.medium), color: '#6F6F6F' },
  error: { ...type(14, FONTS.medium), color: '#B3261E', paddingHorizontal: 16 },
  segmented: {
    flexDirection: 'row',
    gap: 12,
    padding: 6,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 0.5,
    elevation: 1,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 50,
  },
  tabActive: {
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 0.5,
    elevation: 1,
  },
  // The two tab labels are the one place the file tracks at 0, not -2%.
  tabLabel: { ...type(14, FONTS.medium), letterSpacing: 0, color: '#6F6F6F' },
  tabLabelActive: { ...type(14, FONTS.medium), letterSpacing: 0, color: '#FFFFFF' },

  action: {
    height: 48,
    borderRadius: 50,
    flexDirection: 'row',
    gap: 8,
    // The action area centres its children so the resend line sits mid-sheet;
    // the button itself still has to span the full width.
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 0.5,
    elevation: 1,
  },
  stretch: { alignSelf: 'stretch' },
  actionArea: { gap: 8, alignItems: 'center', alignSelf: 'stretch' },
  confirm: { gap: 49, alignItems: 'center', alignSelf: 'stretch' },
  confirmBlock: { gap: 21, alignItems: 'center', maxWidth: 277 },
  confirmText: { gap: 8, alignItems: 'center' },
  confirmTitle: { ...type(28, FONTS.semibold, 38), color: '#121212', textAlign: 'center' },
  confirmSubtitle: {
    ...type(16, FONTS.medium, 22),
    // The confirmation copy tracks at -0.16, half the file's usual -2%.
    letterSpacing: -0.16,
    maxWidth: 242,
    textAlign: 'center',
    color: '#585858',
  },
  openMail: { backgroundColor: '#FFFFFF' },
  resendAccentConfirm: { color: '#37876C' },
  resend: {
    ...type(14, FONTS.medium, 22),
    // This one line tracks at -0.14 rather than the file's usual -2%.
    letterSpacing: -0.14,
    // Figma's 242 cap was measured without the countdown; keeping it would wrap
    // `Resend (00:23)` onto a second line, so the sheet's own width is the bound.
    textAlign: 'center',
    color: '#585858',
  },
  resendAccent: { color: '#037847' },
  actionLabel: { ...type(16, FONTS.medium), color: '#121212' },
  actionLabelActive: { ...type(16, FONTS.medium), color: '#FFFFFF' },
});
