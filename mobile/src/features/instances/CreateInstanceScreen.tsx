import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { useAppNavigation } from '@/navigation/useAppNavigation';
import { useTheme } from '@/design-system/theme';
import {
  Badge,
  Button,
  Card,
  Icon,
  Input,
  ListRow,
  LoadingState,
  ServiceAvatar,
  Screen,
  Switch,
  Text,
  resolveIconName,
} from '@/design-system/components';
import { ACCENT_SWATCHES } from '@/design-system/tokens/colors';
import { useCreateInstance, useServices, useSpaces } from '@/hooks/queries';
import { ApiError } from '@/services/api/errors';
import { haptics } from '@/services/haptics';
import { partitions } from '@/runtime/partition';
import type { RootStackParamList } from '@/navigation/types';
import type { Service } from '@/types/domain';

type Step = 'service' | 'identity' | 'space' | 'configure' | 'review';

const STEP_ORDER: Step[] = ['service', 'identity', 'space', 'configure', 'review'];

const ICON_CHOICES = [
  'globe', 'message-circle', 'camera', 'mail', 'briefcase', 'users',
  'play', 'music', 'hash', 'send', 'bookmark', 'credit-card',
] as const;

export function CreateInstanceScreen() {
  const theme = useTheme();
  const navigation = useAppNavigation();
  const route = useRoute<RouteProp<RootStackParamList, 'CreateInstance'>>();

  const servicesQuery = useServices();
  const spacesQuery = useSpaces();
  const createInstance = useCreateInstance();

  const [step, setStep] = useState<Step>('service');
  const [service, setService] = useState<Service | null>(null);
  const [customUrl, setCustomUrl] = useState('');
  const [label, setLabel] = useState('');
  const [accountLabel, setAccountLabel] = useState('');
  const [iconKey, setIconKey] = useState<string>('globe');
  const [accentColor, setAccentColor] = useState<string>(ACCENT_SWATCHES[0]);
  const [spaceId, setSpaceId] = useState<string | undefined>(route.params?.spaceId);
  const [isPrivate, setIsPrivate] = useState(false);
  const [requiresBiometric, setRequiresBiometric] = useState(false);
  const [clearOnExit, setClearOnExit] = useState(false);
  const [desktopMode, setDesktopMode] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isCustom = service?.slug === 'custom-web';
  const stepIndex = STEP_ORDER.indexOf(step);

  const canAdvance = useMemo(() => {
    switch (step) {
      case 'service':
        return service !== null && (!isCustom || customUrl.trim().length > 0);
      case 'identity':
        return label.trim().length > 0;
      default:
        return true;
    }
  }, [step, service, isCustom, customUrl, label]);

  const goNext = () => {
    haptics.selection();
    setError(null);
    if (step === 'review') return void submit();
    setStep(STEP_ORDER[Math.min(stepIndex + 1, STEP_ORDER.length - 1)]);
  };

  const goBack = () => {
    if (stepIndex === 0) return navigation.goBack();
    setStep(STEP_ORDER[stepIndex - 1]);
  };

  const submit = async () => {
    if (!service) return;
    setError(null);
    try {
      const created = await createInstance.mutateAsync({
        serviceId: isCustom ? undefined : service.id,
        customUrl: isCustom ? customUrl.trim() : undefined,
        label: label.trim(),
        accountLabel: accountLabel.trim() || undefined,
        iconKey,
        accentColor,
        spaceId,
        isPrivate,
        requiresBiometric,
        settings: { clearOnExit, desktopMode } as never,
      });

      // Ready the storage partition now so the first launch is instant.
      void partitions.prepare(created.partitionKey);

      haptics.success();
      navigation.goBack();
    } catch (caught) {
      haptics.error();
      setError(caught instanceof ApiError ? caught.userMessage : 'Could not create this instance.');
    }
  };

  return (
    <Screen padded={false} edges={['top', 'bottom']}>
      <View style={[styles.header, { padding: theme.spacing.base }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={stepIndex === 0 ? 'Close' : 'Back'}
          hitSlop={theme.hitSlop}
          onPress={goBack}>
          <Icon name={stepIndex === 0 ? 'close' : 'arrow-left'} size={22} color={theme.colors.text} />
        </Pressable>

        <View style={styles.progress}>
          {STEP_ORDER.map((item, index) => (
            <View
              key={item}
              style={[
                styles.progressDot,
                {
                  backgroundColor:
                    index <= stepIndex ? theme.colors.primary : theme.colors.border,
                  width: index === stepIndex ? 18 : 6,
                },
              ]}
            />
          ))}
        </View>

        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={{ padding: theme.spacing.base, paddingBottom: theme.spacing.xxxl }}
        keyboardShouldPersistTaps="handled">
        {step === 'service' ? (
          <ServiceStep
            services={servicesQuery.data?.services ?? []}
            loading={servicesQuery.isLoading}
            selected={service}
            customUrl={customUrl}
            onSelect={(picked) => {
              setService(picked);
              setIconKey(picked.iconKey);
              setAccentColor(picked.brandColor);
              if (!label) setLabel(picked.slug === 'custom-web' ? '' : 'Personal');
            }}
            onCustomUrlChange={setCustomUrl}
          />
        ) : null}

        {step === 'identity' ? (
          <View>
            <Text variant="title">Name this instance</Text>
            <Text variant="bodySmall" color="textSecondary" style={{ marginTop: 4 }}>
              Use whatever helps you tell it apart — Personal, Work, a client name.
            </Text>

            <Input
              label="Instance name"
              value={label}
              onChangeText={setLabel}
              placeholder="Work"
              maxLength={80}
              containerStyle={{ marginTop: theme.spacing.lg }}
            />

            <Input
              label="Account label (optional)"
              value={accountLabel}
              onChangeText={setAccountLabel}
              placeholder="priya@company.com"
              autoCapitalize="none"
              maxLength={80}
              hint="Just a note for you. MultiVault never stores a password for this account."
              containerStyle={{ marginTop: theme.spacing.base }}
            />

            <Text variant="label" color="textSecondary" style={{ marginTop: theme.spacing.lg }}>
              Icon
            </Text>
            <View style={styles.swatchGrid}>
              {ICON_CHOICES.map((choice) => (
                <Pressable
                  key={choice}
                  accessibilityRole="button"
                  accessibilityLabel={`Icon ${choice}`}
                  accessibilityState={{ selected: iconKey === choice }}
                  onPress={() => {
                    haptics.selection();
                    setIconKey(choice);
                  }}
                  style={[
                    styles.swatch,
                    {
                      borderRadius: theme.radius.md,
                      borderColor: iconKey === choice ? accentColor : theme.colors.border,
                      borderWidth: iconKey === choice ? 2 : StyleSheet.hairlineWidth,
                      backgroundColor: theme.colors.surface,
                    },
                  ]}>
                  <Icon name={resolveIconName(choice)} size={20} color={accentColor} />
                </Pressable>
              ))}
            </View>

            <Text variant="label" color="textSecondary" style={{ marginTop: theme.spacing.lg }}>
              Colour
            </Text>
            <View style={styles.swatchGrid}>
              {ACCENT_SWATCHES.map((swatch) => (
                <Pressable
                  key={swatch}
                  accessibilityRole="button"
                  accessibilityLabel={`Colour ${swatch}`}
                  accessibilityState={{ selected: accentColor === swatch }}
                  onPress={() => {
                    haptics.selection();
                    setAccentColor(swatch);
                  }}
                  style={[
                    styles.colorSwatch,
                    {
                      backgroundColor: swatch,
                      borderWidth: accentColor === swatch ? 3 : 0,
                      borderColor: theme.colors.surface,
                    },
                  ]}
                />
              ))}
            </View>
          </View>
        ) : null}

        {step === 'space' ? (
          <View>
            <Text variant="title">Where does it belong?</Text>
            <Text variant="bodySmall" color="textSecondary" style={{ marginTop: 4 }}>
              Spaces keep personal and work life apart on the dashboard.
            </Text>

            <View style={{ marginTop: theme.spacing.lg }}>
              {spacesQuery.data?.map((space) => (
                <Card
                  key={space.id}
                  onPress={() => {
                    haptics.selection();
                    setSpaceId(space.id);
                  }}
                  style={[
                    styles.spaceCard,
                    {
                      borderColor: spaceId === space.id ? space.color : theme.colors.border,
                      borderWidth: spaceId === space.id ? 2 : StyleSheet.hairlineWidth,
                      marginBottom: theme.spacing.sm,
                    },
                  ]}>
                  <ServiceAvatar iconKey={space.iconKey} color={space.color} size={36} />
                  <View style={{ marginLeft: theme.spacing.md, flex: 1 }}>
                    <Text variant="subheading">{space.name}</Text>
                    <Text variant="caption" color="textSecondary">
                      {space.instanceCount ?? 0} instance
                      {(space.instanceCount ?? 0) === 1 ? '' : 's'}
                    </Text>
                  </View>
                  {spaceId === space.id ? (
                    <Icon name="check-circle" size={20} color={space.color} />
                  ) : null}
                </Card>
              ))}
            </View>
          </View>
        ) : null}

        {step === 'configure' ? (
          <View>
            <Text variant="title">Privacy and behaviour</Text>
            <Text variant="bodySmall" color="textSecondary" style={{ marginTop: 4 }}>
              You can change any of this later.
            </Text>

            <Card padded={false} style={{ marginTop: theme.spacing.lg }}>
              <ListRow
                title="Require biometrics"
                subtitle="Ask for Face ID or a fingerprint before opening"
                icon="fingerprint"
                right={<Switch value={requiresBiometric} onValueChange={setRequiresBiometric} />}
              />
              <ListRow
                title="Mark as private"
                subtitle="Hide this instance from the main dashboard"
                icon="eye-off"
                right={<Switch value={isPrivate} onValueChange={setIsPrivate} />}
              />
              <ListRow
                title="Clear session on exit"
                subtitle="Wipe cookies and storage every time you close it"
                icon="refresh"
                right={<Switch value={clearOnExit} onValueChange={setClearOnExit} />}
              />
              <ListRow
                title="Desktop mode"
                subtitle="Request the desktop version of the site"
                icon="monitor"
                right={<Switch value={desktopMode} onValueChange={setDesktopMode} />}
              />
            </Card>
          </View>
        ) : null}

        {step === 'review' ? (
          <ReviewStep
            service={service}
            isCustom={isCustom}
            customUrl={customUrl}
            label={label}
            accountLabel={accountLabel}
            iconKey={iconKey}
            accentColor={accentColor}
            requiresBiometric={requiresBiometric}
            clearOnExit={clearOnExit}
          />
        ) : null}

        {error ? (
          <View
            style={[
              styles.error,
              {
                backgroundColor: theme.colors.dangerMuted,
                borderRadius: theme.radius.md,
                padding: theme.spacing.md,
                marginTop: theme.spacing.base,
              },
            ]}>
            <Icon name="alert-circle" size={16} color={theme.colors.danger} />
            <Text variant="bodySmall" color="danger" style={{ flex: 1, marginLeft: 8 }}>
              {error}
            </Text>
          </View>
        ) : null}
      </ScrollView>

      <View
        style={[
          styles.footer,
          {
            padding: theme.spacing.base,
            borderTopColor: theme.colors.border,
            backgroundColor: theme.colors.background,
          },
        ]}>
        <Button
          label={step === 'review' ? 'Create instance' : 'Continue'}
          size="lg"
          fullWidth
          disabled={!canAdvance}
          loading={createInstance.isPending}
          onPress={goNext}
        />
      </View>
    </Screen>
  );
}

/** Step 1 — pick a service, with its real capabilities stated up front. */
function ServiceStep({
  services,
  loading,
  selected,
  customUrl,
  onSelect,
  onCustomUrlChange,
}: {
  services: Service[];
  loading: boolean;
  selected: Service | null;
  customUrl: string;
  onSelect: (service: Service) => void;
  onCustomUrlChange: (url: string) => void;
}) {
  const theme = useTheme();
  if (loading) return <LoadingState label="Loading services" />;

  const isCustom = selected?.slug === 'custom-web';

  return (
    <View>
      <Text variant="title">Choose a service</Text>
      <Text variant="bodySmall" color="textSecondary" style={{ marginTop: 4 }}>
        Each card says exactly how far MultiVault can isolate that service.
      </Text>

      <View style={[styles.serviceGrid, { marginTop: theme.spacing.lg }]}>
        {services.map((item) => {
          const isSelected = selected?.id === item.id;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`${item.name}, ${item.badge.label}`}
              onPress={() => {
                haptics.selection();
                onSelect(item);
              }}
              style={[
                styles.serviceCell,
                {
                  backgroundColor: theme.colors.surface,
                  borderRadius: theme.radius.lg,
                  borderColor: isSelected ? item.brandColor : theme.colors.border,
                  borderWidth: isSelected ? 2 : StyleSheet.hairlineWidth,
                  padding: theme.spacing.md,
                },
              ]}>
              <ServiceAvatar iconKey={item.iconKey} color={item.brandColor} size={38} />
              <Text variant="label" numberOfLines={1} style={{ marginTop: theme.spacing.sm }}>
                {item.name}
              </Text>
              <Badge
                label={item.badge.label}
                tone={item.badge.tone === 'success' ? 'success' : item.badge.tone === 'warning' ? 'warning' : 'neutral'}
                style={{ marginTop: 6 }}
              />
            </Pressable>
          );
        })}
      </View>

      {/* The limitation note is shown BEFORE the user commits, never after. */}
      {selected?.limitationNote ? (
        <View
          style={[
            styles.limitation,
            {
              backgroundColor: theme.colors.warningMuted,
              borderRadius: theme.radius.md,
              padding: theme.spacing.md,
              marginTop: theme.spacing.base,
            },
          ]}>
          <Icon name="alert-triangle" size={16} color={theme.colors.warning} />
          <View style={{ flex: 1, marginLeft: theme.spacing.sm }}>
            <Text variant="label" color="warning">
              What to expect with {selected.name}
            </Text>
            <Text variant="caption" color="textSecondary" style={{ marginTop: 4 }}>
              {selected.limitationNote}
            </Text>
          </View>
        </View>
      ) : null}

      {isCustom ? (
        <Input
          label="Website address"
          value={customUrl}
          onChangeText={onCustomUrlChange}
          placeholder="https://app.example.com"
          autoCapitalize="none"
          keyboardType="url"
          autoCorrect={false}
          hint="Must start with https:// so your session is always encrypted."
          containerStyle={{ marginTop: theme.spacing.base }}
        />
      ) : null}
    </View>
  );
}

