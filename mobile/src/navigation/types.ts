import type { NavigatorScreenParams } from '@react-navigation/native';

export type AuthStackParamList = {
  Welcome: undefined;
  SignIn: undefined;
  SignUp: undefined;
  MfaChallenge: undefined;
  ForgotPassword: undefined;
};

export type MainTabParamList = {
  Vault: undefined;
  Spaces: undefined;
  Activity: undefined;
  Settings: undefined;
};

export type RootStackParamList = {
  Onboarding: undefined;
  Auth: NavigatorScreenParams<AuthStackParamList>;
  Main: NavigatorScreenParams<MainTabParamList>;

  // Instance lifecycle
  CreateInstance: { serviceId?: string; spaceId?: string } | undefined;
  InstanceRuntime: { instanceId: string };
  InstanceSettings: { instanceId: string };

  // Spaces
  SpaceDetail: { spaceId: string };

  // Search
  Search: undefined;

  // Security
  SecurityCenter: undefined;
  AppLockSetup: undefined;
  MfaSetup: undefined;
  RecoveryCodes: { codes: string[] };
  ChangePassword: undefined;
  VaultSetup: undefined;

  // Devices & sessions
  Devices: undefined;
  DeviceDetail: { deviceId: string };
  Sessions: undefined;

  // Sharing
  Sharing: undefined;
  CreateShare: { instanceId: string };
  RedeemShare: { token?: string } | undefined;

  // Data
  BackupRestore: undefined;
  SyncSettings: undefined;
  StorageSettings: undefined;

  // Account
  Profile: undefined;
  NotificationSettings: undefined;
  Appearance: undefined;
  Subscription: undefined;
  Privacy: undefined;
  About: undefined;
  Help: undefined;
};

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
