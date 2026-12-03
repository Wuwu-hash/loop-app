// Learn more https://docs.expo.dev/guides/customizing-metro
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

/**
 * Keep Metro's file crawler off the native build tree.
 *
 * Metro hands `resolver.blockList` to metro-file-map as the crawler's ignore
 * pattern, and it tests **absolute** paths. Expo's default entry for Pods is
 * `/^(?:...|ios[\/]Pods)$/` — anchored at `^`, so it never matches
 * `/Users/.../Loop-app/ios/Pods/...` and the crawler walks all 9,233 Pod files
 * anyway, holding each one in the node process and taking an FSEvents watch on
 * it. On a 16GB machine that is what puts Metro at the top of jetsam's list.
 *
 * These patterns are rooted at the real project directory instead, so they
 * actually match. Nothing here contains JS that Metro would ever bundle.
 */
const escaped = __dirname.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
config.resolver.blockList = [
  ...[].concat(config.resolver.blockList ?? []),
  new RegExp(`^${escaped}/ios/(Pods|build|DerivedData)/.*`),
  new RegExp(`^${escaped}/\\.git/.*`),
];

module.exports = config;
