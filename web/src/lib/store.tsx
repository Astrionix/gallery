import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { Album, AuthSession, ConnectionStatus, ServerConfig, StorageUsage } from '../types';
import { DEFAULT_QUOTA_BYTES, STORAGE_KEYS, normalizeBaseUrl } from './config';
import {
  checkServerHealth,
  fetchStorageUsage,
  loginFileBrowser,
  loginPocketBase,
  setUnauthorizedHandler,
} from './api';
import { DEMO_PASSWORD, DEMO_TOKEN, DEMO_USERNAME } from './demoData';

interface AppContextValue {
  config: ServerConfig;
  session: AuthSession | null;
  status: ConnectionStatus;
  usage: StorageUsage;
  favorites: string[];
  albums: Album[];
  trashPaths: string[];
  pbReady: boolean;
  updateConfig: (partial: Partial<ServerConfig>) => void;
  verifyConnection: (urlOverride?: string) => Promise<boolean>;
  signIn: (username: string, password: string, urlOverride?: string) => Promise<void>;
  signOut: () => void;
  refreshUsage: () => Promise<void>;
  toggleFavorite: (path: string) => void;
  isFavorite: (path: string) => boolean;
  moveToTrash: (paths: string[]) => void;
  restoreFromTrash: (paths: string[]) => void;
  removeFromTrash: (paths: string[]) => void;
  isTrashed: (path: string) => boolean;
  createAlbum: (name: string) => Album;
  deleteAlbum: (id: string) => void;
  addToAlbum: (albumId: string, path: string) => void;
  removeFromAlbum: (albumId: string, path: string) => void;
  setCalculatedUsage: (usedBytes: number) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [config, setConfig] = useState<ServerConfig>(() => ({
    baseUrl: normalizeBaseUrl(
      localStorage.getItem(STORAGE_KEYS.baseUrl) ?? (import.meta.env.VITE_API_BASE_URL || '')
    ),
    usePocketBase:
      localStorage.getItem(STORAGE_KEYS.usePocketBase) === 'true' ||
      import.meta.env.VITE_PB_ENABLED === 'true',
  }));

  const [session, setSession] = useState<AuthSession | null>(() => {
    const token = localStorage.getItem(STORAGE_KEYS.token);
    if (!token) return null;
    return {
      token,
      username: localStorage.getItem(STORAGE_KEYS.username) || 'user',
      provider:
        (localStorage.getItem(STORAGE_KEYS.provider) as 'filebrowser' | 'pocketbase' | 'demo') ||
        'filebrowser',
      pbToken: localStorage.getItem(STORAGE_KEYS.pbToken) || undefined,
    };
  });

  const [status, setStatus] = useState<ConnectionStatus>('checking');
  const [usage, setUsage] = useState<StorageUsage>({ used: 0, total: DEFAULT_QUOTA_BYTES });
  const [favorites, setFavorites] = useState<string[]>(() =>
    loadJson<string[]>(STORAGE_KEYS.favorites, [])
  );
  const [albums, setAlbums] = useState<Album[]>(() => loadJson<Album[]>(STORAGE_KEYS.albums, []));
  const [trashPaths, setTrashPaths] = useState<string[]>(() =>
    loadJson<string[]>('gallery_trash_paths', [])
  );
  const [pbReady, setPbReady] = useState(false);

  const updateConfig = useCallback((partial: Partial<ServerConfig>) => {
    setConfig((prev) => {
      const next: ServerConfig = {
        ...prev,
        ...partial,
        baseUrl: partial.baseUrl !== undefined ? normalizeBaseUrl(partial.baseUrl) : prev.baseUrl,
      };
      localStorage.setItem(STORAGE_KEYS.baseUrl, next.baseUrl);
      localStorage.setItem(STORAGE_KEYS.usePocketBase, String(next.usePocketBase));
      return next;
    });
  }, []);

  const verifyConnection = useCallback(
    async (urlOverride?: string): Promise<boolean> => {
      if (session?.provider === 'demo') {
        setStatus('connected');
        return true;
      }
      setStatus('checking');
      const target = urlOverride !== undefined ? normalizeBaseUrl(urlOverride) : config.baseUrl;
      const result = await checkServerHealth(target);
      setStatus(result.ok ? 'connected' : 'offline');
      return result.ok;
    },
    [config.baseUrl, session?.provider]
  );

  const refreshUsage = useCallback(async () => {
    if (!session) return;
    const data = await fetchStorageUsage(config.baseUrl, session.token);
    setUsage((prev) => ({
      used: data.used > 0 ? data.used : prev.used,
      total: data.total || DEFAULT_QUOTA_BYTES,
    }));
  }, [config.baseUrl, session]);

  const setCalculatedUsage = useCallback((usedBytes: number) => {
    setUsage((prev) => (prev.used === 0 || usedBytes > prev.used ? { ...prev, used: usedBytes } : prev));
  }, []);

  useEffect(() => {
    void verifyConnection();
  }, [verifyConnection]);

  useEffect(() => {
    if (session) {
      void refreshUsage();
    }
  }, [session, refreshUsage]);

