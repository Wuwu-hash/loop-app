import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

/**
 * The celebration's flame, at the size the streak screen draws it.
 *
 * Generated from fire_filled.svg (Figma node 1832:26596) — do not hand-edit the
 * path data. It is one path under a vertical gradient, red at the tip through
 * to a warmer orange at the base, and the hollow in the middle is the path's
 * own even-odd fill rather than a second shape.
 *
 * Distinct from `FireIcon`, which is the 14pt streak glyph beside a handle: that
 * one is a flat single colour and would read as a smudge at this size.
 */
export function FlameIcon({ size = 140 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 140 140" fill="none">
      <Defs>
        <LinearGradient id="flame" x1="69.5227" y1="8.16406" x2="69.5227" y2="128.797" gradientUnits="userSpaceOnUse">
          <Stop stopColor="#DD0000" />
          <Stop offset="0.5" stopColor="#F96233" />
          <Stop offset="1" stopColor="#E5740A" />
        </LinearGradient>
      </Defs>
      <Path fillRule="evenodd" clipRule="evenodd" d="M59.0462 12.7724C57.7628 20.5657 56.3979 24.8882 53.5104 30.3307C49.602 37.6924 44.3345 44.2316 36.5412 51.3949C25.3587 61.6674 19.5429 70.7849 17.2387 81.6641C16.5504 84.9249 16.4862 91.5982 17.1104 94.9641C19.3504 107.033 27.7795 117.72 39.7845 123.722C44.9587 126.307 49.0595 127.52 55.3712 128.325C57.3953 128.587 59.1278 128.797 59.2153 128.797C59.3087 128.797 58.6495 128.307 57.7629 127.712C55.7679 126.377 52.3728 123.127 50.8445 121.103C45.962 114.622 44.457 106.17 46.9012 98.9307C48.6978 93.5932 52.4895 88.1391 57.4653 83.7466C61.152 80.4916 64.8328 77.9132 72.3695 73.3049L73.227 72.7857L74.6854 77.1666C76.972 84.0324 77.5845 85.2282 81.7612 90.8807C83.1845 92.8057 84.847 95.2032 85.4537 96.2124C88.557 101.375 89.6303 107.43 88.3412 112.499C86.6203 119.283 82.8053 125.058 78.0453 128.074C76.6862 128.943 76.622 128.937 81.7728 128.325C90.6337 127.275 96.9628 125.496 102.668 122.457C109.779 118.671 114.825 113.421 118.185 106.316C120.168 102.127 121.346 97.8457 122.075 92.1641C122.513 88.7982 122.443 80.8824 121.953 78.0591C120.244 68.1541 115.974 58.4416 108.478 47.3641C104.925 42.1257 101.589 38.1066 96.4612 32.9032L91.7537 28.1257L89.6887 32.2616C88.5512 34.5366 87.5653 36.3974 87.4895 36.3974C87.4137 36.3974 87.1103 35.7907 86.8128 35.0557C83.8495 27.6707 77.9987 20.2391 71.1445 15.1582C69.6862 14.0791 60.1545 8.16406 59.8745 8.16406C59.8395 8.16406 59.4662 10.2407 59.0462 12.7724Z" fill="url(#flame)" />
    </Svg>
  );
}
