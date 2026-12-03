import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

/**
 * Generated from mail_send_filled.svg — do not hand-edit the path data. The
 * single compound path is split into the envelope and its two speed lines so
 * the lines can be animated on their own.
 */
const ENVELOPE = 'M5.07167 5.73325C4.03325 5.93158 3.08833 6.89633 2.89425 7.95742C2.79792 8.48442 2.81633 10.0073 2.92258 10.3643C3.09117 10.9338 3.66633 11.3333 4.31658 11.3333H4.59L10.2085 16.0154C14.1794 19.3233 15.9205 20.7414 16.1443 20.8462C16.4178 20.9737 16.5368 20.995 17 20.995C17.4633 20.995 17.5823 20.9737 17.8557 20.8462C18.0781 20.7414 19.6506 19.4678 23.1257 16.575C24.8224 15.1656 26.5158 13.7523 28.2058 12.3349L28.3333 12.2202V25.5H17C6.07325 25.5 5.66667 25.4957 5.66667 25.3966C5.66667 25.1515 5.4655 24.7293 5.24308 24.5069C5.11338 24.3752 4.95878 24.2707 4.78829 24.1993C4.61781 24.1279 4.43483 24.0912 4.25 24.0912C4.06518 24.0912 3.8822 24.1279 3.71171 24.1993C3.54122 24.2707 3.38662 24.3752 3.25692 24.5069C3.00192 24.7619 2.83333 25.1572 2.83333 25.5C2.83333 26.8175 3.842 28.0372 5.12408 28.2724C5.59725 28.3588 28.4028 28.3588 28.8759 28.2724C29.9639 28.0727 30.906 27.1306 31.1058 26.0426C31.1908 25.5708 31.1908 8.42917 31.1058 7.95742C30.906 6.86942 29.9639 5.92733 28.8759 5.72758C28.4396 5.64825 5.48958 5.65392 5.07167 5.73325Z';
const LINE_SHORT = 'M2.32758 14.2644C1.82892 14.4401 1.41667 15.0365 1.41667 15.5833C1.41667 16.1443 1.82892 16.728 2.35167 16.9065C2.58258 16.9844 2.88717 17 4.25 17C6.11433 17 6.26308 16.9745 6.65975 16.5764C6.79142 16.4467 6.89598 16.2921 6.96735 16.1216C7.03872 15.9511 7.07548 15.7682 7.07548 15.5833C7.07548 15.3985 7.03872 15.2155 6.96735 15.045C6.89598 14.8745 6.79142 14.72 6.65975 14.5902C6.26025 14.1907 6.11717 14.1667 4.22592 14.1709C2.88717 14.1752 2.53158 14.1922 2.32758 14.2644Z';
const LINE_LONG = 'M0.910917 18.5144C0.41225 18.6901 0 19.2865 0 19.8333C0 20.1762 0.168583 20.5714 0.423583 20.8264C0.8585 21.2627 0.728167 21.25 4.95833 21.25C9.1885 21.25 9.05817 21.2627 9.49308 20.8264C9.62475 20.6967 9.72931 20.5421 9.80068 20.3716C9.87205 20.2011 9.90881 20.0182 9.90881 19.8333C9.90881 19.6485 9.87205 19.4655 9.80068 19.295C9.72931 19.1245 9.62475 18.97 9.49308 18.8402C9.05675 18.4039 9.19133 18.4167 4.93425 18.4209C1.67025 18.4252 1.12767 18.4379 0.910917 18.5144Z';

/** The lines wipe in from the left, the longer one trailing the shorter. */
const LINE_TRAVEL = 6;
const LINE_MS = 260;
const LINE_STAGGER_MS = 60;
const LEAD_IN_MS = 120;
const EASE_OUT = Easing.bezier(0.33, 1, 0.68, 1);

/**
 * The envelope holds still while its speed lines arrive behind it, so the mark
 * reads as a letter about to leave rather than one sitting on a desk.
 */
export function MailSendIcon({ size = 34, color = '#37876C' }: { size?: number; color?: string }) {
  const reduced = useReducedMotion();
  // One value per line: the long one starts a beat later, so it lands later.
  const short = useSharedValue(0);
  const long = useSharedValue(0);

  useEffect(() => {
    const wipe = (delay: number) =>
      withDelay(
        delay,
        withTiming(1, { duration: LINE_MS, easing: EASE_OUT, reduceMotion: ReduceMotion.System }),
      );

    short.set(0);
    long.set(0);
    short.set(wipe(LEAD_IN_MS));
    long.set(wipe(LEAD_IN_MS + LINE_STAGGER_MS));
  }, [short, long]);

  const shortStyle = useAnimatedStyle(() => ({
    opacity: short.get(),
    transform: reduced ? [] : [{ translateX: -LINE_TRAVEL * (1 - short.get()) }],
  }));
  const longStyle = useAnimatedStyle(() => ({
    opacity: long.get(),
    transform: reduced ? [] : [{ translateX: -LINE_TRAVEL * (1 - long.get()) }],
  }));

  const glyph = (d: string) => (
    <Svg width={size} height={size} viewBox="0 0 34 34" fill="none">
      <Path fillRule="evenodd" clipRule="evenodd" d={d} fill={color} />
    </Svg>
  );

  return (
    <View style={{ width: size, height: size }}>
      {glyph(ENVELOPE)}
      <Animated.View style={[StyleSheet.absoluteFill, shortStyle]}>{glyph(LINE_SHORT)}</Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, longStyle]}>{glyph(LINE_LONG)}</Animated.View>
    </View>
  );
}
