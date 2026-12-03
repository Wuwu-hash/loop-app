import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import type { Stage } from '../../App';
import type { HomeTab } from '../components/HomeTabBar';

/**
 * "Pick up where you left off" for the web demo.
 *
 * The folio shows the app in a phone mockup, and a refresh sends a visitor back
 * to onboarding. So as they move around, the app writes down where they are in
 * the browser's own storage; the mockup page reads it and offers a button. The
 * button sets `RESUME_KEY` and reloads the app, and the app — seeing that flag
 * once, at boot — starts from the saved spot instead of from `START_AT`.
 *
 * Web only. On iOS every function here is a no-op and `RESUMING` is null, so
 * the app launches exactly as it always has.
 */
export type Spot = {
  stage: Stage;
  /** Profile setup's step, 0–2. */
  step?: number;
  tab?: HomeTab;
  /** Ids, not objects: a stored object would outlive the data it came from. */
  chat?: string | null;
  post?: string | null;
  canvas?: string | null;
  /** A profile is found again by its handle. */
  visiting?: string | null;
  settings?: boolean;
  /** What the mockup's button says, e.g. "Chat with @munnaa". */
  label?: string;
};

/** Both keys are shared with `public/mockup.html` — keep them in step. */
const SPOT_KEY = 'loop:spot';
const RESUME_KEY = 'loop:resume';

const WEB = Platform.OS === 'web' && typeof window !== 'undefined';

function storage(): Storage | null {
  try {
    return WEB ? window.localStorage : null;
  } catch {
    return null;
  }
}

/**
 * The spot to start from, if this boot was asked to resume — read once and
 * the request consumed, so a later refresh starts fresh again until the button
 * is pressed.
 */
export const RESUMING: Spot | null = (() => {
  const store = storage();
  if (!store) return null;
  try {
    if (!store.getItem(RESUME_KEY)) return null;
    store.removeItem(RESUME_KEY);
    const raw = store.getItem(SPOT_KEY);
    return raw ? (JSON.parse(raw) as Spot) : null;
  } catch {
    return null;
  }
})();

/** What is on record, merged into as each part of the app reports in. */
let current: Partial<Spot> = RESUMING ?? {};

function save(patch: Partial<Spot>) {
  const store = storage();
  if (!store) return;
  current = { ...current, ...patch };
  try {
    store.setItem(SPOT_KEY, JSON.stringify(current));
  } catch {}
}

/**
 * Records `patch` whenever `deps` change — but not on the first render.
 *
 * Skipping the first render is what keeps a fresh load from overwriting the
 * saved spot with "onboarding" before the visitor has had a chance to press
 * the button. Only an actual move is written down.
 */
export function useSaveSpot(patch: () => Partial<Spot>, deps: unknown[]) {
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    save(patch());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
