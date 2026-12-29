import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import * as MediaLibrary from 'expo-media-library';
import * as Network from 'expo-network';
import type { Album, AuthSession, StorageUsage, UploadJob } from '../types';
import {
  PREF_KEYS,
  SECURE_KEYS,
  getSecure,
  loadJson,
  removeSecure,
  saveJson,
  saveSecure,
} from '../lib/storage';
import { DEFAULT_QUOTA_BYTES, getCameraBackupDir, normalizeBaseUrl } from '../lib/format';
import {
  fetchStorageUsage,
  loginFileBrowser,
  loginPocketBase,
  uploadLocalFile,
  verifyServer,
} from '../lib/api';

interface EnqueueInput {
  assetId?: string;
  localUri: string;
  fileName: string;
  targetDir: string;
  size?: number;
}

interface AppContextValue {
  ready: boolean;
  serverUrl: string;
  usePocketBase: boolean;
  session: AuthSession | null;
  connected: boolean;
  usage: StorageUsage;
  favorites: string[];
  albums: Album[];
  wifiOnly: boolean;
  autoBackup: boolean;
  backupRoot: string;
  uploadQueue: UploadJob[];
  backedUpCount: number;
  lastBackupAt: string | null;
  isScanningBackup: boolean;
  setServerUrl: (url: string) => Promise<void>;
  setUsePocketBase: (enabled: boolean) => Promise<void>;
  checkConnection: (urlOverride?: string) => Promise<boolean>;
  signIn: (username: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshUsage: () => Promise<void>;
  toggleFavorite: (path: string) => void;
  isFavorite: (path: string) => boolean;
  createAlbum: (name: string) => Album;
  deleteAlbum: (id: string) => void;
  addToAlbum: (albumId: string, path: string) => void;
  removeFromAlbum: (albumId: string, path: string) => void;
  setWifiOnly: (val: boolean) => void;
  setAutoBackup: (val: boolean) => void;
  setBackupRoot: (val: string) => void;
  enqueueUploads: (jobs: EnqueueInput[]) => void;
  runAutoBackupScan: (force?: boolean) => Promise<number>;
  resetBackupHistory: () => void;
  retryUpload: (id: string) => void;
  clearCompletedUploads: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

async function isAllowedNetwork(wifiOnly: boolean): Promise<boolean> {
  if (!wifiOnly) return true;
  try {
    const state = await Network.getNetworkStateAsync();
    return (
      state.type === Network.NetworkStateType.WIFI ||
      state.type === Network.NetworkStateType.ETHERNET ||
      state.type === Network.NetworkStateType.VPN
    );
  } catch {
    return true;
  }
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ready, setReady] = useState(false);
  const [serverUrl, setServerUrlState] = useState('');
  const [usePocketBase, setUsePbState] = useState(false);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [connected, setConnected] = useState(false);
  const [usage, setUsage] = useState<StorageUsage>({ used: 0, total: DEFAULT_QUOTA_BYTES });
  const [favorites, setFavorites] = useState<string[]>([]);
  const [albums, setAlbums] = useState<Album[]>([]);
  const [wifiOnly, setWifiOnlyState] = useState(true);
  const [autoBackup, setAutoBackupState] = useState(false);
  const [backupRoot, setBackupRootState] = useState('/CameraBackup');
  const [uploadQueue, setUploadQueue] = useState<UploadJob[]>([]);
  const [backedUpIds, setBackedUpIds] = useState<string[]>([]);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null);
  const [isScanningBackup, setIsScanningBackup] = useState(false);

  const processingRef = useRef(false);
  const scanningRef = useRef(false);
  const backedUpRef = useRef<Set<string>>(new Set());
  const queueRef = useRef<UploadJob[]>([]);

  useEffect(() => {
    backedUpRef.current = new Set(backedUpIds);
  }, [backedUpIds]);

  useEffect(() => {
    queueRef.current = uploadQueue;
  }, [uploadQueue]);

