import React from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useTheme } from '../theme';
import { Button } from './Button';
import { Text } from './Text';
import { Icon, IconName } from '../icons/Icon';

export type ConfirmDialogProps = {
  visible: boolean;
  title: string;
  message: string;
  /** Extra detail for destructive actions — exactly what will and will not happen. */
  details?: string[];
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  icon?: IconName;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/**
 * Confirmation for destructive actions. `details` exists so the app can spell out
 * precisely what is removed and what is not, rather than promising more than it
 * controls.
 */
export function ConfirmDialog({
  visible,
  title,
  message,
  details,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  icon,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const theme = useTheme();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={cancelLabel}
        style={[styles.backdrop, { backgroundColor: theme.colors.scrim }]}
        onPress={loading ? undefined : onCancel}>
        <Pressable
          // Swallows the backdrop press so tapping inside the card never dismisses.
          onPress={(event) => event.stopPropagation()}
          style={[
            styles.card,
            {
              backgroundColor: theme.colors.overlay,
              borderRadius: theme.radius.xl,
              padding: theme.spacing.xl,
              ...theme.elevation(4),
            },
          ]}>
          {icon ? (
            <View
              style={[
                styles.iconWrap,
                {
                  backgroundColor: destructive ? theme.colors.dangerMuted : theme.colors.primaryMuted,
                  borderRadius: theme.radius.pill,
                },
              ]}>
              <Icon
                name={icon}
                size={24}
                color={destructive ? theme.colors.danger : theme.colors.primary}
              />
            </View>
          ) : null}

          <Text variant="heading" align="center" accessibilityRole="header">
            {title}
          </Text>

          <Text
            variant="bodySmall"
            color="textSecondary"
            align="center"
            style={{ marginTop: theme.spacing.sm }}>
            {message}
          </Text>

          {details?.length ? (
            <View
              style={{
                marginTop: theme.spacing.base,
                padding: theme.spacing.md,
                borderRadius: theme.radius.md,
                backgroundColor: theme.colors.surfaceSunken,
                width: '100%',
              }}>
              {details.map((line) => (
                <View key={line} style={styles.detailRow}>
                  <Text variant="caption" color="textTertiary">
                    •{' '}
                  </Text>
                  <Text variant="caption" color="textSecondary" style={styles.flex}>
                    {line}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}

          <View style={[styles.actions, { marginTop: theme.spacing.lg }]}>
            <Button
              label={cancelLabel}
              variant="secondary"
              onPress={onCancel}
              disabled={loading}
              style={styles.flex}
            />
            <View style={{ width: theme.spacing.md }} />
            <Button
              label={confirmLabel}
              variant={destructive ? 'danger' : 'primary'}
              onPress={onConfirm}
              loading={loading}
              style={styles.flex}
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 400, alignItems: 'center' },
  iconWrap: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  actions: { flexDirection: 'row', width: '100%' },
  detailRow: { flexDirection: 'row' },
  flex: { flex: 1 },
});
