import React from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing } from '../theme';
import { useApp } from '../context/AppContext';
import { formatBytes } from '../lib/format';

interface SettingsScreenProps {
  onChangeServer: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({ onChangeServer }) => {
  const { serverUrl, session, connected, usage, usePocketBase, setUsePocketBase, signOut } =
    useApp();

  const usedPercent = Math.min(100, Math.max(0, (usage.used / Math.max(usage.total, 1)) * 100));

  return (
    <ScrollView style={styles.root} contentContainerStyle={{ padding: spacing.lg, gap: 16 }}>
      <Text style={styles.title}>Settings</Text>

      {/* Storage Card */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.cardTitle}>Storage Mount</Text>
          <Text style={styles.mono}>/mnt/storage/cloud</Text>
        </View>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${Math.max(usedPercent, usage.used > 0 ? 2 : 0)}%` }]} />
        </View>
        <Text style={styles.meta}>
          {formatBytes(usage.used)} used of {formatBytes(usage.total)}
        </Text>
      </View>

      {/* Server Card */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.cardTitle}>Server Connection</Text>
          <Text style={[styles.badge, { color: connected ? colors.success : colors.danger }]}>
            {connected ? 'Online' : 'Offline'}
          </Text>
        </View>
        <Text style={styles.url}>{serverUrl}</Text>
        <Pressable onPress={onChangeServer} style={styles.outlineBtn}>
          <Ionicons name="server-outline" size={16} color={colors.gold} />
          <Text style={styles.outlineText}>Change Server URL</Text>
        </Pressable>
      </View>

      {/* PocketBase Card */}
      <View style={[styles.card, styles.rowBetween]}>
        <View style={{ flex: 1, marginRight: 12 }}>
          <Text style={styles.cardTitle}>PocketBase Sync</Text>
          <Text style={styles.meta}>Optional multi-user auth via /pb/</Text>
        </View>
        <Switch
          value={usePocketBase}
          onValueChange={(v) => void setUsePocketBase(v)}
          trackColor={{ false: colors.border, true: colors.goldHover }}
          thumbColor={usePocketBase ? colors.gold : '#cbd5e1'}
        />
      </View>

      {/* Account Card */}
      <View style={[styles.card, styles.rowBetween]}>
        <View>
          <Text style={styles.cardTitle}>{session?.username}</Text>
          <Text style={styles.meta}>Provider: {session?.provider}</Text>
        </View>
        <Pressable onPress={() => void signOut()} style={styles.logoutBtn}>
          <Text style={styles.logoutText}>Sign out</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  title: { fontSize: 22, fontWeight: '700', color: colors.text },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { color: colors.text, fontSize: 14, fontWeight: '700' },
  mono: { color: colors.textDim, fontSize: 11 },
  track: {
    height: 8,
    backgroundColor: colors.bg,
    borderRadius: 4,
    overflow: 'hidden',
    marginVertical: 10,
  },
  fill: { height: '100%', backgroundColor: colors.gold },
  meta: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  badge: { fontSize: 12, fontWeight: '700' },
  url: { color: colors.textMuted, fontSize: 12, marginTop: 6, marginBottom: 12 },
  outlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    backgroundColor: colors.goldMuted,
    paddingVertical: 10,
  },
  outlineText: { color: colors.gold, fontSize: 13, fontWeight: '600' },
  logoutBtn: {
    backgroundColor: colors.dangerMuted,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  logoutText: { color: colors.danger, fontSize: 12, fontWeight: '700' },
});
