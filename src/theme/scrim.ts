/**
 * The wash that goes under white text laid over a photo — taken off Figma node
 * 1870:20408 ("Mask group"), where the stories' handles first needed it.
 *
 * It is a plain vertical gradient, not a backdrop blur. The story rail did once
 * carry `expo-blur` here, and eight `BlurView`s animating their opacity every
 * frame of the collapse turned out to be the most expensive thing on the feed —
 * for haze the design never asked for. #121212 rather than black, reaching full
 * strength at 57.274% and holding from there, is what actually carries the
 * legibility, and it costs nothing.
 *
 * Shared so the stories, the search carousel and the discovery grid cannot end
 * up wearing three different washes.
 */
export const SCRIM_FROM = 'rgba(18,18,18,0)';
export const SCRIM_TO = 'rgba(18,18,18,0.72)';
export const SCRIM_STOP = 0.57274;
