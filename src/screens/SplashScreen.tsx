import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';

import { LoopHandwriting } from '../components/LoopHandwriting';
import { SplashBackground } from '../components/SplashBackground';

type Props = {
  /** Fires when the wordmark has finished writing itself. */
  onDone?: () => void;
};

/** Figma splash: green gradient + ribbons, wordmark written on dead centre. */
export function SplashScreen({ onDone }: Props) {
  const { width, height } = useWindowDimensions();

  return (
    <View style={styles.fill}>
      <StatusBar style="light" />
      <SplashBackground width={width} height={height} />
      <View style={styles.center}>
        <LoopHandwriting width={260} onDone={onDone} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#37876C' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
