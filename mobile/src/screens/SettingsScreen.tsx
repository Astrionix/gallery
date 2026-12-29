import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing } from '../theme';
import { useApp } from '../context/AppContext';
import { formatBytes } from '../lib/format';

interface SettingsScreenProps {
  onChangeServer: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({ onChangeServer }) => {
  const {
    serverUrl,
    session,
    connected,
    usage,
    wifiOnly,
    autoBackup,
    usePocketBase,
    setWifiOnly,
    setAutoBackup,
    setUsePocketBase,
    signOut,
  } = useApp();
  const [showAdvanced, setShowAdvanced] = useState(false);

  const usedPercent = Math.min(100, Math.max(0, (usage.used / Math.max(usage.total, 1)) * 100));
  const initial = (session?.username || 'U').charAt(0).toUpperCase();

  return (
    <ScrollView style={styles.root} contentContainerStyle={{ padding: spacing.lg, gap: 14 }}>
      <Text style={styles.title}>Settings</Text>

      {/* Account */}
      <View style={[styles.card, styles.rowBetween]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initial}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle} numberOfLines={1}>
              {session?.username}
            </Text>
            <Text style={[styles.meta, { color: connected ? colors.success : colors.danger }]}>
              {connected ? 'Synced & online' : 'Offline'}
            </Text>
          </View>
        </View>
        <Pressable onPress={() => void signOut()} style={styles.logoutBtn}>
          <Text style={styles.logoutText}>Sign out</Text>
        </Pressable>
      </View>

      {/* Storage */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.cardTitle}>Storage</Text>
          <Text style={styles.meta}>
            {formatBytes(Math.max(0, usage.total - usage.used))} free
          </Text>
        </View>
        <View style={styles.track}>
          <View
            style={[styles.fill, { width: `${Math.max(usedPercent, usage.used > 0 ? 2 : 0)}%` }]}
          />
        </View>
        <Text style={styles.meta}>
          {formatBytes(usage.used)} of {formatBytes(usage.total)} used
        </Text>
      </View>

      {/* Preferences */}
      <View style={styles.card}>
        <View style={[styles.rowBetween, styles.prefRow]}>
          <View style={{ flex: 1, marginRight: 12 }}>
            <Text style={styles.cardTitle}>Auto backup</Text>
            <Text style={styles.meta}>Automatically back up new photos</Text>
          </View>
          <Switch
            value={autoBackup}
            onValueChange={setAutoBackup}
            trackColor={{ false: colors.border, true: colors.goldHover }}
            thumbColor={autoBackup ? colors.gold : '#cbd5e1'}
          />
        </View>

        <View style={[styles.rowBetween, styles.prefRow, styles.divider]}>
          <View style={{ flex: 1, marginRight: 12 }}>
            <Text style={styles.cardTitle}>Wi-Fi only backup</Text>
            <Text style={styles.meta}>Save mobile data while syncing</Text>
          </View>
          <Switch
            value={wifiOnly}
            onValueChange={setWifiOnly}
            trackColor={{ false: colors.border, true: colors.goldHover }}
            thumbColor={wifiOnly ? colors.gold : '#cbd5e1'}
          />
        </View>

        <View style={[styles.rowBetween, styles.prefRow, styles.divider]}>
          <View style={{ flex: 1, marginRight: 12 }}>
            <Text style={styles.cardTitle}>Cloud account sync</Text>
            <Text style={styles.meta}>Sync albums &amp; favorites across devices</Text>
          </View>
          <Switch
            value={usePocketBase}
            onValueChange={(v) => void setUsePocketBase(v)}
            trackColor={{ false: colors.border, true: colors.goldHover }}
            thumbColor={usePocketBase ? colors.gold : '#cbd5e1'}
          />
        </View>
      </View>

      {/* Collapsible Connection */}
      <View style={styles.card}>
        <Pressable
          onPress={() => setShowAdvanced((v) => !v)}
          style={styles.rowBetween}
        >
          <Text style={styles.cardTitle}>Connection</Text>
          <Ionicons
            name={showAdvanced ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={colors.textMuted}
          />
        </Pressable>

        {showAdvanced && (
          <View style={{ marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border }}>
            <Text style={styles.meta} numberOfLines={1}>
              {serverUrl}
            </Text>
            <Pressable onPress={onChangeServer} style={styles.outlineBtn}>
              <Text style={styles.outlineText}>Change server address</Text>
            </Pressable>
          </View>
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  title: { fontSize: 22, fontWeight: '700', color: colors.text, marginBottom: 4 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  prefRow: { paddingVertical: 8 },
  divider: { borderTopWidth: 1, borderTopColor: colors.border, marginTop: 4, paddingTop: 12 },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: colors.bg, fontSize: 16, fontWeight: '700' },
  cardTitle: { color: colors.text, fontSize: 14, fontWeight: '600' },
  meta: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  track: {
    height: 6,
    backgroundColor: colors.bg,
    borderRadius: 3,
    overflow: 'hidden',
    marginVertical: 10,
  },
  fill: { height: '100%', backgroundColor: colors.gold },
  outlineBtn: {
    marginTop: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    backgroundColor: colors.goldMuted,
    paddingVertical: 10,
  },
  outlineText: { color: colors.gold, fontSize: 13, fontWeight: '600' },
  logoutBtn: {
    backgroundColor: colors.dangerMuted,
    borderRadius: radius.full,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  logoutText: { color: colors.danger, fontSize: 12, fontWeight: '700' },
});
