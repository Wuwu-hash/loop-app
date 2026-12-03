import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  ReduceMotion,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { CheckCircleIcon } from './icons/CheckCircleIcon';
import { FONTS, NO_TRACKING, type } from '../theme/typography';

/**
 * Roughly how many characters of 14pt Inter Display fit across a toast at its
 * full width. An average advance rather than a measurement — the real widths
 * are the font's business and differ per glyph — which is why the line also
 * carries `numberOfLines`: this decides where the ellipsis goes, and that is
 * the backstop if a line of capitals overruns the estimate anyway.
 */
const ROOM = 20;

/**
 * The message as one string, with the name quoted and shortened to fit.
 *
 * The name is cut here rather than left to the text layer because the closing
 * quote has to survive the cut. Truncating the line would take the quote with
 * it, and shrinking the name in its own view leaves the ellipsis floating a
 * character short of the quote — `Saved to “Weekend inspi… ”`, which reads as a
 * typo rather than as a name that was too long.
 */
function line(message: string, raw: string) {
  const full = raw.trim() || 'Untitled';
  // Everything that is not the name: the message, the space, and both quotes.
  const budget = ROOM - message.length - 3;
  const shown = full.length > budget ? `${full.slice(0, Math.max(4, budget - 1)).trimEnd()}…` : full;
  return `${message} \u201C${shown}\u201D`;
}

/** How long a toast stays once it has arrived. */
const DWELL_MS = 2200;
const IN_MS = 220;
const OUT_MS = 180;
const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);
const EASE_IN = Easing.in(Easing.quad);
/** How far it drops into place. Enough to read as arriving, not as flying. */
const DROP = 10;
/**
 * How far below the status bar it hangs.
 *
 * It comes down from the top rather than up from the foot: the bottom of every
 * screen here is busy — the dock on the feed, the comment bar on a post, the
 * composer over either — and a message that has to dodge all three ends up
 * somewhere different on each. The top is the one place it can always be.
 */
const TOP = 12;

/**
 * How wide a toast carrying a name may get.
 *
 * Names are the reader's own words and some of them are sentences, so a toast
 * quoting one is capped and the name is what gives way. The cap is only for
 * those: a message the app wrote is already as long as it is ever going to be,
 * and holding it to this width would clip copy that was never the problem.
 */
const MAX_W = 200;

type Notify = (message: string, name?: string) => void;

const ToastContext = createContext<Notify>(() => {});

/**
 * Raise a toast: `const toast = useToast(); toast('Reply sent')`.
 *
 * A second argument is quoted and truncated — `toast('Saved to', c.name)` reads
 * `Saved to “Weekend inspi…”` when the name is longer than the toast is wide.
 */
export function useToast() {
  return useContext(ToastContext);
}

/**
 * The toast and the way to raise one — Figma node 1997:23743.
 *
 * It lives at the root rather than on the screen that raises it, because the
 * thing it reports is usually the last act of a screen that is going away: the
 * composer closes as the reply is sent, and a toast mounted inside it would
 * leave with it. Mounted here it outlives whatever asked for it.
 *
 * One at a time. A second message replaces the first and restarts its clock
 * rather than stacking, because two of these on a phone is a pile, not a
 * conversation.
 */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const [message, setMessage] = useState<string | null>(null);
  /** The quoted part, if the message has one. */
  const [named, setNamed] = useState<string | undefined>(undefined);
  const shown = useSharedValue(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clear = useCallback(() => setMessage(null), []);

  const notify = useCallback<Notify>(
    (next, quoted) => {
      setNamed(quoted);
      if (timer.current) clearTimeout(timer.current);
      setMessage(next);
      shown.set(withTiming(1, { duration: IN_MS, easing: EASE_OUT, reduceMotion: ReduceMotion.System }));

      timer.current = setTimeout(() => {
        shown.set(
          withTiming(
            0,
            { duration: OUT_MS, easing: EASE_IN, reduceMotion: ReduceMotion.System },
            // Only a toast that finished leaving is taken out of the tree; one
            // replaced mid-exit belongs to the message that replaced it.
            (finished) => {
              'worklet';
              if (finished) runOnJS(clear)();
            },
          ),
        );
      }, DWELL_MS);
    },
    [clear, shown],
  );

  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const style = useAnimatedStyle(() => {
    const p = shown.get();
    return { opacity: p, transform: [{ translateY: -DROP * (1 - p) }] };
  });

  return (
    <ToastContext.Provider value={notify}>
      <View style={styles.root}>
        {children}

        {message === null ? null : (
          <Animated.View
            style={[styles.dock, { top: insets.top + TOP }, style]}
            pointerEvents="none"
          >
            <View style={[styles.toast, named !== undefined && styles.capped]}>
              <CheckCircleIcon size={16} />
              <Text style={styles.label} numberOfLines={1}>
                {named === undefined ? message : line(message, named)}
              </Text>
            </View>
          </Animated.View>
        )}
      </View>
    </ToastContext.Provider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },

  dock: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E5E5',
    // The design casts two shadows, a tight one and a wide one. iOS takes a
    // single shadow per view, so this is the wider of the two — the one doing
    // the lifting — and the border stands in for the tight one.
    shadowColor: '#121212',
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 12 },
    shadowRadius: 16,
    elevation: 6,
  },
  capped: { maxWidth: MAX_W },
  label: { ...type(14, FONTS.medium), ...NO_TRACKING, color: '#121212', flexShrink: 1 },
});
