import React from 'react';
import { View } from 'react-native';
import { useTheme } from '@/design-system/theme';
import { BottomSheet, ListRow, ServiceAvatar, Text } from '@/design-system/components';
import type { AppInstance } from '@/types/domain';

export type InstanceAction =
  | 'launch'
  | 'rename'
  | 'icon'
  | 'move'
  | 'duplicate'
  | 'favorite'
  | 'lock'
  | 'hide'
  | 'share'
  | 'settings'
  | 'clear-session'
  | 'archive'
  | 'delete';

export type InstanceActionSheetProps = {
  instance: AppInstance | null;
  visible: boolean;
  onClose: () => void;
  onAction: (action: InstanceAction) => void;
};

/** Long-press menu for an instance card. */
export function InstanceActionSheet({
  instance,
  visible,
  onClose,
  onAction,
}: InstanceActionSheetProps) {
  const theme = useTheme();
  if (!instance) return null;

  const select = (action: InstanceAction) => {
    onClose();
    // Defer so the sheet's dismissal animation is not interrupted by a
    // navigation push or a confirmation dialog appearing on top of it.
    setTimeout(() => onAction(action), 180);
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} scrollable>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingBottom: theme.spacing.base,
        }}>
        <ServiceAvatar
          iconKey={instance.iconKey}
          color={instance.accentColor}
          label={instance.label}
          size={44}
        />
        <View style={{ marginLeft: theme.spacing.md, flex: 1 }}>
          <Text variant="heading" numberOfLines={1}>
            {instance.label}
          </Text>
          <Text variant="caption" color="textSecondary" numberOfLines={1}>
            {instance.service?.name ?? 'Custom web service'}
            {instance.accountLabel ? ` · ${instance.accountLabel}` : ''}
          </Text>
        </View>
      </View>

      <ListRow title="Open" icon="play" onPress={() => select('launch')} />
      <ListRow title="Rename" icon="edit" onPress={() => select('rename')} />
      <ListRow title="Change icon and colour" icon="star" onPress={() => select('icon')} />
      <ListRow title="Move to another space" icon="folder" onPress={() => select('move')} />
      <ListRow
        title="Duplicate"
        subtitle="Copies settings only — the copy needs its own sign-in"
        icon="copy"
        onPress={() => select('duplicate')}
      />
      <ListRow
        title={instance.isFavorite ? 'Remove from favourites' : 'Add to favourites'}
        icon="star"
        onPress={() => select('favorite')}
      />
      <ListRow
        title={instance.requiresBiometric ? 'Remove biometric lock' : 'Require biometrics'}
        icon={instance.requiresBiometric ? 'unlock' : 'lock'}
        onPress={() => select('lock')}
      />
      <ListRow
        title={instance.isHidden ? 'Show on dashboard' : 'Hide from dashboard'}
        icon={instance.isHidden ? 'eye' : 'eye-off'}
        onPress={() => select('hide')}
      />
      <ListRow title="Share access" icon="share" onPress={() => select('share')} />
      <ListRow title="Instance settings" icon="settings" onPress={() => select('settings')} />

      <View
        style={{
          height: 1,
          backgroundColor: theme.colors.divider,
          marginVertical: theme.spacing.sm,
        }}
      />

      <ListRow
        title="Clear session data"
        subtitle="Signs this instance out on this device"
        icon="refresh"
        onPress={() => select('clear-session')}
      />
      <ListRow
        title={instance.isArchived ? 'Restore from archive' : 'Archive'}
        icon="archive"
        onPress={() => select('archive')}
      />
      <ListRow title="Delete instance" icon="trash" destructive onPress={() => select('delete')} />
    </BottomSheet>
  );
}