  // Hydrate persisted state
  useEffect(() => {
    (async () => {
      const [
        savedUrl,
        savedPb,
        token,
        username,
        provider,
        pbToken,
        savedFavs,
        savedAlbums,
        savedWifiOnly,
        savedAuto,
        savedRoot,
        savedQueue,
        savedBackedUp,
        savedLastBackup,
      ] = await Promise.all([
        loadJson<string>(PREF_KEYS.serverUrl, ''),
        loadJson<boolean>(PREF_KEYS.usePocketBase, process.env.EXPO_PUBLIC_PB_ENABLED === 'true'),
        getSecure(SECURE_KEYS.token),
        getSecure(SECURE_KEYS.username),
        getSecure(SECURE_KEYS.provider),
        getSecure(SECURE_KEYS.pbToken),
        loadJson<string[]>(PREF_KEYS.favorites, []),
        loadJson<Album[]>(PREF_KEYS.albums, []),
        loadJson<boolean>(PREF_KEYS.wifiOnly, true),
        loadJson<boolean>(PREF_KEYS.autoBackup, false),
        loadJson<string>(PREF_KEYS.backupRoot, '/CameraBackup'),
        loadJson<UploadJob[]>(PREF_KEYS.uploadQueue, []),
        loadJson<string[]>(PREF_KEYS.backedUpIds, []),
        loadJson<string | null>(PREF_KEYS.lastBackupAt, null),
      ]);

      setServerUrlState(normalizeBaseUrl(savedUrl));
      setUsePbState(savedPb);
      if (token) {
        setSession({
          token,
          username: username || 'user',
          provider: provider === 'pocketbase' ? 'pocketbase' : 'filebrowser',
          pbToken: pbToken || undefined,
        });
      }
      setFavorites(savedFavs);
      setAlbums(savedAlbums);
      setWifiOnlyState(savedWifiOnly);
      setAutoBackupState(savedAuto);
      setBackupRootState(savedRoot || '/CameraBackup');
      setUploadQueue(
        savedQueue.map((j) => (j.status === 'uploading' ? { ...j, status: 'queued' } : j))
      );
      setBackedUpIds(savedBackedUp);
      backedUpRef.current = new Set(savedBackedUp);
      setLastBackupAt(savedLastBackup);
      setReady(true);

      if (savedUrl) {
        const res = await verifyServer(savedUrl);
        setConnected(res.ok);
      }
    })();
  }, []);

  const setServerUrl = useCallback(async (url: string) => {
    const clean = normalizeBaseUrl(url);
    setServerUrlState(clean);
    await saveJson(PREF_KEYS.serverUrl, clean);
  }, []);

  const setUsePocketBase = useCallback(async (enabled: boolean) => {
    setUsePbState(enabled);
    await saveJson(PREF_KEYS.usePocketBase, enabled);
  }, []);

  const checkConnection = useCallback(
    async (urlOverride?: string): Promise<boolean> => {
      const target = normalizeBaseUrl(urlOverride ?? serverUrl);
      const res = await verifyServer(target);
      setConnected(res.ok);
      return res.ok;
    },
    [serverUrl]
  );

  const refreshUsage = useCallback(async () => {
    if (!session || !serverUrl) return;
    const data = await fetchStorageUsage(serverUrl, session.token);
    setUsage(data);
  }, [session, serverUrl]);

  useEffect(() => {
    if (session && serverUrl) {
      void refreshUsage();
    }
  }, [session, serverUrl, refreshUsage]);

  const signIn = useCallback(
    async (username: string, password: string) => {
      const token = await loginFileBrowser(serverUrl, username, password);
      let pbToken: string | undefined;
      let provider: 'filebrowser' | 'pocketbase' = 'filebrowser';

      if (usePocketBase) {
        try {
          const pb = await loginPocketBase(serverUrl, username, password);
          pbToken = pb.token;
          provider = 'pocketbase';
        } catch {
          // Graceful fallback to FileBrowser only
        }
      }

      await Promise.all([
        saveSecure(SECURE_KEYS.token, token),
        saveSecure(SECURE_KEYS.username, username),
        saveSecure(SECURE_KEYS.provider, provider),
        pbToken ? saveSecure(SECURE_KEYS.pbToken, pbToken) : removeSecure(SECURE_KEYS.pbToken),
      ]);

      setConnected(true);
      setSession({ token, username, provider, pbToken });
    },
    [serverUrl, usePocketBase]
  );

  const signOut = useCallback(async () => {
    await Promise.all([
      removeSecure(SECURE_KEYS.token),
      removeSecure(SECURE_KEYS.username),
      removeSecure(SECURE_KEYS.provider),
      removeSecure(SECURE_KEYS.pbToken),
    ]);
    setSession(null);
  }, []);

  const toggleFavorite = useCallback((path: string) => {
    setFavorites((prev) => {
      const next = prev.includes(path) ? prev.filter((p) => p !== path) : [path, ...prev];
      void saveJson(PREF_KEYS.favorites, next);
      return next;
    });
  }, []);

  const isFavorite = useCallback((path: string) => favorites.includes(path), [favorites]);