/** Step 5 — summary plus an honest statement of what this instance can and cannot do. */
function ReviewStep({
  service,
  isCustom,
  customUrl,
  label,
  accountLabel,
  iconKey,
  accentColor,
  requiresBiometric,
  clearOnExit,
}: {
  service: Service | null;
  isCustom: boolean;
  customUrl: string;
  label: string;
  accountLabel: string;
  iconKey: string;
  accentColor: string;
  requiresBiometric: boolean;
  clearOnExit: boolean;
}) {
  const theme = useTheme();
  const fullyIsolated = service?.isolationLevel === 'FULL';

  return (
    <View>
      <Text variant="title">Ready to create</Text>

      <Card style={{ marginTop: theme.spacing.lg, flexDirection: 'row', alignItems: 'center' }}>
        <ServiceAvatar iconKey={iconKey} color={accentColor} label={label} size={48} />
        <View style={{ marginLeft: theme.spacing.md, flex: 1 }}>
          <Text variant="heading" numberOfLines={1}>
            {label || 'Untitled'}
          </Text>
          <Text variant="caption" color="textSecondary" numberOfLines={1}>
            {isCustom ? customUrl : service?.name}
            {accountLabel ? ` · ${accountLabel}` : ''}
          </Text>
        </View>
      </Card>

      <Text variant="overline" color="textTertiary" style={{ marginTop: theme.spacing.xl }}>
        What this instance will do
      </Text>

      <Card style={{ marginTop: theme.spacing.sm }}>
        <Bullet
          icon="check-circle"
          tone="success"
          text={
            fullyIsolated
              ? 'Keeps its own cookies, storage and login — completely separate from your other instances.'
              : 'Keeps whatever session data this service allows to be isolated.'
          }
        />
        {requiresBiometric ? (
          <Bullet icon="fingerprint" tone="success" text="Asks for biometrics before it opens." />
        ) : null}
        {clearOnExit ? (
          <Bullet icon="refresh" tone="success" text="Wipes its local session every time you close it." />
        ) : null}
      </Card>

      <Text variant="overline" color="textTertiary" style={{ marginTop: theme.spacing.lg }}>
        What it will not do
      </Text>

      <Card style={{ marginTop: theme.spacing.sm }}>
        <Bullet
          icon="info"
          tone="neutral"
          text="MultiVault will never ask for your password to this service. You sign in yourself, on the service's own page."
        />
        <Bullet
          icon="info"
          tone="neutral"
          text="Your session stays on this device. It is only backed up if you turn on encrypted sync, and even then MultiVault cannot read it."
        />
        {service?.limitationNote ? (
          <Bullet icon="alert-triangle" tone="warning" text={service.limitationNote} />
        ) : null}
      </Card>
    </View>
  );
}

