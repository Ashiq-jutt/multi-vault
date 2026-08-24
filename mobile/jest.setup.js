/* eslint-env jest */

// Native modules that have no JS implementation in the test environment.
jest.mock('react-native-mmkv', () => {
  const store = new Map();
  return {
    MMKV: jest.fn().mockImplementation(() => ({
      set: (k, v) => store.set(k, v),
      getString: (k) => store.get(k),
      getBoolean: (k) => store.get(k),
      getNumber: (k) => store.get(k),
      delete: (k) => store.delete(k),
      clearAll: () => store.clear(),
      getAllKeys: () => [...store.keys()],
      contains: (k) => store.has(k),
    })),
  };
});

jest.mock('react-native-keychain', () => ({
  setGenericPassword: jest.fn().mockResolvedValue(true),
  getGenericPassword: jest.fn().mockResolvedValue(false),
  resetGenericPassword: jest.fn().mockResolvedValue(true),
  getSupportedBiometryType: jest.fn().mockResolvedValue('FaceID'),
  ACCESSIBLE: { WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WhenUnlockedThisDeviceOnly' },
  ACCESS_CONTROL: { BIOMETRY_CURRENT_SET: 'BiometryCurrentSet' },
  SECURITY_LEVEL: { SECURE_HARDWARE: 'SECURE_HARDWARE' },
  STORAGE_TYPE: { AES_GCM: 'AES_GCM', RSA: 'RSA' },
}));

jest.mock('react-native-device-info', () => ({
  getUniqueId: jest.fn().mockResolvedValue('test-installation-id'),
  getDeviceName: jest.fn().mockResolvedValue('Test Device'),
  getModel: jest.fn().mockReturnValue('TestModel'),
  getSystemVersion: jest.fn().mockReturnValue('18.0'),
  getVersion: jest.fn().mockReturnValue('1.0.0'),
  isEmulator: jest.fn().mockResolvedValue(true),
}));

jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));
