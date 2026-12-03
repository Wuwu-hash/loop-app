import { useCallback, useEffect, useState } from 'react';
import { useFonts } from 'expo-font';
import * as NativeSplash from 'expo-splash-screen';
import { Dimensions, Platform } from 'react-native';
import {
  SafeAreaFrameContext,
  SafeAreaInsetsContext,
  SafeAreaProvider,
} from 'react-native-safe-area-context';

import { BookmarkPickerProvider } from './src/components/BookmarkPicker';
import { BookmarkSheetsProvider } from './src/components/BookmarkSheets';
import { ToastProvider } from './src/components/Toast';
import { START_AT } from './src/dev/flags';
import { RESUMING, useSaveSpot } from './src/dev/resume';
import { CollectionsProvider } from './src/state/collections';
import { ThreadsProvider } from './src/state/threads';
import { MainTabs } from './src/screens/MainTabs';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { ProfileSetupFlow, type Profile } from './src/screens/ProfileSetupFlow';

// Hold the native splash — the app logo on white — until the fonts are ready,
// so it hands straight to onboarding instead of flashing a blank frame.
//
// The written `loop` wordmark that used to play here is archived, not deleted:
// src/screens/SplashScreen.tsx and its LoopHandwriting / SplashBackground parts
// are still in the tree and unreferenced, ready to be wired back in.
NativeSplash.preventAutoHideAsync().catch(() => {
  /* Already hidden — nothing to hold. */
});

/** Where in the sign-up journey they are. */
export type Stage = 'onboarding' | 'setup' | 'home';

export default function App() {
  // Registered under their PostScript names: react-native-svg's <Text
  // fontFamily> and the typography theme both look them up by these keys.
  const [fontsLoaded] = useFonts({
    Pacifico: require('./assets/fonts/Pacifico-Regular.ttf'),
    'InterDisplay-Regular': require('./assets/fonts/InterDisplay-Regular.ttf'),
    'InterDisplay-Medium': require('./assets/fonts/InterDisplay-Medium.ttf'),
    'InterDisplay-SemiBold': require('./assets/fonts/InterDisplay-SemiBold.ttf'),
    'InterDisplay-Bold': require('./assets/fonts/InterDisplay-Bold.ttf'),
  });

  /**
   * Where a fresh launch begins. `START_AT` is a development flag, not a
   * decision about the product: the sign-up journey is whole and reachable —
   * set the flag to 'onboarding' to walk it — but landing in the feed on every
   * reload is what makes the feed workable to build against.
   */
  const [stage, setStage] = useState<Stage>(RESUMING?.stage ?? START_AT);

  // A change of stage starts every screen inside it from the top, so whatever
  // was on record from inside the last stage is cleared along with it.
  useSaveSpot(
    () => ({
      stage,
      step: 0,
      tab: 'home',
      chat: null,
      post: null,
      canvas: null,
      visiting: null,
      settings: false,
      label: stage === 'home' ? 'Home' : stage === 'setup' ? 'Profile setup' : 'Sign up',
    }),
    [stage],
  );

  useEffect(() => {
    if (fontsLoaded) NativeSplash.hideAsync().catch(() => {});
  }, [fontsLoaded]);

  const toSetup = useCallback(() => setStage('setup'), []);
  const toOnboarding = useCallback(() => setStage('onboarding'), []);

  /**
   * Finishing setup lands them in the feed. The profile itself is still dropped
   * on the floor — there is nowhere to persist it yet, and the feed does not
   * read from it, so this is the seam to save from once there is a backend.
   */
  const finishSetup = useCallback((_profile: Profile) => setStage('home'), []);

  if (!fontsLoaded) return null;

  return (
    <SafeArea>
      {/*
        Both of these sit above the whole app on purpose. A thread outlives the
        screen it was read on — a reply sent from the feed lands in a post you
        have not opened yet — and a toast outlives the composer that raised it,
        which closes as the reply goes.
      */}
      <ToastProvider>
        <CollectionsProvider>
          {/* Both raise a toast, and both are drawn over everything that holds
              a bookmark button. The sheets are outside the picker because the
              picker hands off to them — release on "New collection" and the
              gesture ends with a sheet coming up over the panel it left. */}
          <BookmarkSheetsProvider>
            <BookmarkPickerProvider>
              <ThreadsProvider>
                {stage === 'home' ? (
                  <MainTabs />
                ) : stage === 'setup' ? (
                  <ProfileSetupFlow onExit={toOnboarding} onDone={finishSetup} />
                ) : (
                  <OnboardingScreen onVerified={toSetup} />
                )}
              </ThreadsProvider>
            </BookmarkPickerProvider>
          </BookmarkSheetsProvider>
        </CollectionsProvider>
      </ToastProvider>
    </SafeArea>
  );
}

/**
 * The iPhone 17 Pro's insets — the simulator the app is built against.
 *
 * On the web the browser reports no safe area at all, so inside the folio's
 * phone mockup every screen ran up behind the drawn Dynamic Island and down
 * under the home bar. The web build is only ever shown as that phone, so it is
 * handed the phone's insets rather than the browser's.
 */
const WEB_INSETS = { top: 62, bottom: 34, left: 0, right: 0 };

/**
 * Two places the browser parts ways with iOS, put back for the web build.
 *
 * - A focused field gets a blue ring; iOS draws nothing, and the fields already
 *   show focus their own way.
 * - `pointerEvents="none"` on iOS takes the whole subtree out of touch. On the
 *   web react-native-web applies it to the view and its direct children only,
 *   so any button or scroll view further down opts back in. The tabs that
 *   `MainTabs` keeps mounted at zero opacity were therefore catching every tap
 *   and scroll meant for the screen underneath. Its class is found by its rule
 *   rather than hard-coded, since the name is a hash.
 */
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  const noneClasses = new Set(['r-633pao']);
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      for (const rule of Array.from(sheet.cssRules)) {
        const m = /^\.([\w-]+) > \* \{ pointer-events: none; \}$/.exec(rule.cssText);
        if (m) noneClasses.add(m[1]);
      }
    } catch {}
  }
  const style = document.createElement('style');
  style.textContent = [
    'input, textarea { outline: none !important; }',
    ...Array.from(noneClasses, (c) => `.${c} * { pointer-events: none !important; }`),
  ].join('\n');
  document.head.appendChild(style);
}

function SafeArea({ children }: { children: React.ReactNode }) {
  if (Platform.OS !== 'web') return <SafeAreaProvider>{children}</SafeAreaProvider>;
  const { width, height } = Dimensions.get('window');
  return (
    <SafeAreaFrameContext.Provider value={{ x: 0, y: 0, width, height }}>
      <SafeAreaInsetsContext.Provider value={WEB_INSETS}>{children}</SafeAreaInsetsContext.Provider>
    </SafeAreaFrameContext.Provider>
  );
}
