import * as ImagePicker from 'expo-image-picker';

/**
 * Opens the system photo library and returns the chosen image's local uri,
 * or null if they backed out.
 *
 * iOS needs no permission prompt to launch the library — the picker runs out
 * of process and only hands back what was actually selected — so there is no
 * request step here. The `photosPermission` string in app.json still has to
 * exist for the build to be accepted.
 *
 * Cropping is on because the avatar is a circle: letting them choose the
 * square themselves beats centre-cropping a photo whose subject isn't in the
 * middle.
 */
export async function pickPhoto(): Promise<string | null> {
  try {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.9,
    });

    if (result.canceled) return null;
    return result.assets[0]?.uri ?? null;
  } catch {
    return null;
  }
}
