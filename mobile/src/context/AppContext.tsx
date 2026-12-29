import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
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
import { DEFAULT_QUOTA_BYTES, normalizeBaseUrl } from '../lib/format';
import {
  fetchStorageUsage,
  loginFileBrowser,
  loginPocketBase,
  uploadLocalFile,
  verifyServer,
} from '../lib/api';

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
  enqueueUploads: (jobs: Array<{ localUri: string; fileName: string; targetDir: string; size?: number }>) => void;
  retryUpload: (id: string) => void;
  clearCompletedUploads: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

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
  const processingRef = useRef(false);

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
      setUploadQueue(savedQueue.map((j) => (j.status === 'uploading' ? { ...j, status: 'queued' } : j)));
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

  const enqueueUploads = useCallback(
    (jobs: Array<{ localUri: string; fileName: string; targetDir: string; size?: number }>) => {
      const newJobs: UploadJob[] = jobs.map((j) => ({
        id: `up_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
        localUri: j.localUri,
        fileName: j.fileName,
        targetDir: j.targetDir,
        size: j.size,
        progress: 0,
        status: 'queued',
        createdAt: new Date().toISOString(),
      }));
      setUploadQueue((prev) => persistQueue([...newJobs, ...prev]));
    },
    []
  );

  const retryUpload = useCallback((id: string) => {
    setUploadQueue((prev) =>
      persistQueue(
        prev.map((j) => (j.id === id ? { ...j, status: 'queued', progress: 0, error: undefined } : j))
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
        if (wifiOnly) {
          const state = await Network.getNetworkStateAsync();
          const isAllowed =
            state.type === Network.NetworkStateType.WIFI ||
            state.type === Network.NetworkStateType.ETHERNET ||
            state.type === Network.NetworkStateType.VPN;
          if (!isAllowed) {
            setUploadQueue((prev) =>
              persistQueue(
                prev.map((j) =>
                  j.id === nextJob.id
                    ? { ...j, status: 'failed', error: 'Paused: waiting for Wi-Fi or Tailscale VPN' }
                    : j
                )
              )
            );
            return;
          }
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
  }, [uploadQueue, session, serverUrl, wifiOnly, refreshUsage]);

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
