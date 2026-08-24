import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from './types';

/**
 * Typed navigation hook.
 *
 * Using the bare `useNavigation()` collapses every param to `never`, which forces
 * `as never` casts at each call site and throws away the safety the param list
 * exists to give.
 */
export type AppNavigation = NativeStackNavigationProp<RootStackParamList>;

export function useAppNavigation(): AppNavigation {
  return useNavigation<AppNavigation>();
}
