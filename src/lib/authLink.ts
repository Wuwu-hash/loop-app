import { useEffect } from 'react';
import * as Linking from 'expo-linking';

/**
 * The path a magic link comes back in on: `loop://auth?token=…`.
 *
 * `loop` is the scheme declared in app.json, so any link of this shape opens the
 * app — from Mail, from Safari, from anywhere the address can be tapped.
 */
export const AUTH_PATH = 'auth';

/** Pulls the token out of a returning link, or null if it is some other link. */
function tokenFrom(url: string): string | null {
  const { hostname, path, queryParams } = Linking.parse(url);
  // A custom-scheme URL puts the first segment in `hostname`; a universal link
  // puts it in `path`. Accept either so the same handler covers both.
  const segment = hostname ?? path?.replace(/^\//, '');
  if (segment !== AUTH_PATH) return null;

  const token = queryParams?.token;
  return typeof token === 'string' ? token : null;
}

/**
 * Completes the magic-link round trip: they leave for their mail app, tap the
 * link, and iOS hands the app back the URL — whether it was still running or had
 * to be launched cold, which is why both paths are covered here.
 *
 * Test it without a backend:
 *   xcrun simctl openurl booted "loop://auth?token=demo"
 */
export function useAuthLink(onToken: (token: string) => void) {
  useEffect(() => {
    let cancelled = false;

    // Cold start: the URL that launched the app is waiting to be read.
    Linking.getInitialURL().then((url) => {
      if (cancelled || !url) return;
      const token = tokenFrom(url);
      if (token) onToken(token);
    });

    // Warm: the app was already open behind the mail app.
    const sub = Linking.addEventListener('url', ({ url }) => {
      const token = tokenFrom(url);
      if (token) onToken(token);
    });

    return () => {
      cancelled = true;
      sub.remove();
    };
  }, [onToken]);
}
