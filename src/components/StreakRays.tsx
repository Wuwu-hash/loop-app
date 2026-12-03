import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

/**
 * The fan of rays behind the streak celebration — Figma node 1832:26588.
 *
 * Five tapered wedges, each under its own gradient running from the red at its
 * point out to nothing, so the fan reads as light thrown from the middle of the
 * sheet rather than as five shapes drawn on it. Generated from the exported
 * asset — do not hand-edit the path data.
 *
 * The design draws the same group twice, once above the flame and once below it
 * and flipped. `flip` is that second copy: the geometry is identical, so it is
 * turned over rather than exported again.
 */
export const RAYS_W = 604;
export const RAYS_H = 337;

export function StreakRays({ width = RAYS_W, flip = false }: { width?: number; flip?: boolean }) {
  const height = (width / RAYS_W) * RAYS_H;

  return (
    <Svg
      width={width}
      height={height}
      viewBox="0 0 604 336.999"
      fill="none"
      style={flip ? { transform: [{ scaleY: -1 }] } : undefined}
    >
      <Defs>
        <LinearGradient id="ray0" x1="308.818" y1="0" x2="308.818" y2="268.439" gradientUnits="userSpaceOnUse">
          <Stop stopColor="#E51D0F" />
          <Stop offset="0.5" stopColor="#F28E87" stopOpacity={0.5} />
          <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
        </LinearGradient>
        <LinearGradient id="ray1" x1="33.1669" y1="102.091" x2="202.858" y2="309.918" gradientUnits="userSpaceOnUse">
          <Stop stopColor="#E51D0F" />
          <Stop offset="0.5" stopColor="#F28E87" stopOpacity={0.5} />
          <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
        </LinearGradient>
        <LinearGradient id="ray2" x1="147.002" y1="35.7829" x2="257.726" y2="280.176" gradientUnits="userSpaceOnUse">
          <Stop stopColor="#E51D0F" />
          <Stop offset="0.5" stopColor="#F28E87" stopOpacity={0.5} />
          <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
        </LinearGradient>
        <LinearGradient id="ray3" x1="567.199" y1="84.4701" x2="430.039" y2="315.066" gradientUnits="userSpaceOnUse">
          <Stop stopColor="#E51D0F" />
          <Stop offset="0.5" stopColor="#F28E87" stopOpacity={0.5} />
          <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
        </LinearGradient>
        <LinearGradient id="ray4" x1="459.241" y1="34.0126" x2="359.649" y2="283.149" gradientUnits="userSpaceOnUse">
          <Stop stopColor="#E51D0F" />
          <Stop offset="0.5" stopColor="#F28E87" stopOpacity={0.5} />
          <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Path d="M266.602 10.7949C266.279 4.99659 271.001 0.171027 276.805 0.369499L341.188 2.57113C346.861 2.76511 351.205 7.68736 350.691 13.3402L328.342 259.451C327.879 264.541 323.612 268.439 318.501 268.439H290.311C285.068 268.439 280.737 264.343 280.445 259.108L266.602 10.7949Z" fill="url(#ray0)" />
      <Path d="M7.29383 137.153C3.37607 132.866 3.98225 126.141 8.60346 122.624L59.8653 83.6094C64.3822 80.1716 70.8602 81.2374 74.0376 85.941L212.297 290.609C215.158 294.844 214.318 300.562 210.359 303.794L188.523 321.623C184.461 324.94 178.517 324.506 174.979 320.636L7.29383 137.153Z" fill="url(#ray1)" />
      <Path d="M113.003 63.0376C110.316 57.8895 112.626 51.5448 117.995 49.3303L177.547 24.7657C182.795 22.6012 188.783 25.2924 190.648 30.6536L271.8 263.932C273.48 268.759 271.201 274.07 266.546 276.18L240.868 287.813C236.091 289.977 230.457 288.033 228.03 283.385L113.003 63.0376Z" fill="url(#ray2)" />
      <Path d="M597.964 115.329C601.206 110.511 599.614 103.949 594.524 101.153L538.066 70.1312C533.091 67.3977 526.841 69.4079 524.393 74.529L417.854 297.361C415.649 301.972 417.325 307.503 421.717 310.116L445.945 324.527C450.452 327.208 456.267 325.901 459.195 321.551L597.964 115.329Z" fill="url(#ray3)" />
      <Path d="M494.434 59.7066C496.887 54.4425 494.292 48.2085 488.829 46.2383L428.23 24.3837C422.89 22.458 417.03 25.4166 415.408 30.8564L344.856 267.557C343.397 272.455 345.912 277.658 350.658 279.555L376.834 290.019C381.703 291.965 387.245 289.769 389.459 285.017L494.434 59.7066Z" fill="url(#ray4)" />
    </Svg>
  );
}
