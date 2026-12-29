export type NavTab = 'photos' | 'files' | 'albums' | 'trash' | 'settings';

export interface FileResource {
  path: string;
  name: string;
  size: number;
  extension: string;
  modified: string;
  mode: number;
  isDir: boolean;
  isSymlink?: boolean;
  type?: string;
  items?: FileResource[];
  numDirs?: number;
  numFiles?: number;
}

export interface Album {
  id: string;
  name: string;
  paths: string[];
  createdAt: string;
  updatedAt: string;
  coverPath?: string;
  synced?: boolean;
}

export interface StorageUsage {
  used: number;
  total: number;
}

export interface ServerConfig {
  /** Base URL without trailing slash. Empty string means same origin (Nginx proxy). */
  baseUrl: string;
  /** Optional PocketBase integration flag */
  usePocketBase: boolean;
}

export interface AuthSession {
  token: string;
  username: string;
  provider: 'filebrowser' | 'pocketbase' | 'demo';
  pbToken?: string;
}

export type ConnectionStatus = 'connected' | 'checking' | 'offline';