  const createAlbum = useCallback((name: string): Album => {
    const now = new Date().toISOString();
    const alb: Album = {
      id: `alb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim(),
      paths: [],
      createdAt: now,
      updatedAt: now,
    };
    setAlbums((prev) => {
      const next = [alb, ...prev];
      void saveJson(PREF_KEYS.albums, next);
      return next;
    });
    return alb;
  }, []);

  const deleteAlbum = useCallback((id: string) => {
    setAlbums((prev) => {
      const next = prev.filter((a) => a.id !== id);
      void saveJson(PREF_KEYS.albums, next);
      return next;
    });
  }, []);

  const addToAlbum = useCallback((albumId: string, path: string) => {
    setAlbums((prev) => {
      const next = prev.map((a) =>
        a.id === albumId && !a.paths.includes(path)
          ? { ...a, paths: [...a.paths, path], updatedAt: new Date().toISOString() }
          : a
      );
      void saveJson(PREF_KEYS.albums, next);
      return next;
    });
  }, []);

  const removeFromAlbum = useCallback((albumId: string, path: string) => {
    setAlbums((prev) => {
      const next = prev.map((a) =>
        a.id === albumId
          ? { ...a, paths: a.paths.filter((p) => p !== path), updatedAt: new Date().toISOString() }
          : a
      );
      void saveJson(PREF_KEYS.albums, next);
      return next;
    });
  }, []);

  const setWifiOnly = useCallback((val: boolean) => {
    setWifiOnlyState(val);
    void saveJson(PREF_KEYS.wifiOnly, val);
  }, []);

  const setAutoBackup = useCallback((val: boolean) => {
    setAutoBackupState(val);
    void saveJson(PREF_KEYS.autoBackup, val);
  }, []);

  const setBackupRoot = useCallback((val: string) => {
    const clean = val.trim() || '/CameraBackup';
    setBackupRootState(clean);
    void saveJson(PREF_KEYS.backupRoot, clean);
  }, []);

  const persistQueue = (next: UploadJob[]) => {
    void saveJson(PREF_KEYS.uploadQueue, next);
    return next;
  };

  const enqueueUploads = useCallback((jobs: EnqueueInput[]) => {
    if (!jobs.length) return;
    const newJobs: UploadJob[] = jobs.map((j) => ({
      id: `up_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      assetId: j.assetId,
      localUri: j.localUri,
      fileName: j.fileName,
      targetDir: j.targetDir,
      size: j.size,
      progress: 0,
      status: 'queued',
      createdAt: new Date().toISOString(),
    }));
    setUploadQueue((prev) => persistQueue([...newJobs, ...prev]));
  }, []);

  const markAssetBackedUp = useCallback((assetId: string) => {
    setBackedUpIds((prev) => {
      if (prev.includes(assetId)) return prev;
      const next = [assetId, ...prev];
      void saveJson(PREF_KEYS.backedUpIds, next);
      return next;
    });
    const ts = new Date().toISOString();
    setLastBackupAt(ts);
    void saveJson(PREF_KEYS.lastBackupAt, ts);
  }, []);

  const resetBackupHistory = useCallback(() => {
    setBackedUpIds([]);
    backedUpRef.current = new Set();
    setLastBackupAt(null);
    void saveJson(PREF_KEYS.backedUpIds, []);
    void saveJson(PREF_KEYS.lastBackupAt, null);
  }, []);

  const runAutoBackupScan = useCallback(
    async (force = false): Promise<number> => {
      if (!session || !serverUrl || scanningRef.current) return 0;
      if (!force && !autoBackup) return 0;

      scanningRef.current = true;
      setIsScanningBackup(true);
      try {
        const networkOk = await isAllowedNetwork(wifiOnly);
        if (!networkOk) return 0;

        const perm = await MediaLibrary.getPermissionsAsync();
        const granted = perm.granted
          ? true
          : force
            ? (await MediaLibrary.requestPermissionsAsync()).granted
            : false;
        if (!granted) return 0;

        const page = await MediaLibrary.getAssetsAsync({
          first: 50,
          mediaType: ['photo', 'video'],
          sortBy: [[MediaLibrary.SortBy.creationTime, false]],
        });

        const activeQueueIds = new Set(
          queueRef.current
            .filter((j) => j.assetId && j.status !== 'failed')
            .map((j) => j.assetId as string)
        );

        const newItems = page.assets.filter(
          (a) => !backedUpRef.current.has(a.id) && !activeQueueIds.has(a.id)
        );

        if (newItems.length > 0) {
          enqueueUploads(
            newItems.map((a) => ({
              assetId: a.id,
              localUri: a.uri,
              fileName: a.filename,
              targetDir: getCameraBackupDir(backupRoot, a.creationTime),
            }))
          );
        } else {
          const ts = new Date().toISOString();
          setLastBackupAt(ts);
          void saveJson(PREF_KEYS.lastBackupAt, ts);
        }
        return newItems.length;
      } catch {
        return 0;
      } finally {
        scanningRef.current = false;
        setIsScanningBackup(false);
      }
    },
    [session, serverUrl, autoBackup, wifiOnly, backupRoot, enqueueUploads]
  );

  // Trigger auto backup on enable / launch / app returning to foreground
  useEffect(() => {
    if (!ready || !session || !serverUrl || !autoBackup) return;
    void runAutoBackupScan(false);

    const sub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        void runAutoBackupScan(false);
      }
    });
    return () => sub.remove();
  }, [ready, session, serverUrl, autoBackup, runAutoBackupScan]);

  const retryUpload = useCallback((id: string) => {
    setUploadQueue((prev) =>
      persistQueue(
        prev.map((j) =>
          j.id === id ? { ...j, status: 'queued', progress: 0, error: undefined } : j
        )
      )
    );
  }, []);

  const clearCompletedUploads = useCallback(() => {
    setUploadQueue((prev) => persistQueue(prev.filter((j) => j.status !== 'done')));
  }, []);

  // Process upload queue sequentially (gentle on low-RAM server)
  useEffect(() => {
    if (!session || !serverUrl || processingRef.current) return;
    const nextJob = uploadQueue.find((j) => j.status === 'queued');
    if (!nextJob) return;

    processingRef.current = true;

    (async () => {
      try {
        if (usage.total > 0 && usage.used + (nextJob.size || 0) > usage.total) {
          setUploadQueue((prev) =>
            persistQueue(
              prev.map((j) =>
                j.id === nextJob.id
                  ? {
                      ...j,
                      status: 'failed',
                      error: 'Storage full (20 GB limit reached)',
                    }
                  : j
              )
            )
          );
          return;
        }

        const networkOk = await isAllowedNetwork(wifiOnly);
        if (!networkOk) {
          setUploadQueue((prev) =>
            persistQueue(
              prev.map((j) =>
                j.id === nextJob.id
                  ? {
                      ...j,
                      status: 'failed',
                      error: 'Paused: waiting for Wi-Fi or Tailscale VPN',
                    }
                  : j
              )
            )
          );
          return;
        }

        setUploadQueue((prev) =>
          persistQueue(
            prev.map((j) => (j.id === nextJob.id ? { ...j, status: 'uploading', progress: 0 } : j))
          )
        );

        await uploadLocalFile(
          serverUrl,
          session.token,
          nextJob.targetDir,
          nextJob.fileName,
          nextJob.localUri,
          (percent) => {
            setUploadQueue((prev) =>
              prev.map((j) => (j.id === nextJob.id ? { ...j, progress: percent } : j))
            );
          }
        );

        if (nextJob.assetId) {
          markAssetBackedUp(nextJob.assetId);
        }

        setUploadQueue((prev) =>
          persistQueue(
            prev.map((j) => (j.id === nextJob.id ? { ...j, status: 'done', progress: 100 } : j))
          )
        );
        void refreshUsage();
      } catch (err) {
        setUploadQueue((prev) =>
          persistQueue(
            prev.map((j) =>
              j.id === nextJob.id
                ? {
                    ...j,
                    status: 'failed',
                    error: err instanceof Error ? err.message : 'Upload failed',
                  }
                : j
            )
          )
        );
      } finally {
        processingRef.current = false;
      }
    })();
  }, [uploadQueue, session, serverUrl, wifiOnly, refreshUsage, markAssetBackedUp]);

  const value = useMemo<AppContextValue>(
    () => ({
      ready,
      serverUrl,
      usePocketBase,
      session,
      connected,
      usage,
      favorites,
      albums,
      wifiOnly,
      autoBackup,
      backupRoot,
      uploadQueue,
      backedUpCount: backedUpIds.length,
      lastBackupAt,
      isScanningBackup,
      setServerUrl,
      setUsePocketBase,
      checkConnection,
      signIn,
      signOut,
      refreshUsage,
      toggleFavorite,
      isFavorite,
      createAlbum,
      deleteAlbum,
      addToAlbum,
      removeFromAlbum,
      setWifiOnly,
      setAutoBackup,
      setBackupRoot,
      enqueueUploads,
      runAutoBackupScan,
      resetBackupHistory,
      retryUpload,
      clearCompletedUploads,
    }),
    [
      ready,
      serverUrl,
      usePocketBase,
      session,
      connected,
      usage,
      favorites,
      albums,
      wifiOnly,
      autoBackup,
      backupRoot,
      uploadQueue,
      backedUpIds.length,
      lastBackupAt,
      isScanningBackup,
      setServerUrl,
      setUsePocketBase,
      checkConnection,
      signIn,
      signOut,
      refreshUsage,
      toggleFavorite,
      isFavorite,
      createAlbum,
      deleteAlbum,
      addToAlbum,
      removeFromAlbum,
      setWifiOnly,
      setAutoBackup,
      setBackupRoot,
      enqueueUploads,
      runAutoBackupScan,
      resetBackupHistory,
      retryUpload,
      clearCompletedUploads,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
