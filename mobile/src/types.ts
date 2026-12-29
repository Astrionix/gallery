export type MobileTab = 'photos' | 'files' | 'albums' | 'backup' | 'settings';

export interface FileResource {
  path: string;
  name: string;
  size: number;
  extension: string;
  modified: string;
  mode: number;
  isDir: boolean;
  items?: FileResource[];
}

export interface Album {
  id: string;
  name: string;
  paths: string[];
  createdAt: string;
  updatedAt: string;
}

export interface AuthSession {
  token: string;
  username: string;
  provider: 'filebrowser' | 'pocketbase';
  pbToken?: string;
}

export interface StorageUsage {
  used: number;
  total: number;
}

export type UploadStatus = 'queued' | 'uploading' | 'done' | 'failed';

export interface UploadJob {
  id: string;
  assetId?: string;
  localUri: string;
  fileName: string;
  targetDir: string;
  size?: number;
  progress: number;
  status: UploadStatus;
  error?: string;
  createdAt: string;
}
