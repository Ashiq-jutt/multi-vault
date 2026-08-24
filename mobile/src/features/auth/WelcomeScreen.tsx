import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '@/design-system/theme';
import { Button, Icon, Screen, Text } from '@/design-system/components';

export function WelcomeScreen() {
  const theme = useTheme();
  const navigation = useNavigation();

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={styles.hero}>
        <View
          style={[
            styles.badge,
            { backgroundColor: theme.colors.primaryMuted, borderRadius: theme.radius.xxl },
          ]}>
          <Icon name="vault" size={44} color={theme.colors.primary} />
        </View>

        <Text variant="displayLarge" align="center" style={{ marginTop: theme.spacing.xl }}>
          MultiVault
        </Text>
        <Text
          variant="body"
          color="textSecondary"
          align="center"
          style={{ marginTop: theme.spacing.sm, maxWidth: 320 }}>
          Every account you use, kept separate and one tap away.
        </Text>
      </View>

      <View style={styles.actions}>
        <Button
          label="Create an account"
          size="lg"
          fullWidth
          onPress={() => navigation.navigate('SignUp' as never)}
        />
        <Button
          label="I already have an account"
          variant="ghost"
          size="lg"
          fullWidth
          onPress={() => navigation.navigate('SignIn' as never)}
          style={{ marginTop: theme.spacing.sm }}
        />

        <Text
          variant="caption"
          color="textTertiary"
          align="center"
          style={{ marginTop: theme.spacing.lg }}>
          MultiVault never asks for passwords to other services. You sign in to each
          account yourself, inside its own isolated session.
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  badge: { width: 104, height: 104, alignItems: 'center', justifyContent: 'center' },
  actions: { paddingBottom: 24 },
});
