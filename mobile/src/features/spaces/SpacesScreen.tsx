import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useAppNavigation } from '@/navigation/useAppNavigation';
import { useTheme } from '@/design-system/theme';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Icon,
  Input,
  LoadingState,
  Screen,
  ServiceAvatar,
  Text,
  BottomSheet,
} from '@/design-system/components';
import { ACCENT_SWATCHES } from '@/design-system/tokens/colors';
import { useCreateSpace, useDeleteSpace, useSpaces, useUpdateSpace } from '@/hooks/queries';
import { useUiStore } from '@/stores/ui.store';
import { haptics } from '@/services/haptics';
import { ApiError } from '@/services/api/errors';
import type { Space } from '@/types/domain';

const SPACE_ICONS = ['user', 'briefcase', 'users', 'message-circle', 'credit-card', 'book-open', 'folder', 'star'];

export function SpacesScreen() {
  const theme = useTheme();
  const navigation = useAppNavigation();

  const { data: spaces, isLoading, isError, refetch, isRefetching } = useSpaces();
  const createSpace = useCreateSpace();
  const updateSpace = useUpdateSpace();
  const deleteSpace = useDeleteSpace();
  const setActiveSpace = useUiStore((state) => state.setActiveSpace);

  const [editing, setEditing] = useState<Space | 'new' | null>(null);
  const [name, setName] = useState('');
  const [iconKey, setIconKey] = useState('folder');
  const [color, setColor] = useState<string>(ACCENT_SWATCHES[0]);
  const [deleteTarget, setDeleteTarget] = useState<Space | null>(null);
  const [error, setError] = useState<string | null>(null);

  const openEditor = (space: Space | 'new') => {
    setError(null);
    if (space === 'new') {
      setName('');
      setIconKey('folder');
      setColor(ACCENT_SWATCHES[0]);
    } else {
      setName(space.name);
      setIconKey(space.iconKey);
      setColor(space.color);
    }
    setEditing(space);
  };

  const save = async () => {
    if (name.trim().length === 0) return;
    setError(null);
    try {
      if (editing === 'new') {
        await createSpace.mutateAsync({ name: name.trim(), iconKey, color });
      } else if (editing) {
        await updateSpace.mutateAsync({
          id: editing.id,
          patch: { name: name.trim(), iconKey, color },
        });
      }
      haptics.success();
      setEditing(null);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.userMessage : 'Could not save this space.');
    }
  };

  if (isLoading) return <LoadingState label="Loading spaces" />;

  if (isError) {
    return (
      <Screen>
        <EmptyState
          icon="alert-circle"
          title="Could not load spaces"
          actionLabel="Try again"
          onAction={() => void refetch()}
        />
      </Screen>
    );
  }

  return (
    <Screen scrollable refreshing={isRefetching} onRefresh={() => void refetch()}>
      <View style={[styles.header, { paddingTop: theme.spacing.sm }]}>
        <View style={styles.flex}>
          <Text variant="display">Spaces</Text>
          <Text variant="bodySmall" color="textSecondary" style={{ marginTop: 2 }}>
            Group your instances by context.
          </Text>
        </View>
        <Button
          label="New"
          size="sm"
          icon={<Icon name="plus" size={16} color={theme.colors.onPrimary} />}
          onPress={() => openEditor('new')}
        />
      </View>

      <View style={{ marginTop: theme.spacing.lg }}>
        {spaces?.map((space) => (
          <Card
            key={space.id}
            onPress={() => {
              setActiveSpace(space.id);
              navigation.navigate('Main', { screen: 'Vault' });
            }}
            onLongPress={() => openEditor(space)}
            style={[styles.spaceCard, { marginBottom: theme.spacing.sm }]}>
            <ServiceAvatar iconKey={space.iconKey} color={space.color} size={44} />

            <View style={{ marginLeft: theme.spacing.base, flex: 1 }}>
              <View style={styles.nameRow}>
                <Text variant="subheading" numberOfLines={1}>
                  {space.name}
                </Text>
                {space.isDefault ? (
                  <Text variant="caption" color="textTertiary" style={{ marginLeft: 6 }}>
                    Default
                  </Text>
                ) : null}
              </View>
              <Text variant="caption" color="textSecondary">
                {space.instanceCount ?? 0} instance{(space.instanceCount ?? 0) === 1 ? '' : 's'}
              </Text>
            </View>

            <Button
              label="Edit"
              variant="ghost"
              size="sm"
              onPress={() => openEditor(space)}
            />
          </Card>
        ))}
      </View>

      <BottomSheet
        visible={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'New space' : 'Edit space'}
        subtitle="Name it after a context — Work, a client, a side project.">
        <Input label="Name" value={name} onChangeText={setName} maxLength={60} autoFocus />

        <Text variant="label" color="textSecondary" style={{ marginTop: theme.spacing.lg }}>
          Icon
        </Text>
        <View style={styles.swatchRow}>
          {SPACE_ICONS.map((choice) => (
            <Card
              key={choice}
              onPress={() => setIconKey(choice)}
              padded={false}
              style={[
                styles.iconSwatch,
                {
                  borderColor: iconKey === choice ? color : theme.colors.border,
                  borderWidth: iconKey === choice ? 2 : StyleSheet.hairlineWidth,
                },
              ]}>
              <Icon name={choice as never} size={20} color={color} />
            </Card>
          ))}
        </View>

        <Text variant="label" color="textSecondary" style={{ marginTop: theme.spacing.lg }}>
          Colour
        </Text>
        <View style={styles.swatchRow}>
          {ACCENT_SWATCHES.map((swatch) => (
            <Card
              key={swatch}
              onPress={() => setColor(swatch)}
              padded={false}
              style={[
                styles.colorSwatch,
                {
                  backgroundColor: swatch,
                  borderWidth: color === swatch ? 3 : 0,
                  borderColor: theme.colors.surface,
                },
              ]}
            />
          ))}
        </View>

        {error ? (
          <Text variant="caption" color="danger" style={{ marginTop: theme.spacing.md }}>
            {error}
          </Text>
        ) : null}

        <Button
          label={editing === 'new' ? 'Create space' : 'Save changes'}
          size="lg"
          fullWidth
          disabled={name.trim().length === 0}
          loading={createSpace.isPending || updateSpace.isPending}
          onPress={() => void save()}
          style={{ marginTop: theme.spacing.lg }}
        />

        {editing !== 'new' && editing && !editing.isDefault ? (
          <Button
            label="Delete space"
            variant="ghost"
            fullWidth
            onPress={() => {
              const target = editing;
              setEditing(null);
              setTimeout(() => setDeleteTarget(target), 180);
            }}
            style={{ marginTop: theme.spacing.xs }}
          />
        ) : null}
      </BottomSheet>

      <ConfirmDialog
        visible={deleteTarget !== null}
        icon="trash"
        destructive
        title={`Delete “${deleteTarget?.name}”?`}
        message="Its instances are moved to your default space — nothing is lost."
        details={[
          `${deleteTarget?.instanceCount ?? 0} instance${
            (deleteTarget?.instanceCount ?? 0) === 1 ? '' : 's'
          } will move to your default space`,
          'No session data or sign-ins are affected',
        ]}
        confirmLabel="Delete space"
        loading={deleteSpace.isPending}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteSpace.mutateAsync({ id: deleteTarget.id });
          setDeleteTarget(null);
          haptics.success();
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-end' },
  flex: { flex: 1 },
  spaceCard: { flexDirection: 'row', alignItems: 'center' },
  nameRow: { flexDirection: 'row', alignItems: 'center' },
  swatchRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  iconSwatch: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  colorSwatch: { width: 40, height: 40, borderRadius: 20 },
});
