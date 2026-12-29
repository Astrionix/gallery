import React from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as MediaLibrary from 'expo-media-library';
import { colors, radius, spacing } from '../theme';
import { useApp } from '../context/AppContext';
import { formatBytes, formatDateTime, getCameraBackupDir } from '../lib/format';

export const BackupScreen: React.FC = () => {
  const {
    wifiOnly,
    autoBackup,
    backupRoot,
    uploadQueue,
    backedUpCount,
    lastBackupAt,
    isScanningBackup,
    setWifiOnly,
    setAutoBackup,
    setBackupRoot,
    enqueueUploads,
    runAutoBackupScan,
    resetBackupHistory,
    retryUpload,
    clearCompletedUploads,
  } = useApp();

  const handleToggleAutoBackup = async (enabled: boolean) => {
    if (enabled) {
      const perm = await MediaLibrary.requestPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permission needed', 'Allow photo library access to enable auto backup.');
        return;
      }
      setAutoBackup(true);
      const count = await runAutoBackupScan(true);
      if (count > 0) {
        Alert.alert('Auto Backup Started', `Queued ${count} new photo(s)/video(s) for upload.`);
      }
    } else {
      setAutoBackup(false);
    }
  };

  const handleSyncNow = async () => {
    const count = await runAutoBackupScan(true);
    if (count > 0) {
      Alert.alert('Sync Queued', `Found and queued ${count} new item(s).`);
    } else {
      Alert.alert('Up to Date', 'No new photos or videos to back up right now.');
    }
  };

  const handlePickFromGallery = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission needed', 'Allow photo access to back up your camera roll.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      allowsMultipleSelection: true,
      quality: 1,
    });

    if (result.canceled || !result.assets?.length) return;

    const targetDir = getCameraBackupDir(backupRoot);
    enqueueUploads(
      result.assets.map((asset, i) => ({
        assetId: asset.assetId || undefined,
        localUri: asset.uri,
        fileName: asset.fileName || `IMG_${Date.now()}_${i}.jpg`,
        targetDir,
        size: asset.fileSize,
      }))
    );
  };

  const handleResetHistory = () => {
    Alert.alert(
      'Reset backup history?',
      'This will allow previously uploaded camera roll items to be scanned and uploaded again.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Reset', style: 'destructive', onPress: resetBackupHistory },
      ]
    );
  };

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.title}>Backup</Text>
        {uploadQueue.some((j) => j.status === 'done') && (
          <Pressable onPress={clearCompletedUploads}>
            <Text style={styles.clearText}>Clear done</Text>
          </Pressable>
        )}
      </View>

      {/* Auto Backup Status Card */}
      <View style={styles.card}>
        <View style={styles.statusHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.statusTitle}>
              {isScanningBackup
                ? 'Scanning camera roll...'
                : autoBackup
                  ? 'Auto Backup Active'
                  : 'Auto Backup Off'}
            </Text>
            <Text style={styles.statusSub}>
              {backedUpCount} synced
              {lastBackupAt ? ` · Last check ${formatDateTime(lastBackupAt)}` : ''}
            </Text>
          </View>
          {isScanningBackup ? (
            <ActivityIndicator color={colors.gold} />
          ) : (
            <Ionicons
              name={autoBackup ? 'cloud-done-outline' : 'cloud-offline-outline'}
              size={24}
              color={autoBackup ? colors.success : colors.textDim}
            />
          )}
        </View>

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchTitle}>Auto backup new photos</Text>
            <Text style={styles.switchSub}>Scans automatically on launch &amp; resume</Text>
          </View>
          <Switch
            value={autoBackup}
            onValueChange={(v) => void handleToggleAutoBackup(v)}
            trackColor={{ false: colors.border, true: colors.goldHover }}
            thumbColor={autoBackup ? colors.gold : '#cbd5e1'}
          />
        </View>

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchTitle}>Wi-Fi / Tailscale only</Text>
            <Text style={styles.switchSub}>Avoid cellular data charges</Text>
          </View>
          <Switch
            value={wifiOnly}
            onValueChange={setWifiOnly}
            trackColor={{ false: colors.border, true: colors.goldHover }}
            thumbColor={wifiOnly ? colors.gold : '#cbd5e1'}
          />
        </View>

        <Text style={styles.label}>Target Folder</Text>
        <TextInput
          value={backupRoot}
          onChangeText={setBackupRoot}
          placeholder="/CameraBackup"
          placeholderTextColor={colors.textDim}
          style={styles.input}
        />
        <Text style={styles.hint}>Saves as {getCameraBackupDir(backupRoot)}/filename</Text>

        <View style={styles.actionRow}>
          <Pressable
            onPress={() => void handleSyncNow()}
            disabled={isScanningBackup}
            style={styles.primaryBtn}
          >
            <Ionicons name="sync-outline" size={16} color={colors.bg} />
            <Text style={styles.primaryText}>Sync Now</Text>
          </Pressable>
          <Pressable onPress={() => void handlePickFromGallery()} style={styles.secondaryBtn}>
            <Ionicons name="images-outline" size={16} color={colors.gold} />
            <Text style={styles.secondaryText}>Pick</Text>
          </Pressable>
        </View>

        {backedUpCount > 0 && (
          <Pressable onPress={handleResetHistory} style={styles.resetBtn}>
            <Text style={styles.resetText}>Reset backup history</Text>
          </Pressable>
        )}
      </View>

      <Text style={styles.queueTitle}>Upload Queue ({uploadQueue.length})</Text>

      <FlatList
        data={uploadQueue}
        keyExtractor={(j) => j.id}
        contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: 24, gap: 10 }}
        ListEmptyComponent={<Text style={styles.empty}>No uploads queued yet.</Text>}
        renderItem={({ item }) => (
          <View style={styles.jobCard}>
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <Text style={styles.jobName} numberOfLines={1}>
                {item.fileName}
              </Text>
              <Text
                style={[
                  styles.jobStatus,
                  item.status === 'done' && { color: colors.success },
                  item.status === 'failed' && { color: colors.danger },
                  item.status === 'uploading' && { color: colors.gold },
                ]}
              >
                {item.status === 'uploading' ? `${item.progress}%` : item.status}
              </Text>
            </View>
            <Text style={styles.jobMeta}>
              {item.targetDir} {item.size ? `· ${formatBytes(item.size)}` : ''}
            </Text>
            {item.status === 'uploading' && (
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${item.progress}%` }]} />
              </View>
            )}
            {item.status === 'failed' && (
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginTop: 6,
                }}
              >
                <Text style={styles.errorText} numberOfLines={1}>
                  {item.error || 'Failed'}
                </Text>
                <Pressable onPress={() => retryUpload(item.id)} style={styles.retryBtn}>
                  <Text style={styles.retryText}>Retry</Text>
                </Pressable>
              </View>
            )}
          </View>
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  title: { fontSize: 22, fontWeight: '700', color: colors.text },
  clearText: { color: colors.gold, fontSize: 12, fontWeight: '600' },
  card: {
    marginHorizontal: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  statusTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
  statusSub: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
    marginTop: spacing.sm,
    marginBottom: 6,
  },
  input: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 9,
    color: colors.text,
    fontSize: 13,
  },
  hint: { fontSize: 11, color: colors.textDim, marginTop: 4, marginBottom: spacing.md },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  switchTitle: { color: colors.text, fontSize: 13, fontWeight: '600' },
  switchSub: { color: colors.textDim, fontSize: 11 },
  actionRow: { flexDirection: 'row', gap: 10 },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.gold,
    borderRadius: radius.md,
    paddingVertical: 11,
  },
  primaryText: { color: colors.bg, fontWeight: '700', fontSize: 13 },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.goldMuted,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
    borderRadius: radius.md,
    paddingHorizontal: 18,
    paddingVertical: 11,
  },
  secondaryText: { color: colors.gold, fontWeight: '700', fontSize: 13 },
  resetBtn: { alignItems: 'center', marginTop: 10, paddingVertical: 4 },
  resetText: { color: colors.textDim, fontSize: 11, textDecorationLine: 'underline' },
  queueTitle: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
    paddingHorizontal: spacing.lg,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  jobCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  jobName: { color: colors.text, fontSize: 13, fontWeight: '600', flex: 1, marginRight: 8 },
  jobStatus: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  jobMeta: { color: colors.textDim, fontSize: 11, marginTop: 2 },
  progressTrack: {
    height: 4,
    backgroundColor: colors.bg,
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 8,
  },
  progressFill: { height: '100%', backgroundColor: colors.gold },
  errorText: { color: colors.danger, fontSize: 11, flex: 1, marginRight: 8 },
  retryBtn: {
    backgroundColor: colors.goldMuted,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.sm,
  },
  retryText: { color: colors.gold, fontSize: 11, fontWeight: '700' },
  empty: { textAlign: 'center', color: colors.textDim, marginTop: 32, fontSize: 12 },
});
