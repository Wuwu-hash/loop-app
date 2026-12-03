import Svg, { Path } from 'react-native-svg';

/**
 * The filled cut of `HeartIcon` — the same outline, solid rather than stroked.
 *
 * Two jobs. It is the little heart the like burst throws, where stroked would
 * have been wrong: the 2pt weight is drawn for a 26pt box, so at 11pt the line
 * lands under a pixel and the shape reads as a grey smudge. Solid keeps its
 * silhouette all the way down, which is all a particle in flight needs. And it
 * is the story's love button once it has been pressed, at full size — the
 * filled state of the very glyph the outline was drawing.
 */
export function HeartFilledIcon({
  size = 11,
  color = '#FD514E',
}: {
  size?: number;
  color?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 26 26" fill="none">
      <Path
        d="M9.19748 4.26973L9.20432 4.2707C10.1156 4.29446 10.8677 4.50707 11.6799 4.99922L12.0324 5.22773L12.4328 5.50312L13.0002 5.89473L13.5676 5.50312L13.967 5.22676L13.968 5.22773C14.6485 4.75923 15.2334 4.50395 15.9416 4.35176C16.3841 4.25704 17.1643 4.2458 17.6858 4.31562L17.8918 4.3498C18.8341 4.55215 19.6573 4.96762 20.4338 5.65547L20.7649 5.96797C21.3782 6.58426 21.6729 6.99507 22.0461 7.74629C22.5024 8.66453 22.7134 9.42743 22.802 10.4973C22.908 11.7811 22.679 12.9454 22.0285 14.2717C21.0435 16.2799 19.2238 18.2376 16.6487 19.9533C15.8835 20.4629 15.0484 20.9297 14.3313 21.2648C13.9724 21.4325 13.656 21.5611 13.4026 21.6457C13.2763 21.6879 13.1748 21.7158 13.0979 21.7326C13.0155 21.7506 12.9876 21.7502 13.0002 21.7502C13.012 21.7502 12.984 21.7504 12.9026 21.7326C12.8258 21.7158 12.724 21.6878 12.5979 21.6457C12.3451 21.5614 12.0295 21.4333 11.6711 21.2658C10.955 20.9312 10.1195 20.4647 9.3508 19.9533H9.34983C5.96855 17.7053 3.85778 14.9621 3.32541 12.4865V12.4855L3.25803 12.1252C2.97195 10.3111 3.42659 8.32283 4.48362 6.82832C4.87023 6.31074 5.31689 5.84068 5.81467 5.42891C6.58454 4.82981 7.4952 4.43827 8.4592 4.29023C8.70467 4.26892 8.9512 4.26175 9.19748 4.26973Z"
        fill={color}
      />
    </Svg>
  );
}
