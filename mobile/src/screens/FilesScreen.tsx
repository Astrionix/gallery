import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { colors, radius, spacing } from '../theme';
import { useApp } from '../context/AppContext';
import type { FileResource } from '../types';
import { createFolder, deleteResource, fetchResource } from '../lib/api';
import { formatBytes, formatDateTime, isImageFile, isVideoFile } from '../lib/format';

export const FilesScreen: React.FC = () => {
  const { serverUrl, session, enqueueUploads } = useApp();
  const [currentPath, setCurrentPath] = useState('/');
  const [items, setItems] = useState<FileResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [newFolderName, setNewFolderName] = useState('');
  const [showNewFolder, setShowNewFolder] = useState(false);

  const token = session?.token || '';

  const loadDir = useCallback(async (path: string) => {
    if (!token || !serverUrl) return;
    setLoading(true);
    try {
      const res = await fetchResource(serverUrl, token, path);
      const sorted = [...(res.items || [])].sort((a, b) => {
        if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
      setItems(sorted);
    } catch {
      Alert.alert('Error', 'Unable to load directory.');
    } finally {
      setLoading(false);
    }
  }, [serverUrl, token]);

  useEffect(() => {
    void loadDir(currentPath);
  }, [currentPath, loadDir]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((i) => i.name.toLowerCase().includes(q));
  }, [items, search]);

  const handleCreateFolder = async () => {
    if (!newFolderName.trim()) return;
    try {
      await createFolder(serverUrl, token, currentPath, newFolderName.trim());
      setNewFolderName('');
      setShowNewFolder(false);
      await loadDir(currentPath);
    } catch {
      Alert.alert('Error', 'Could not create folder.');
    }
  };

  const handlePickUpload = async () => {
    const result = await DocumentPicker.getDocumentAsync({ multiple: true, copyToCacheDirectory: true });
    if (result.canceled || !result.assets?.length) return;
    enqueueUploads(
      result.assets.map((asset) => ({
        localUri: asset.uri,
        fileName: asset.name,
        targetDir: currentPath,
        size: asset.size,
      }))
    );
    Alert.alert('Queued', `${result.assets.length} file(s) added to Upload Queue (Backup tab).`);
  };

  const handleDelete = (item: FileResource) => {
    Alert.alert('Delete?', `Remove "${item.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteResource(serverUrl, token, item.path);
            await loadDir(currentPath);
          } catch {
            Alert.alert('Error', 'Delete failed.');
          }
        },
      },
    ]);
  };

  const goUp = () => {
    if (currentPath === '/') return;
    const cleaned = currentPath.replace(/\/+$/, '');
    const idx = cleaned.lastIndexOf('/');
    setCurrentPath(idx <= 0 ? '/' : cleaned.slice(0, idx));
  };

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.title}>Files</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable onPress={() => setShowNewFolder((v) => !v)} style={styles.iconBtn}>
            <Ionicons name="folder-open-outline" size={18} color={colors.gold} />
          </Pressable>
          <Pressable onPress={handlePickUpload} style={styles.uploadBtn}>
            <Ionicons name="cloud-upload-outline" size={16} color={colors.bg} />
            <Text style={styles.uploadText}>Upload</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.pathBar}>
        {currentPath !== '/' && (
          <Pressable onPress={goUp} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={16} color={colors.gold} />
          </Pressable>
        )}
        <Text style={styles.pathText} numberOfLines={1}>
          {currentPath}
        </Text>
      </View>

      {showNewFolder && (
        <View style={styles.newFolderRow}>
          <TextInput
            value={newFolderName}
            onChangeText={setNewFolderName}
            placeholder="New folder name..."
            placeholderTextColor={colors.textDim}
            style={[styles.searchInput, { flex: 1 }]}
          />
          <Pressable onPress={handleCreateFolder} style={styles.uploadBtn}>
            <Text style={styles.uploadText}>Create</Text>
          </Pressable>
        </View>
      )}

      <View style={{ paddingHorizontal: spacing.lg, marginBottom: spacing.sm }}>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search files..."
          placeholderTextColor={colors.textDim}
          style={styles.searchInput}
        />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.gold} />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.path}
          refreshControl={
            <RefreshControl
              refreshing={loading}
              onRefresh={() => loadDir(currentPath)}
              tintColor={colors.gold}
            />
          }
          contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: 24 }}
          ListEmptyComponent={<Text style={styles.empty}>Empty folder</Text>}
          renderItem={({ item }) => {
            const iconName = item.isDir
              ? 'folder'
              : isImageFile(item)
                ? 'image-outline'
                : isVideoFile(item)
                  ? 'film-outline'
                  : 'document-outline';
            return (
              <Pressable
                onPress={() => (item.isDir ? setCurrentPath(item.path) : undefined)}
                onLongPress={() => handleDelete(item)}
                style={styles.row}
              >
                <View style={[styles.rowIcon, item.isDir && { backgroundColor: colors.goldMuted }]}>
                  <Ionicons
                    name={iconName}
                    size={18}
                    color={item.isDir ? colors.gold : colors.textMuted}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.rowMeta}>
                    {item.isDir ? 'Folder' : formatBytes(item.size)} · {formatDateTime(item.modified)}
                  </Text>
                </View>
                <Pressable onPress={() => handleDelete(item)} style={{ padding: 6 }}>
                  <Ionicons name="trash-outline" size={16} color={colors.textDim} />
                </Pressable>
              </Pressable>
            );
          }}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  title: { fontSize: 22, fontWeight: '700', color: colors.text },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.gold,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    height: 34,
    justifyContent: 'center',
  },
  uploadText: { color: colors.bg, fontSize: 12, fontWeight: '700' },
  pathBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.sm,
  },
  backBtn: { padding: 4 },
  pathText: { color: colors.textMuted, fontSize: 12, flex: 1 },
  newFolderRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.sm,
  },
  searchInput: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 9,
    color: colors.text,
    fontSize: 13,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowName: { color: colors.text, fontSize: 14, fontWeight: '500' },
  rowMeta: { color: colors.textDim, fontSize: 11, marginTop: 2 },
  empty: { textAlign: 'center', color: colors.textDim, marginTop: 48, fontSize: 13 },
});
