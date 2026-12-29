import React, { useState } from 'react';
import {
  Alert,
  Dimensions,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing } from '../theme';
import { useApp } from '../context/AppContext';
import { getRawUrl } from '../lib/api';

const TILE_SIZE = Math.floor((Dimensions.get('window').width - spacing.lg * 2 - 8) / 3);

export const AlbumsScreen: React.FC = () => {
  const {
    serverUrl,
    session,
    favorites,
    albums,
    createAlbum,
    deleteAlbum,
    toggleFavorite,
    removeFromAlbum,
  } = useApp();
  const [selectedId, setSelectedId] = useState<'favorites' | string | null>(null);
  const [newName, setNewName] = useState('');

  const token = session?.token || '';

  const activeAlbum = selectedId && selectedId !== 'favorites'
    ? albums.find((a) => a.id === selectedId)
    : null;

  const handleCreate = () => {
    if (!newName.trim()) return;
    createAlbum(newName.trim());
    setNewName('');
  };

  if (selectedId) {
    const paths = selectedId === 'favorites' ? favorites : activeAlbum?.paths || [];
    const title = selectedId === 'favorites' ? 'Favorites' : activeAlbum?.name || 'Album';

    return (
      <View style={styles.root}>
        <View style={styles.header}>
          <Pressable onPress={() => setSelectedId(null)} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={20} color={colors.gold} />
          </Pressable>
          <Text style={[styles.title, { flex: 1 }]}>{title}</Text>
          {activeAlbum && (
            <Pressable
              onPress={() =>
                Alert.alert('Delete album?', 'Files on your server will NOT be deleted.', [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: () => {
                      deleteAlbum(activeAlbum.id);
                      setSelectedId(null);
                    },
                  },
                ])
              }
            >
              <Ionicons name="trash-outline" size={20} color={colors.danger} />
            </Pressable>
          )}
        </View>

        <FlatList
          data={paths}
          numColumns={3}
          keyExtractor={(p) => p}
          columnWrapperStyle={{ gap: 4 }}
          contentContainerStyle={{ padding: spacing.lg, gap: 4 }}
          ListEmptyComponent={
            <Text style={styles.empty}>No items yet. Add photos from the Photos tab.</Text>
          }
          renderItem={({ item: path }) => (
            <Pressable
              onLongPress={() => {
                if (selectedId === 'favorites') toggleFavorite(path);
                else if (activeAlbum) removeFromAlbum(activeAlbum.id, path);
              }}
              style={styles.tile}
            >
              <Image source={{ uri: getRawUrl(serverUrl, token, path) }} style={styles.thumb} />
            </Pressable>
          )}
        />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.title}>Albums</Text>
      </View>

      <View style={styles.createRow}>
        <TextInput
          value={newName}
          onChangeText={setNewName}
          placeholder="New virtual album..."
          placeholderTextColor={colors.textDim}
          style={styles.input}
        />
        <Pressable onPress={handleCreate} style={styles.createBtn}>
          <Ionicons name="add" size={20} color={colors.bg} />
        </Pressable>
      </View>

      <FlatList
        data={[
          {
            id: 'favorites',
            name: 'Favorites',
            count: favorites.length,
            coverPath: favorites[0],
            isFav: true,
          },
          ...albums.map((a) => ({
            id: a.id,
            name: a.name,
            count: a.paths.length,
            coverPath: a.paths[0],
            isFav: false,
          })),
        ]}
        keyExtractor={(a) => a.id}
        numColumns={2}
        columnWrapperStyle={{ gap: 12 }}
        contentContainerStyle={{ padding: spacing.lg, gap: 12 }}
        renderItem={({ item }) => (
          <Pressable onPress={() => setSelectedId(item.id)} style={styles.card}>
            <View style={[styles.cover, item.isFav && { backgroundColor: colors.goldMuted }]}>
              {item.coverPath ? (
                <Image
                  source={{ uri: getRawUrl(serverUrl, token, item.coverPath) }}
                  style={styles.thumb}
                  resizeMode="cover"
                />
              ) : (
                <Ionicons
                  name={item.isFav ? 'heart' : 'albums-outline'}
                  size={32}
                  color={item.isFav ? colors.gold : colors.textMuted}
                />
              )}
            </View>
            <Text style={styles.cardTitle} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={styles.cardSub}>{item.count} items</Text>
          </Pressable>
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
    gap: 10,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  backBtn: { padding: 4 },
  title: { fontSize: 22, fontWeight: '700', color: colors.text },
  createRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.sm,
  },
  input: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    color: colors.text,
    fontSize: 13,
  },
  createBtn: {
    width: 42,
    borderRadius: radius.md,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    paddingBottom: 12,
  },
  cover: {
    height: 110,
    backgroundColor: colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  cardTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
    paddingHorizontal: 12,
  },
  cardSub: { color: colors.textDim, fontSize: 11, paddingHorizontal: 12, marginTop: 2 },
  tile: { width: TILE_SIZE, height: TILE_SIZE, borderRadius: 6, overflow: 'hidden' },
  thumb: { width: '100%', height: '100%' },
  empty: { textAlign: 'center', color: colors.textDim, marginTop: 60, fontSize: 13 },
});
