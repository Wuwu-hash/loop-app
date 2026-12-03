import { Image, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Reveal, REVEAL_STAGGER_MS } from '../components/Reveal';
import { SetupButton } from '../components/SetupButton';
import { SetupNav } from '../components/SetupNav';
import { CameraIcon } from '../components/icons/CameraIcon';
import { setup } from '../theme/setup';

const AVATAR = 107.474;
/**
 * The ring around the placeholder. Figma draws a 74pt circle with a 5pt stroke
 * aligned *outside* it, so the ring's inner edge is at radius 37 and it clears
 * the PNG's 32-radius grey disc by 5pt. React Native strokes inside the box
 * instead, so the box has to be grown by the stroke on every side to put the
 * inner edge in the same place — at 74 the ring lands on top of the avatar.
 *
 * Figma calls the stroke dashed, but a dashed border on a fully rounded rect
 * collapses to a solid ring there, and does the same in React Native.
 */
const RING_STROKE = 5;
const RING = 74 + RING_STROKE * 2;
const RING_LEFT = 15.67 - RING_STROKE;
const RING_TOP = 15.05 - RING_STROKE;

type Props = {
  /** A local uri once one has been picked; null shows the placeholder. */
  photo: string | null;
  onPick: () => void;
  onBack: () => void;
  onContinue: () => void;
};

/** Step two: a face to go with the name. */
export function ProfilePictureScreen({ photo, onPick, onBack, onContinue }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <View style={setup.screen}>
      <StatusBar style="dark" />
      <Reveal>
        <SetupNav step={2} onBack={onBack} />
      </Reveal>

      <Reveal delayMs={REVEAL_STAGGER_MS} style={setup.header}>
        <Text style={setup.title}>Add a profile picture</Text>
        <Text style={setup.subtitle}>This is how you&rsquo;ll show up to your new circles.</Text>
      </Reveal>

      <Reveal delayMs={REVEAL_STAGGER_MS * 2} style={styles.centre}>
        <View style={styles.avatarBox}>
          {photo ? (
            <Image source={{ uri: photo }} style={styles.photo} />
          ) : (
            <>
              {/* Under the photo, not over it: the PNG is transparent where the
                  ring shows through, and opaque where it should hide it — which
                  is what lets the plus badge sit cleanly on top of the ring
                  instead of being cut in half by it. */}
              <View style={styles.ring} pointerEvents="none" />
              <Image
                source={require('../../assets/avatar-placeholder.png')}
                style={styles.placeholder}
              />
            </>
          )}
        </View>

        <SetupButton
          label={photo ? 'Tap to change pfp' : 'Tap to add pfp'}
          icon={<CameraIcon size={22} />}
          onPress={onPick}
          style={styles.pick}
        />
      </Reveal>

      <View style={styles.bar} pointerEvents="box-none">
        <LinearGradient
          colors={['rgba(244,244,244,0.32)', '#F4F4F4']}
          locations={[0, 0.55943]}
          style={StyleSheet.absoluteFill}
        />
        <Reveal delayMs={REVEAL_STAGGER_MS * 3} stretch>
          <View style={[styles.barInner, { paddingBottom: insets.bottom + 10 }]}>
            <SetupButton label="Continue" onPress={onContinue} style={setup.wide} />
          </View>
        </Reveal>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Figma seats the avatar at y=254, 65 below the heading pair's y=189 bottom,
  // rather than centring it in what is left of the screen.
  centre: { marginTop: 65, alignItems: 'center', gap: 24 },
  avatarBox: { width: AVATAR, height: AVATAR },
  placeholder: { width: AVATAR, height: AVATAR },
  // Both are absolute so the ring can sit behind the photo in the same box.
  ring: {
    position: 'absolute',
    left: RING_LEFT,
    top: RING_TOP,
    width: RING,
    height: RING,
    borderRadius: 999,
    borderWidth: RING_STROKE,
    borderColor: '#9BC3B5',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 0.5,
    elevation: 1,
  },
  photo: { width: AVATAR, height: AVATAR, borderRadius: AVATAR / 2 },
  // The design's own size for this control, narrower and taller than the page
  // action below it.
  pick: { width: 200, height: 48, gap: 4 },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  barInner: { paddingHorizontal: 20, paddingTop: 10 },
});
