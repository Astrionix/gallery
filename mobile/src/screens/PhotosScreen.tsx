import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  FlatList,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { VideoView, useVideoPlayer } from 'expo-video';
import { colors, spacing } from '../theme';
import { useApp } from '../context/AppContext';
import type { FileResource } from '../types';
import { deleteResource, getRawUrl, scanAllMedia } from '../lib/api';
import { formatBytes, formatDateTime, groupMediaByDate, isVideoFile } from '../lib/format';

const TILE_GAP = 3;
const COLS = 3;
const TILE_SIZE = Math.floor((Dimensions.get('window').width - spacing.lg * 2 - TILE_GAP * (COLS - 1)) / COLS);

const LightboxVideo: React.FC<{ uri: string }> = ({ uri }) => {
  const player = useVideoPlayer(uri, (p) => {
    p.play();
  });
  return <VideoView style={styles.lightboxVideo} player={player} nativeControls contentFit="contain" />;
};

export const PhotosScreen: React.FC = () => {
  const { serverUrl, session, isFavorite, toggleFavorite, albums, addToAlbum } = useApp();
  const [items, setItems] = useState<FileResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [showInfo, setShowInfo] = useState(false);

  const token = session?.token || '';

  const load = useCallback(async (isRefresh = false) => {
    if (!token || !serverUrl) return;
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const results = await scanAllMedia(serverUrl, token, '/', 5);
      setItems(results);
    } catch {
      // handled gracefully
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [serverUrl, token]);

  useEffect(() => {
    void load();
  }, [load]);

  const groups = useMemo(() => groupMediaByDate(items), [items]);
  const flatItems = useMemo(() => groups.flatMap((g) => g.items), [groups]);

  const activeItem = lightboxIdx !== null ? flatItems[lightboxIdx] : null;

  const handleDelete = async (item: FileResource) => {
    Alert.alert('Delete file?', `Remove "${item.name}" from the server?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteResource(serverUrl, token, item.path);
            setItems((prev) => prev.filter((i) => i.path !== item.path));
            setLightboxIdx(null);
          } catch {
            Alert.alert('Error', 'Failed to delete file.');
          }
        },
      },
    ]);
  };

  const handleShare = async (item: FileResource) => {
    try {
      const url = getRawUrl(serverUrl, token, item.path);
      const localPath = `${FileSystem.cacheDirectory}${item.name}`;
      const dl = await FileSystem.downloadAsync(url, localPath);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(dl.uri);
      } else {
        Alert.alert('Saved', `Downloaded to ${dl.uri}`);
      }
    } catch {
      Alert.alert('Error', 'Unable to download & share this file.');
    }
  };

  const handleAddToAlbum = (item: FileResource) => {
    if (albums.length === 0) {
      Alert.alert('No Albums', 'Create an album in the Albums tab first.');
      return;
    }
    Alert.alert(
      'Add to Album',
      'Choose an album:',
      [
        ...albums.map((alb) => ({
          text: alb.name,
          onPress: () => addToAlbum(alb.id, item.path),
        })),
        { text: 'Cancel', style: 'cancel' as const },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.gold} size="large" />
        <Text style={styles.loadingText}>Loading timeline...</Text>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.title}>Photos</Text>
        <Text style={styles.count}>{items.length} items</Text>
      </View>

      <FlatList
        data={groups}
        keyExtractor={(g) => g.label}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => load(true)}
            tintColor={colors.gold}
          />
        }
        contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: 24 }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="images-outline" size={44} color={colors.textDim} />
            <Text style={styles.emptyTitle}>No photos or videos yet</Text>
            <Text style={styles.emptySub}>Use the Backup tab to upload from your camera roll.</Text>
          </View>
        }
        renderItem={({ item: group }) => (
          <View style={styles.section}>
            <Text style={styles.sectionHeader}>{group.label}</Text>
            <View style={styles.grid}>
              {group.items.map((media) => {
                const idx = flatItems.findIndex((f) => f.path === media.path);
                const video = isVideoFile(media);
                const fav = isFavorite(media.path);
                return (
                  <Pressable
                    key={media.path}
                    onPress={() => {
                      setShowInfo(false);
                      setLightboxIdx(idx);
                    }}
                    style={styles.tile}
                  >
                    <Image
                      source={{ uri: getRawUrl(serverUrl, token, media.path) }}
                      style={styles.thumb}
                      resizeMode="cover"
                    />
                    {video && (
                      <View style={styles.videoBadge}>
                        <Ionicons name="play" size={14} color={colors.gold} />
                      </View>
                    )}
                    {fav && <View style={styles.favDot} />}
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}
      />

      {/* Full-screen Lightbox */}
      <Modal
        visible={activeItem !== null}
        transparent={false}
        animationType="fade"
        onRequestClose={() => setLightboxIdx(null)}
      >
        {activeItem && (
          <View style={styles.lightbox}>
            <View style={styles.lightboxTop}>
              <Pressable onPress={() => setLightboxIdx(null)} style={styles.lbBtn}>
                <Ionicons name="close" size={24} color={colors.text} />
              </Pressable>
              <Text style={styles.lbTitle} numberOfLines={1}>
                {activeItem.name}
              </Text>
              <Pressable onPress={() => setShowInfo((v) => !v)} style={styles.lbBtn}>
                <Ionicons
                  name="information-circle-outline"
                  size={22}
                  color={showInfo ? colors.gold : colors.text}
                />
              </Pressable>
            </View>

            <View style={styles.lightboxStage}>
              {isVideoFile(activeItem) ? (
                <LightboxVideo uri={getRawUrl(serverUrl, token, activeItem.path)} />
              ) : (
                <ScrollView
                  maximumZoomScale={3}
                  minimumZoomScale={1}
                  contentContainerStyle={styles.zoomContainer}
                  showsHorizontalScrollIndicator={false}
                  showsVerticalScrollIndicator={false}
                >
                  <Image
                    source={{ uri: getRawUrl(serverUrl, token, activeItem.path) }}
                    style={styles.lightboxImage}
                    resizeMode="contain"
                  />
                </ScrollView>
              )}

              {lightboxIdx !== null && lightboxIdx > 0 && (
                <Pressable
                  onPress={() => setLightboxIdx(lightboxIdx - 1)}
                  style={[styles.navArrow, { left: 10 }]}
                >
                  <Ionicons name="chevron-back" size={24} color={colors.text} />
                </Pressable>
              )}
              {lightboxIdx !== null && lightboxIdx < flatItems.length - 1 && (
                <Pressable
                  onPress={() => setLightboxIdx(lightboxIdx + 1)}
                  style={[styles.navArrow, { right: 10 }]}
                >
                  <Ionicons name="chevron-forward" size={24} color={colors.text} />
                </Pressable>
              )}
            </View>

            {showInfo && (
              <View style={styles.infoPanel}>
                <Text style={styles.infoText}>Size: {formatBytes(activeItem.size)}</Text>
                <Text style={styles.infoText}>Date: {formatDateTime(activeItem.modified)}</Text>
                <Text style={styles.infoText} numberOfLines={1}>
                  Path: {activeItem.path}
                </Text>
              </View>
            )}

            <View style={styles.lightboxBottom}>
              <Pressable onPress={() => toggleFavorite(activeItem.path)} style={styles.actionBtn}>
                <Ionicons
                  name={isFavorite(activeItem.path) ? 'heart' : 'heart-outline'}
                  size={22}
                  color={isFavorite(activeItem.path) ? colors.gold : colors.text}
                />
                <Text style={styles.actionLabel}>Favorite</Text>
              </Pressable>
              <Pressable onPress={() => handleAddToAlbum(activeItem)} style={styles.actionBtn}>
                <Ionicons name="folder-open-outline" size={22} color={colors.text} />
                <Text style={styles.actionLabel}>Album</Text>
              </Pressable>
              <Pressable onPress={() => handleShare(activeItem)} style={styles.actionBtn}>
                <Ionicons name="share-outline" size={22} color={colors.text} />
                <Text style={styles.actionLabel}>Share</Text>
              </Pressable>
              <Pressable onPress={() => handleDelete(activeItem)} style={styles.actionBtn}>
                <Ionicons name="trash-outline" size={22} color={colors.danger} />
                <Text style={[styles.actionLabel, { color: colors.danger }]}>Delete</Text>
              </Pressable>
            </View>
          </View>
        )}
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  loadingText: { color: colors.textMuted, marginTop: 12, fontSize: 13 },
  header: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  title: { fontSize: 22, fontWeight: '700', color: colors.text },
  count: { fontSize: 12, color: colors.textMuted },
  section: { marginTop: spacing.lg },
  sectionHeader: { fontSize: 14, fontWeight: '600', color: colors.text, marginBottom: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: TILE_GAP },
  tile: {
    width: TILE_SIZE,
    height: TILE_SIZE,
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
  thumb: { width: '100%', height: '100%' },
  videoBadge: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  favDot: {
    position: 'absolute',
    right: 6,
    top: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.gold,
  },
  empty: { alignItems: 'center', justifyContent: 'center', paddingVertical: 80 },
  emptyTitle: { color: colors.text, fontSize: 15, fontWeight: '600', marginTop: 12 },
  emptySub: { color: colors.textDim, fontSize: 12, marginTop: 4 },
  lightbox: { flex: 1, backgroundColor: '#060A14' },
  lightboxTop: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 44,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  lbBtn: { padding: 8 },
  lbTitle: { flex: 1, color: colors.text, fontSize: 14, fontWeight: '600', marginHorizontal: 8 },
  lightboxStage: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  zoomContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', width: Dimensions.get('window').width },
  lightboxImage: { width: Dimensions.get('window').width, height: '100%' },
  lightboxVideo: { width: Dimensions.get('window').width, height: 320 },
  navArrow: {
    position: 'absolute',
    top: '50%',
    marginTop: -20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoPanel: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: 4,
  },
  infoText: { color: colors.textMuted, fontSize: 12 },
  lightboxBottom: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: spacing.md,
    paddingBottom: 28,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  actionBtn: { alignItems: 'center', gap: 4 },
  actionLabel: { color: colors.textMuted, fontSize: 11 },
});