  const signIn = useCallback(
    async (username: string, password: string, urlOverride?: string) => {
      if (import.meta.env.DEV && username === DEMO_USERNAME && password === DEMO_PASSWORD) {
        localStorage.setItem(STORAGE_KEYS.token, DEMO_TOKEN);
        localStorage.setItem(STORAGE_KEYS.username, DEMO_USERNAME);
        localStorage.setItem(STORAGE_KEYS.provider, 'demo');
        localStorage.removeItem(STORAGE_KEYS.pbToken);
        setStatus('connected');
        setSession({ token: DEMO_TOKEN, username: DEMO_USERNAME, provider: 'demo' });
        return;
      }

      const targetUrl = urlOverride !== undefined ? normalizeBaseUrl(urlOverride) : config.baseUrl;
      if (urlOverride !== undefined) {
        updateConfig({ baseUrl: targetUrl });
      }

      const token = await loginFileBrowser(targetUrl, username, password);
      let pbToken: string | undefined;
      let provider: 'filebrowser' | 'pocketbase' = 'filebrowser';

      if (config.usePocketBase) {
        try {
          const pb = await loginPocketBase(targetUrl, username, password);
          pbToken = pb.token;
          provider = 'pocketbase';
          setPbReady(true);
        } catch {
          // Graceful fallback to FileBrowser-only mode
          setPbReady(false);
        }
      }

      localStorage.setItem(STORAGE_KEYS.token, token);
      localStorage.setItem(STORAGE_KEYS.username, username);
      localStorage.setItem(STORAGE_KEYS.provider, provider);
      if (pbToken) localStorage.setItem(STORAGE_KEYS.pbToken, pbToken);
      else localStorage.removeItem(STORAGE_KEYS.pbToken);

      setStatus('connected');
      setSession({ token, username, provider, pbToken });
    },
    [config.baseUrl, config.usePocketBase, updateConfig]
  );

  const signOut = useCallback(() => {
    localStorage.removeItem(STORAGE_KEYS.token);
    localStorage.removeItem(STORAGE_KEYS.username);
    localStorage.removeItem(STORAGE_KEYS.provider);
    localStorage.removeItem(STORAGE_KEYS.pbToken);
    setSession(null);
    setPbReady(false);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      signOut();
      setStatus('offline');
    });
    return () => setUnauthorizedHandler(null);
  }, [signOut]);

  const toggleFavorite = useCallback((path: string) => {
    setFavorites((prev) => {
      const exists = prev.includes(path);
      const next = exists ? prev.filter((p) => p !== path) : [path, ...prev];
      localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify(next));
      return next;
    });
  }, []);

  const isFavorite = useCallback((path: string) => favorites.includes(path), [favorites]);

  const moveToTrash = useCallback((paths: string[]) => {
    if (!paths.length) return;
    setTrashPaths((prev) => {
      const next = Array.from(new Set([...paths, ...prev]));
      localStorage.setItem('gallery_trash_paths', JSON.stringify(next));
      return next;
    });
  }, []);

  const restoreFromTrash = useCallback((paths: string[]) => {
    if (!paths.length) return;
    const set = new Set(paths);
    setTrashPaths((prev) => {
      const next = prev.filter((p) => !set.has(p));
      localStorage.setItem('gallery_trash_paths', JSON.stringify(next));
      return next;
    });
  }, []);

  const removeFromTrash = useCallback((paths: string[]) => {
    if (!paths.length) return;
    const set = new Set(paths);
    setTrashPaths((prev) => {
      const next = prev.filter((p) => !set.has(p));
      localStorage.setItem('gallery_trash_paths', JSON.stringify(next));
      return next;
    });
  }, []);

  const isTrashed = useCallback((path: string) => trashPaths.includes(path), [trashPaths]);

  const createAlbum = useCallback((name: string): Album => {
    const now = new Date().toISOString();
    const album: Album = {
      id: `alb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim(),
      paths: [],
      createdAt: now,
      updatedAt: now,
      synced: false,
    };
    setAlbums((prev) => {
      const next = [album, ...prev];
      localStorage.setItem(STORAGE_KEYS.albums, JSON.stringify(next));
      return next;
    });
    return album;
  }, []);

  const deleteAlbum = useCallback((id: string) => {
    setAlbums((prev) => {
      const next = prev.filter((a) => a.id !== id);
      localStorage.setItem(STORAGE_KEYS.albums, JSON.stringify(next));
      return next;
    });
  }, []);

  const addToAlbum = useCallback((albumId: string, path: string) => {
    setAlbums((prev) => {
      const next = prev.map((a) => {
        if (a.id !== albumId) return a;
        if (a.paths.includes(path)) return a;
        const paths = [...a.paths, path];
        return {
          ...a,
          paths,
          coverPath: a.coverPath || path,
          updatedAt: new Date().toISOString(),
        };
      });
      localStorage.setItem(STORAGE_KEYS.albums, JSON.stringify(next));
      return next;
    });
  }, []);

  const removeFromAlbum = useCallback((albumId: string, path: string) => {
    setAlbums((prev) => {
      const next = prev.map((a) => {
        if (a.id !== albumId) return a;
        const paths = a.paths.filter((p) => p !== path);
        return {
          ...a,
          paths,
          coverPath: a.coverPath === path ? paths[0] : a.coverPath,
          updatedAt: new Date().toISOString(),
        };
      });
      localStorage.setItem(STORAGE_KEYS.albums, JSON.stringify(next));
      return next;
    });
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      config,
      session,
      status,
      usage,
      favorites,
      albums,
      trashPaths,
      pbReady,
      updateConfig,
      verifyConnection,
      signIn,
      signOut,
      refreshUsage,
      toggleFavorite,
      isFavorite,
      moveToTrash,
      restoreFromTrash,
      removeFromTrash,
      isTrashed,
      createAlbum,
      deleteAlbum,
      addToAlbum,
      removeFromAlbum,
      setCalculatedUsage,
    }),
    [
      config,
      session,
      status,
      usage,
      favorites,
      albums,
      trashPaths,
      pbReady,
      updateConfig,
      verifyConnection,
      signIn,
      signOut,
      refreshUsage,
      toggleFavorite,
      isFavorite,
      moveToTrash,
      restoreFromTrash,
      removeFromTrash,
      isTrashed,
      createAlbum,
      deleteAlbum,
      addToAlbum,
      removeFromAlbum,
      setCalculatedUsage,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
