import type { FileResource } from '../types';

export const IMAGE_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'webp',
  'gif',
  'heic',
  'avif',
]);

export const VIDEO_EXTENSIONS = new Set(['mp4', 'mov', 'webm']);

export const MEDIA_EXTENSIONS = new Set([...IMAGE_EXTENSIONS, ...VIDEO_EXTENSIONS]);

/** 20 GB default per-user quota (1 TB / 50 users) in bytes */
export const DEFAULT_QUOTA_BYTES = Number(
  import.meta.env.VITE_STORAGE_QUOTA_BYTES || 20 * 1024 ** 3
);

export const STORAGE_KEYS = {
  token: 'gallery_fb_token',
  username: 'gallery_username',
  provider: 'gallery_auth_provider',
  pbToken: 'gallery_pb_token',
  baseUrl: 'gallery_server_url',
  usePocketBase: 'gallery_use_pb',
  favorites: 'gallery_favorites',
  albums: 'gallery_albums',
} as const;

export function normalizeBaseUrl(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  return trimmed.replace(/\/+$/, '');
}

export function getExtension(filename: string, provided?: string): string {
  if (provided) return provided.replace(/^\./, '').toLowerCase();
  const idx = filename.lastIndexOf('.');
  if (idx === -1) return '';
  return filename.slice(idx + 1).toLowerCase();
}

export function isImageFile(item: Pick<FileResource, 'name' | 'extension' | 'isDir'>): boolean {
  if (item.isDir) return false;
  return IMAGE_EXTENSIONS.has(getExtension(item.name, item.extension));
}

export function isVideoFile(item: Pick<FileResource, 'name' | 'extension' | 'isDir'>): boolean {
  if (item.isDir) return false;
  return VIDEO_EXTENSIONS.has(getExtension(item.name, item.extension));
}

export function isMediaFile(item: Pick<FileResource, 'name' | 'extension' | 'isDir'>): boolean {
  if (item.isDir) return false;
  return MEDIA_EXTENSIONS.has(getExtension(item.name, item.extension));
}

export function encodeFilePath(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return normalized
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

export function joinPath(dir: string, name: string): string {
  const cleanDir = dir === '/' ? '' : dir.replace(/\/+$/, '');
  const cleanName = name.replace(/^\/+/, '');
  return `${cleanDir}/${cleanName}` || '/';
}

export function getParentPath(path: string): string {
  if (!path || path === '/') return '/';
  const cleaned = path.replace(/\/+$/, '');
  const idx = cleaned.lastIndexOf('/');
  return idx <= 0 ? '/' : cleaned.slice(0, idx);
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const exp = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const val = bytes / 1024 ** exp;
  return `${val >= 10 || exp === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[exp]}`;
}

export function formatDateHeader(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Unknown Date';

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((startOfToday - startOfDate) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';

  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  });
}

export function formatDateTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function groupMediaByDate(items: FileResource[]): Array<{ label: string; items: FileResource[] }> {
  const sorted = [...items].sort(
    (a, b) => new Date(b.modified).getTime() - new Date(a.modified).getTime()
  );

  const groups = new Map<string, FileResource[]>();
  for (const item of sorted) {
    const label = formatDateHeader(item.modified);
    const list = groups.get(label);
    if (list) list.push(item);
    else groups.set(label, [item]);
  }

  return Array.from(groups.entries()).map(([label, list]) => ({ label, items: list }));
}
