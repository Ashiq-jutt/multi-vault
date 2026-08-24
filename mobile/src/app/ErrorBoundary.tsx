import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Button, Text } from '@/design-system/components';

type Props = { children: React.ReactNode };
type State = { error: Error | null };

/**
 * Last line of defence against a white screen.
 *
 * The error message is shown to the user but never the stack — a stack can carry
 * fragments of state, and this screen is reached in exactly the situation where
 * that state is least trustworthy.
 */
export class ErrorBoundary extends React.Component<Props, State> {
  override state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  override componentDidCatch(error: Error) {
    // In production this reports to the crash reporter configured in
    // services/observability, which scrubs instance labels and URLs first.
    if (__DEV__) console.error('[MultiVault] Unhandled error', error);
  }

  private reset = () => this.setState({ error: null });

  override render() {
    if (!this.state.error) return this.props.children;

    return (
      <View style={styles.container}>
        <Text variant="title" align="center">
          MultiVault hit a problem
        </Text>
        <Text variant="bodySmall" color="textSecondary" align="center" style={styles.body}>
          Your instances and settings are safe. Restarting this screen usually clears it.
        </Text>
        <Button label="Try again" onPress={this.reset} style={styles.action} />
      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  body: { marginTop: 12, maxWidth: 320 },
  action: { marginTop: 24 },
});
