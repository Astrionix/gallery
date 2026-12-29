import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing } from '../theme';
import { useApp } from '../context/AppContext';
import { normalizeBaseUrl } from '../lib/format';

interface ServerSetupScreenProps {
  onConfigured?: () => void;
}

export const ServerSetupScreen: React.FC<ServerSetupScreenProps> = ({ onConfigured }) => {
  const { serverUrl, setServerUrl, checkConnection } = useApp();
  const [input, setInput] = useState(
    serverUrl || process.env.EXPO_PUBLIC_DEFAULT_SERVER_URL || 'http://100.122.101.113'
  );
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState('');

  const handleVerifyAndSave = async () => {
    const clean = normalizeBaseUrl(input);
    if (!/^https?:\/\//i.test(clean)) {
      setError('Enter a valid URL starting with http:// or https://');
      return;
    }
    setError('');
    setTesting(true);
    const ok = await checkConnection(clean);
    setTesting(false);
    if (!ok) {
      setError('Could not reach /api/resources/. Verify Tailscale or Cloudflare Tunnel URL.');
      return;
    }
    await setServerUrl(clean);
    onConfigured?.();
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.card}>
        <View style={styles.iconBox}>
          <Ionicons name="server-outline" size={28} color={colors.gold} />
        </View>
        <Text style={styles.title}>Connect to Gallery Server</Text>
        <Text style={styles.subtitle}>
          Enter your Tailscale IP or Cloudflare Tunnel URL to verify the connection before signing in.
        </Text>

        <Text style={styles.label}>Server Base URL</Text>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder="http://100.122.101.113"
          placeholderTextColor={colors.textDim}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          style={styles.input}
        />

        <View style={styles.presets}>
          <Pressable
            onPress={() => setInput('http://100.122.101.113')}
            style={styles.presetChip}
          >
            <Text style={styles.presetText}>Tailscale IP</Text>
          </Pressable>
          <Pressable
            onPress={() => setInput('https://')}
            style={styles.presetChip}
          >
            <Text style={styles.presetText}>Cloudflare HTTPS</Text>
          </Pressable>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable
          onPress={handleVerifyAndSave}
          disabled={testing}
          style={({ pressed }) => [styles.button, (pressed || testing) && { opacity: 0.85 }]}
        >
          {testing ? (
            <ActivityIndicator color={colors.bg} />
          ) : (
            <Text style={styles.buttonText}>Verify &amp; Continue</Text>
          )}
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
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
  },
  iconBox: {
    width: 52,
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.goldMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.textMuted,
    marginBottom: spacing.xl,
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
  presets: {
    flexDirection: 'row',
    gap: 8,
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
  },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.full,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  presetText: {
    fontSize: 11,
    color: colors.textMuted,
  },
  error: {
    color: colors.danger,
    fontSize: 12,
    marginBottom: spacing.md,
  },
  button: {
    backgroundColor: colors.gold,
    borderRadius: radius.md,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    color: colors.bg,
    fontWeight: '700',
    fontSize: 14,
  },
});
