import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useAppNavigation } from '@/navigation/useAppNavigation';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/design-system/theme';
import {
  Badge,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Icon,
  InstanceCardSkeleton,
  Screen,
  SegmentedControl,
  Text,
} from '@/design-system/components';
import { useInstances, useSpaces, useUpdateInstance, useDeleteInstance, useArchiveInstance, useRecordLaunch } from '@/hooks/queries';
import { useUiStore } from '@/stores/ui.store';
import { useOutboxStore } from '@/stores/outbox.store';
import { useIsOnline } from '@/services/device/connectivity';
import { useAuthStore } from '@/stores/auth.store';
import { haptics } from '@/services/haptics';
import { InstanceCard } from './components/InstanceCard';
import { SpaceRail } from './components/SpaceRail';
import { InstanceActionSheet, type InstanceAction } from './components/InstanceActionSheet';
import { QuickSwitchSheet } from './components/QuickSwitchSheet';
import type { AppInstance, DeletionDisclosure } from '@/types/domain';

export function DashboardScreen() {
  const theme = useTheme();
  const navigation = useAppNavigation();
  const insets = useSafeAreaInsets();
  const isOnline = useIsOnline();

  const user = useAuthStore((state) => state.user);
  const { viewMode, setViewMode, sort, setSort, activeSpaceId, setActiveSpace } = useUiStore();
  const pendingCount = useOutboxStore((state) => state.items.length);

  const [actionTarget, setActionTarget] = useState<AppInstance | null>(null);
  const [quickSwitchOpen, setQuickSwitchOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AppInstance | null>(null);
  const [deletionDetails, setDeletionDetails] = useState<DeletionDisclosure | null>(null);

  const query = useMemo(
    () => ({ spaceId: activeSpaceId ?? undefined, sort, limit: 100 }),
    [activeSpaceId, sort],
  );

  const instancesQuery = useInstances(query);
  const spacesQuery = useSpaces();
  const updateInstance = useUpdateInstance();
  const deleteInstance = useDeleteInstance();
  const archiveInstance = useArchiveInstance();
  const recordLaunch = useRecordLaunch();

  const instances = instancesQuery.data?.items ?? [];
  const spaces = spacesQuery.data ?? [];
  const totalCount = spaces.reduce((sum, space) => sum + (space.instanceCount ?? 0), 0);

  const launch = useCallback(
    (instance: AppInstance) => {
      haptics.impactLight();
      recordLaunch(instance.id);
      navigation.navigate('InstanceRuntime', { instanceId: instance.id });
    },
    [navigation, recordLaunch],
  );

  const handleAction = useCallback(
    (action: InstanceAction) => {
      const instance = actionTarget;
      if (!instance) return;

      switch (action) {
        case 'launch':
          return launch(instance);
        case 'favorite':
          return void updateInstance.mutate({
            id: instance.id,
            patch: { isFavorite: !instance.isFavorite },
          });
        case 'lock':
          return void updateInstance.mutate({
            id: instance.id,
            patch: { requiresBiometric: !instance.requiresBiometric },
          });
        case 'hide':
          return void updateInstance.mutate({
            id: instance.id,
            patch: { isHidden: !instance.isHidden },
          });
        case 'archive':
          return void archiveInstance.mutate({ id: instance.id, archived: !instance.isArchived });
        case 'delete':
          return setDeleteTarget(instance);
        case 'settings':
        case 'rename':
        case 'icon':
        case 'move':
          return navigation.navigate('InstanceSettings', { instanceId: instance.id });
        default:
          return;
      }
    },
    [actionTarget, launch, updateInstance, archiveInstance, navigation],
  );

  const confirmDelete = useCallback(async () => {
    if (!deleteTarget) return;
    const result = await deleteInstance.mutateAsync(deleteTarget.id);
    // Show the API's own disclosure rather than a locally-invented promise about
    // what was erased.
    setDeletionDetails(result.dataRemoved);
    setDeleteTarget(null);
    haptics.success();
  }, [deleteTarget, deleteInstance]);

  const header = (
    <View style={{ paddingTop: theme.spacing.sm }}>
      <View style={styles.titleRow}>
        <View style={styles.flex}>
          <Text variant="caption" color="textSecondary">
            {greeting()}
          </Text>
          <Text variant="display" numberOfLines={1}>
            {user?.displayName?.split(' ')[0] ?? 'Your vault'}
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Search"
          hitSlop={theme.hitSlop}
          onPress={() => navigation.navigate('Search')}
          style={[styles.iconButton, { backgroundColor: theme.colors.surface }]}>
          <Icon name="search" size={20} color={theme.colors.text} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Quick switch between accounts"
          hitSlop={theme.hitSlop}
          onPress={() => {
            haptics.impactLight();
            setQuickSwitchOpen(true);
          }}
          style={[
            styles.iconButton,
            { backgroundColor: theme.colors.surface, marginLeft: theme.spacing.sm },
          ]}>
          <Icon name="zap" size={20} color={theme.colors.primary} />
        </Pressable>
      </View>

      {!isOnline || pendingCount > 0 ? (
        <View
          style={[
            styles.offlineBanner,
            {
              backgroundColor: isOnline ? theme.colors.infoMuted : theme.colors.warningMuted,
              borderRadius: theme.radius.md,
              padding: theme.spacing.md,
              marginTop: theme.spacing.md,
            },
          ]}>
          <Icon
            name={isOnline ? 'cloud' : 'wifi-off'}
            size={16}
            color={isOnline ? theme.colors.info : theme.colors.warning}
          />
          <Text
            variant="caption"
            color={isOnline ? 'info' : 'warning'}
            style={{ flex: 1, marginLeft: 8 }}>
            {isOnline
              ? `Syncing ${pendingCount} pending change${pendingCount === 1 ? '' : 's'}…`
              : 'Offline — your instances still open. Changes sync when you reconnect.'}
          </Text>
        </View>
      ) : null}

      <View style={{ marginTop: theme.spacing.base }}>
        <SpaceRail
          spaces={spaces}
          activeSpaceId={activeSpaceId}
          totalCount={totalCount}
          onSelect={setActiveSpace}
        />
      </View>

      <View style={[styles.controls, { marginTop: theme.spacing.base }]}>
        <SegmentedControl
          options={[
            { value: 'manual', label: 'Custom' },
            { value: 'recent', label: 'Recent' },
            { value: 'name', label: 'A–Z' },
          ]}
          value={sort}
          onChange={setSort}
          style={styles.flex}
        />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Switch to ${viewMode === 'grid' ? 'list' : 'grid'} view`}
          onPress={() => setViewMode(viewMode === 'grid' ? 'list' : 'grid')}
          style={[
            styles.iconButton,
            { backgroundColor: theme.colors.surface, marginLeft: theme.spacing.sm },
          ]}>
          <Icon name={viewMode === 'grid' ? 'list' : 'grid'} size={18} color={theme.colors.text} />
        </Pressable>
      </View>
    </View>
  );

  if (instancesQuery.isError) {
    return (
      <Screen>
        {header}
        <ErrorState
          description={
            isOnline
              ? 'We could not load your instances. Please try again.'
              : 'You are offline and no cached instances are available yet.'
          }
          onAction={() => void instancesQuery.refetch()}
        />
      </Screen>
    );
  }

  return (
    <Screen padded={false}>
      <View style={{ paddingHorizontal: theme.spacing.base }}>{header}</View>

      {instancesQuery.isLoading ? (
        <View style={[styles.skeletonGrid, { padding: theme.spacing.base }]}>
          {Array.from({ length: 6 }).map((_, index) => (
            <View key={index} style={styles.skeletonCell}>
              <InstanceCardSkeleton />
            </View>
          ))}
        </View>
      ) : instances.length === 0 ? (
        <EmptyState
          icon="vault"
          title={activeSpaceId ? 'Nothing in this space yet' : 'Your vault is empty'}
          description={
            activeSpaceId
              ? 'Create an instance here, or move an existing one into this space.'
              : 'Add your first account — a WhatsApp workspace, a second Instagram, a work Gmail. Each one stays completely separate.'
          }
          actionLabel="Create your first instance"
          onAction={() => navigation.navigate('CreateInstance')}
        />
      ) : (
        <FlashList
          key={viewMode}
          data={instances}
          keyExtractor={(item) => item.id}
          numColumns={viewMode === 'grid' ? 2 : 1}
          estimatedItemSize={viewMode === 'grid' ? 160 : 84}
          contentContainerStyle={{
            paddingHorizontal: theme.spacing.base,
            paddingBottom: insets.bottom + 96,
          }}
          refreshControl={
            <RefreshControl
              refreshing={instancesQuery.isRefetching}
              onRefresh={() => {
                void instancesQuery.refetch();
                void spacesQuery.refetch();
              }}
              tintColor={theme.colors.primary}
            />
          }
          renderItem={({ item }) => (
            <View
              style={
                viewMode === 'grid'
                  ? { flex: 1, padding: theme.spacing.xs }
                  : { paddingVertical: theme.spacing.xs }
              }>
              <InstanceCard
                instance={item}
                layout={viewMode}
                onPress={() => launch(item)}
                onLongPress={() => setActionTarget(item)}
                onToggleFavorite={() =>
                  updateInstance.mutate({ id: item.id, patch: { isFavorite: !item.isFavorite } })
                }
              />
            </View>
          )}
        />
      )}

      <InstanceActionSheet
        instance={actionTarget}
        visible={actionTarget !== null}
        onClose={() => setActionTarget(null)}
        onAction={handleAction}
      />

      <QuickSwitchSheet
        visible={quickSwitchOpen}
        onClose={() => setQuickSwitchOpen(false)}
        onSelect={launch}
      />

      <ConfirmDialog
        visible={deleteTarget !== null}
        icon="trash"
        destructive
        title={`Delete “${deleteTarget?.label}”?`}
        message="This removes the instance and its local session data from this device."
        details={[
          'Cookies, storage and cache for this instance are erased on this device',
          'Its configuration is removed from your MultiVault account',
          'Your account with the service itself is not affected or closed',
        ]}
        confirmLabel="Delete"
        loading={deleteInstance.isPending}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* Post-deletion disclosure: states plainly what MultiVault did and did not
          control, instead of implying a complete erasure. */}
      <ConfirmDialog
        visible={deletionDetails !== null}
        icon="info"
        title="Instance deleted"
        message={deletionDetails?.notRemoved ?? ''}
        details={[
          ...(deletionDetails?.onThisDevice.map((item) => `Removed here: ${item}`) ?? []),
          ...(deletionDetails?.onMultiVaultServers.map((item) => `Removed from MultiVault: ${item}`) ?? []),
        ]}
        confirmLabel="Got it"
        cancelLabel="Close"
        onConfirm={() => setDeletionDetails(null)}
        onCancel={() => setDeletionDetails(null)}
      />
    </Screen>
  );
}

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 5) return 'Good night';
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  iconButton: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  controls: { flexDirection: 'row', alignItems: 'center' },
  offlineBanner: { flexDirection: 'row', alignItems: 'center' },
  skeletonGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  skeletonCell: { width: '50%', padding: 4 },
});
