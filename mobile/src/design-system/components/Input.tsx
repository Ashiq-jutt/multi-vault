import React, { forwardRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, TextInputProps, View, ViewStyle } from 'react-native';

/** RN 0.87 no longer types the TextInput class as its own instance type. */
export type TextInputHandle = React.ComponentRef<typeof TextInput>;
import { useTheme } from '../theme';
import { MIN_TOUCH_TARGET } from '../tokens/layout';
import { Text } from './Text';

export type InputProps = Omit<TextInputProps, 'style'> & {
  label?: string;
  error?: string;
  hint?: string;
  leftAccessory?: React.ReactNode;
  rightAccessory?: React.ReactNode;
  containerStyle?: ViewStyle;
};

export const Input = forwardRef<TextInputHandle, InputProps>(function Input(
  { label, error, hint, leftAccessory, rightAccessory, containerStyle, secureTextEntry, ...rest },
  ref,
) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const isPassword = Boolean(secureTextEntry);

  const borderColor = error
    ? theme.colors.danger
    : focused
      ? theme.colors.primary
      : theme.colors.border;

  return (
    <View style={containerStyle}>
      {label ? (
        <Text variant="label" color="textSecondary" style={{ marginBottom: theme.spacing.xs }}>
          {label}
        </Text>
      ) : null}

      <View
        style={[
          styles.field,
          {
            backgroundColor: theme.colors.surface,
            borderColor,
            borderRadius: theme.radius.md,
            borderWidth: focused || error ? 1.5 : StyleSheet.hairlineWidth,
            paddingHorizontal: theme.spacing.md,
            minHeight: MIN_TOUCH_TARGET + 4,
          },
        ]}>
        {leftAccessory ? <View style={{ marginRight: theme.spacing.sm }}>{leftAccessory}</View> : null}

        <TextInput
          ref={ref}
          accessibilityLabel={label}
          placeholderTextColor={theme.colors.textTertiary}
          secureTextEntry={isPassword && !revealed}
          onFocus={(event) => {
            setFocused(true);
            rest.onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            rest.onBlur?.(event);
          }}
          style={[theme.typography.body, styles.input, { color: theme.colors.text }]}
          {...rest}
        />

        {isPassword ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={revealed ? 'Hide password' : 'Show password'}
            hitSlop={theme.hitSlop}
            onPress={() => setRevealed((value) => !value)}>
            <Text variant="label" color="primary">
              {revealed ? 'Hide' : 'Show'}
            </Text>
          </Pressable>
        ) : (
          rightAccessory
        )}
      </View>

      {error ? (
        <Text
          variant="caption"
          color="danger"
          accessibilityLiveRegion="polite"
          style={{ marginTop: theme.spacing.xs }}>
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption" color="textTertiary" style={{ marginTop: theme.spacing.xs }}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  field: { flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1, paddingVertical: 10 },
});