function Bullet({
  icon,
  tone,
  text,
}: {
  icon: 'check-circle' | 'info' | 'alert-triangle' | 'fingerprint' | 'refresh';
  tone: 'success' | 'neutral' | 'warning';
  text: string;
}) {
  const theme = useTheme();
  const color =
    tone === 'success'
      ? theme.colors.success
      : tone === 'warning'
        ? theme.colors.warning
        : theme.colors.textTertiary;

  return (
    <View style={[styles.bullet, { marginBottom: theme.spacing.sm }]}>
      <Icon name={icon} size={16} color={color} />
      <Text variant="caption" color="textSecondary" style={{ flex: 1, marginLeft: theme.spacing.sm }}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center' },
  headerSpacer: { width: 22 },
  progress: { flex: 1, flexDirection: 'row', justifyContent: 'center', gap: 5 },
  progressDot: { height: 6, borderRadius: 3 },
  serviceGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  serviceCell: { width: '31%', alignItems: 'center' },
  limitation: { flexDirection: 'row', alignItems: 'flex-start' },
  swatchGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  swatch: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  colorSwatch: { width: 40, height: 40, borderRadius: 20 },
  spaceCard: { flexDirection: 'row', alignItems: 'center' },
  bullet: { flexDirection: 'row', alignItems: 'flex-start' },
  error: { flexDirection: 'row', alignItems: 'flex-start' },
  footer: { borderTopWidth: StyleSheet.hairlineWidth },
});
