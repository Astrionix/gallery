import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const SECURE_KEYS = {
  token: 'gallery_fb_token',
  username: 'gallery_username',
  provider: 'gallery_auth_provider',
  pbToken: 'gallery_pb_token',
} as const;

export const PREF_KEYS = {
  serverUrl: 'gallery_server_url',
  usePocketBase: 'gallery_use_pb',
  favorites: 'gallery_favorites',
  albums: 'gallery_albums',
  wifiOnly: 'gallery_backup_wifi_only',
  autoBackup: 'gallery_auto_backup',
  backupRoot: 'gallery_backup_root',
  uploadQueue: 'gallery_upload_queue',
  backedUpIds: 'gallery_backed_up_asset_ids',
  lastBackupAt: 'gallery_last_backup_at',
} as const;

export async function saveSecure(key: string, value: string): Promise<void> {
  await SecureStore.setItemAsync(key, value);
}

export async function getSecure(key: string): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

export async function removeSecure(key: string): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(key);
  } catch {
    // ignore
  }
}

export async function loadJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export async function saveJson(key: string, value: unknown): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}
