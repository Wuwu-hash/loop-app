import { forwardRef, useImperativeHandle, useRef } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import Animated from 'react-native-reanimated';

import { CARET, RING_SPREAD, useFocusRing } from '../theme/focusRing';
import { FONTS, type } from '../theme/typography';

type Props = TextInputProps & {
  /** Turns the stroke and ring red and holds them on, whatever the focus. */
  invalid?: boolean;
  /**
   * The shorter cut of the field — 48 tall, 13pt — which is what the bookmark
   * sheets draw. The setup screens use the full-height one.
   */
  compact?: boolean;
};

/**
 * Every text field in the app: a white pill that grows a green stroke and a
 * spread ring while it holds focus, and a red one when it is invalid.
 *
 * The treatment lives here rather than beside whichever screen needed it first,
 * so a new field cannot end up wearing a different one. The nickname field used
 * to carry a bottom hairline that darkened instead; this is what replaced it.
 */
export const FormField = forwardRef<TextInput, Props>(function FormField(
  { onFocus, onBlur, style, invalid = false, compact = false, ...rest },
  ref,
) {
  // Kept internally so the surrounding Pressable can focus the field; anything
  // passed in from outside still gets the same node.
  const input = useRef<TextInput>(null);
  useImperativeHandle(ref, () => input.current as TextInput);

  const ring = useFocusRing(invalid);

  return (
    <View>
      {/* The ring sits outside the field, the way a box-shadow spread would, so
          focusing never nudges the layout. */}
      <Animated.View style={[styles.ring, ring.ringStyle]} pointerEvents="none" />
      {/* The whole pill focuses the field, not just the text inside it. A bare
          TextInput only takes a tap that lands on the input itself, which left
          the padding and the border dead and made the field feel like it needed
          two or three tries to catch. */}
      <Pressable onPress={() => input.current?.focus()}>
        <Animated.View
          style={[styles.box, compact && styles.boxCompact, ring.strokeStyle]}
          pointerEvents="box-none"
        >
          <TextInput
            ref={input}
            placeholderTextColor="#6F6F6F"
            selectionColor={CARET}
            cursorColor={CARET}
            {...rest}
            onFocus={(e) => {
              ring.focus();
              onFocus?.(e);
            }}
            onBlur={(e) => {
              ring.blur();
              onBlur?.(e);
            }}
            style={[styles.input, compact && styles.inputCompact, style]}
          />
        </Animated.View>
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  ring: {
    position: 'absolute',
    top: -RING_SPREAD,
    left: -RING_SPREAD,
    right: -RING_SPREAD,
    bottom: -RING_SPREAD,
    borderRadius: 999,
  },
  box: {
    height: 57,
    borderRadius: 999,
    // Always 1pt so the stroke can appear without resizing the field; at rest
    // it is simply transparent.
    borderWidth: 1,
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 0.5,
    elevation: 1,
  },
  boxCompact: { height: 48 },
  inputCompact: { ...type(13, FONTS.medium) },
  input: {
    // The input has to fill the pill, not sit centred inside it. Left to size
    // itself it is only as tall as one line of text, so the top and bottom
    // thirds of the field are dead to touch and it takes a lucky tap to focus.
    flex: 1,
    paddingHorizontal: 16,
    ...type(16, FONTS.medium),
    color: '#121212',
  },
});
