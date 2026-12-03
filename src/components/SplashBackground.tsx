import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';

import { RIBBON_LOWER, RIBBON_UPPER } from '../constants/splashRibbons';

// The Figma splash frame the ribbons were positioned against.
const FRAME_WIDTH = 390;
const FRAME_HEIGHT = 844;

// Ribbon offsets within that frame, from Figma.
const UPPER_TOP = 70.5;
const LOWER_TOP = 462.7;

const RIBBON_FILL = '#99D5C9';
const RIBBON_OPACITY = 0.16;

type Props = { width: number; height: number };

/**
 * Splash backdrop: the brand green gradient with two soft wavy ribbons washed
 * over it. The ribbons are laid out in the 390 × 844 Figma frame and scaled to
 * whatever the device is, keeping their relative position.
 */
export function SplashBackground({ width, height }: Props) {
  const scale = width / FRAME_WIDTH;
  const frameTop = (height - FRAME_HEIGHT * scale) / 2;

  const ribbon = (
    ribbonData: typeof RIBBON_UPPER,
    top: number,
    key: string,
  ) => (
    <Svg
      key={key}
      width={width}
      height={ribbonData.height * scale}
      viewBox={`0 0 ${ribbonData.width} ${ribbonData.height}`}
      style={[styles.ribbon, { top: frameTop + top * scale }]}
      pointerEvents="none">
      <Path d={ribbonData.d} fill={RIBBON_FILL} fillOpacity={RIBBON_OPACITY} />
    </Svg>
  );

  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      <LinearGradient
        colors={['#37876C', '#6EBBA0']}
        locations={[0.313, 0.88]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {ribbon(RIBBON_UPPER, UPPER_TOP, 'upper')}
      {ribbon(RIBBON_LOWER, LOWER_TOP, 'lower')}
    </View>
  );
}

const styles = StyleSheet.create({
  ribbon: { position: 'absolute', left: 0 },
});
