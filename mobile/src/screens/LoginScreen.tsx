import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing } from '../theme';
import { useApp } from '../context/AppContext';

interface LoginScreenProps {
  onChangeServer: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onChangeServer }) => {
  const { serverUrl, usePocketBase, setUsePocketBase, signIn } = useApp();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async () => {
    if (!username.trim() || !password) {
      setError('Enter username and password.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await signIn(username.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.brand}>
        <View style={styles.logoBox}>
          <Ionicons name="cloud-outline" size={28} color={colors.gold} />
        </View>
        <Text style={styles.brandTitle}>Gallery</Text>
        <Text style={styles.brandSub}>{serverUrl}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Username</Text>
        <TextInput
          value={username}
          onChangeText={setUsername}
          placeholder="admin"
          placeholderTextColor={colors.textDim}
          autoCapitalize="none"
          style={styles.input}
        />

        <Text style={[styles.label, { marginTop: spacing.md }]}>Password</Text>
        <TextInput
          value={password}
          onChangeText={setPassword}
          placeholder="••••••••"
          placeholderTextColor={colors.textDim}
          secureTextEntry
          style={styles.input}
        />

        <View style={styles.pbRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.pbLabel}>PocketBase Multi-User Auth</Text>
            <Text style={styles.pbHint}>Optional sync via /pb/</Text>
          </View>
          <Switch
            value={usePocketBase}
            onValueChange={(v) => void setUsePocketBase(v)}
            trackColor={{ false: colors.border, true: colors.goldHover }}
            thumbColor={usePocketBase ? colors.gold : '#cbd5e1'}
          />
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable
          onPress={handleLogin}
          disabled={loading}
          style={({ pressed }) => [styles.btn, (pressed || loading) && { opacity: 0.85 }]}
        >
          {loading ? (
            <ActivityIndicator color={colors.bg} />
          ) : (
            <Text style={styles.btnText}>Sign in</Text>
          )}
        </Pressable>

        <Pressable onPress={onChangeServer} style={styles.changeBtn}>
          <Text style={styles.changeText}>Change Server URL</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
    justifyContent: 'center',
    padding: spacing.xl,
  },
  brand: {
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  logoBox: {
    width: 56,
    height: 56,
    borderRadius: radius.lg,
    backgroundColor: colors.goldMuted,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  brandTitle: {
    fontSize: 26,
    fontWeight: '700',
    color: colors.text,
  },
  brandSub: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
    marginBottom: 6,
  },
  input: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    color: colors.text,
    fontSize: 14,
  },
  pbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.lg,
    marginBottom: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  pbLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
  },
  pbHint: {
    fontSize: 11,
    color: colors.textDim,
  },
  error: {
    color: colors.danger,
    fontSize: 12,
    marginBottom: spacing.md,
  },
  btn: {
    backgroundColor: colors.gold,
    borderRadius: radius.md,
    paddingVertical: 13,
    alignItems: 'center',
  },
  btnText: {
    color: colors.bg,
    fontWeight: '700',
    fontSize: 14,
  },
  changeBtn: {
    marginTop: spacing.md,
    alignItems: 'center',
    paddingVertical: 6,
  },
  changeText: {
    color: colors.gold,
    fontSize: 12,
    fontWeight: '600',
  },
});
