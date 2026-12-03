import { StyleSheet, Text, View } from 'react-native';

import { FONTS, NO_TRACKING, type } from '../theme/typography';

/**
 * The engraved rule between comments — Figma "Divider 7".
 *
 * Two strokes, not one, which is what makes it read as a groove cut into the
 * page rather than a line drawn on it: white on top, #EEEEEE a point below, and
 * the feed's own #F4F4F4 showing between them.
 *
 * It takes **no vertical space**. In Figma the node is `h-0` with its strokes
 * drawn outside its own box (`inset-[-1px_0_-2px_0]`), so the rule floats in the
 * middle of the gap the column already has rather than adding to it. Reproduced
 * here with a zero-height box and two absolutely positioned strokes — which is
 * why the spacing either side of a divider is the column's gap twice over, and
 * not the gap plus some rule height.
 */
export function Divider() {
  return (
    <View style={styles.rule}>
      <View style={[styles.stroke, styles.light]} />
      <View style={[styles.stroke, styles.dark]} />
    </View>
  );
}

const styles = StyleSheet.create({
  rule: { height: 0, alignSelf: 'stretch' },

  // The label is inset from the page's own edge rather than lined up with the
  // comments: it belongs to the rule, not to the column of text.
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 16 },
  label: { ...type(13, FONTS.medium), ...NO_TRACKING, color: '#6F6F6F' },
  // Zero-height rule inside a row: it needs something with width to stretch in.
  fill: { flex: 1, minWidth: 0, height: 0 },
  // 1pt, not `hairlineWidth`. Figma draws at 1x, so its 1px stroke is a point
  // here — at a hairline the pair was so faint on device that the groove
  // disappeared and the thread ran together.
  stroke: { position: 'absolute', left: 0, right: 0, height: 1 },
  light: { top: -1, backgroundColor: '#FFFFFF' },
  dark: { top: 1, backgroundColor: '#EEEEEE' },
});

/**
 * The same rule with a word in front of it — Figma node 1993:23310.
 *
 * It closes the comment a thread page opens on and names what follows, so the
 * comments underneath read as answers to that one rather than as the page
 * starting again. The rule runs from the label to the right edge instead of
 * under it, which is what keeps it a division of the page and not a heading.
 */
export function LabelledDivider({ label }: { label: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.fill}>
        <Divider />
      </View>
    </View>
  );
}
