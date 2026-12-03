import { Linking } from 'react-native';

/**
 * Where a given address's mail actually lives: the provider's own app first,
 * then its web inbox. Keyed by the domains that provider owns.
 */
const PROVIDERS: { domains: string[]; app: string; web: string }[] = [
  {
    domains: ['gmail.com', 'googlemail.com'],
    app: 'googlegmail://',
    web: 'https://mail.google.com',
  },
  {
    domains: ['outlook.com', 'hotmail.com', 'live.com', 'msn.com'],
    app: 'ms-outlook://',
    web: 'https://outlook.live.com/mail',
  },
  {
    domains: ['yahoo.com', 'ymail.com', 'rocketmail.com'],
    app: 'ymail://',
    web: 'https://mail.yahoo.com',
  },
  {
    domains: ['icloud.com', 'me.com', 'mac.com'],
    app: 'message://',
    web: 'https://www.icloud.com/mail',
  },
  {
    domains: ['proton.me', 'protonmail.com', 'pm.me'],
    app: 'protonmail://',
    web: 'https://mail.proton.me',
  },
];

/** Apple Mail. The fallback for any address whose provider we don't know. */
const APPLE_MAIL = 'message://';

async function tryOpen(url: string) {
  try {
    if (!(await Linking.canOpenURL(url))) return false;
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}

/**
 * Takes someone to the inbox the magic link was sent to.
 *
 * The order matters: their provider's own app is where the link will actually
 * be, Apple Mail is the safe default if that app isn't installed, and the web
 * inbox is the last resort so the button always does something.
 *
 * `canOpenURL` only answers truthfully for schemes listed in the app's
 * `LSApplicationQueriesSchemes` (see app.json) — an undeclared scheme reads as
 * unavailable, which would silently skip straight to the web.
 */
export async function openMailbox(email: string) {
  const domain = email.trim().toLowerCase().split('@')[1] ?? '';
  const provider = PROVIDERS.find((p) => p.domains.includes(domain));

  if (provider && (await tryOpen(provider.app))) return;
  if (await tryOpen(APPLE_MAIL)) return;
  if (provider) await tryOpen(provider.web);
}
