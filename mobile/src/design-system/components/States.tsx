import React from 'react';
import { ActivityIndicator, StyleSheet, View, ViewStyle } from 'react-native';
import { useTheme } from '../theme';
import { Button } from './Button';
import { Text } from './Text';
import { Icon, IconName } from '../icons/Icon';

type BaseStateProps = {
  icon?: IconName;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  style?: ViewStyle;
};

function StateLayout({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
  tone,
  style,
}: BaseStateProps & { tone: 'neutral' | 'danger' | 'warning' }) {
  const theme = useTheme();
  const tintByTone = {
    neutral: theme.colors.textTertiary,
    danger: theme.colors.danger,
    warning: theme.colors.warning,
  };

  return (
    <View style={[styles.container, { padding: theme.spacing.xl }, style]}>
      {icon ? (
        <View
          style={[
            styles.iconWrap,
            {
              backgroundColor:
                tone === 'neutral' ? theme.colors.surfaceSunken : theme.colors[`${tone}Muted`],
              borderRadius: theme.radius.xxl,
            },
          ]}>
          <Icon name={icon} size={28} color={tintByTone[tone]} />
        </View>
      ) : null}

      <Text variant="heading" align="center" style={{ marginTop: theme.spacing.base }}>
        {title}
      </Text>

      {description ? (
        <Text
          variant="bodySmall"
          color="textSecondary"
          align="center"
          style={{ marginTop: theme.spacing.sm, maxWidth: 320 }}>
          {description}
        </Text>
      ) : null}

      {actionLabel && onAction ? (
        <Button
          label={actionLabel}
          onPress={onAction}
          style={{ marginTop: theme.spacing.lg }}
          variant={tone === 'danger' ? 'primary' : 'primary'}
        />
      ) : null}

      {secondaryActionLabel && onSecondaryAction ? (
        <Button
          label={secondaryActionLabel}
          variant="ghost"
          onPress={onSecondaryAction}
          style={{ marginTop: theme.spacing.xs }}
        />
      ) : null}
    </View>
  );
}

export function EmptyState(props: BaseStateProps) {
  return <StateLayout {...props} tone="neutral" />;
}

export function ErrorState({
  title = 'Something went wrong',
  description = 'We could not load this. Check your connection and try again.',
  actionLabel = 'Try again',
  ...props
}: Partial<BaseStateProps>) {
  return (
    <StateLayout
      icon="alert-triangle"
      title={title}
      description={description}
      actionLabel={actionLabel}
      tone="danger"
      {...props}
    />
  );
}

export function OfflineState({
  queuedCount = 0,
  onRetry,
}: {
  queuedCount?: number;
  onRetry?: () => void;
}) {
  return (
    <StateLayout
      icon="wifi-off"
      title="You are offline"
      description={
        queuedCount > 0
          ? `${queuedCount} change${queuedCount === 1 ? '' : 's'} will sync automatically when you reconnect. Your instances still open normally.`
          : 'Your instances still open normally. Changes will sync when you reconnect.'
      }
      actionLabel={onRetry ? 'Retry now' : undefined}
      onAction={onRetry}
      tone="warning"
    />
  );
}

export function LoadingState({ label = 'Loading' }: { label?: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.container, { padding: theme.spacing.xl }]}>
      <ActivityIndicator color={theme.colors.primary} />
      <Text variant="bodySmall" color="textSecondary" style={{ marginTop: theme.spacing.md }}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  iconWrap: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center' },
});
