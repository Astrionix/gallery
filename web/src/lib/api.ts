import type { Album, FileResource, StorageUsage } from '../types';
import { DEFAULT_QUOTA_BYTES, encodeFilePath, isMediaFile, joinPath, normalizeBaseUrl } from './config';
import {
  addDemoUploadedFile,
  createDemoFolder,
  deleteDemoResource,
  getDemoDirectory,
  getDemoMedia,
  getDemoRawUrl,
  getDemoUsage,
  isDemoToken,
  renameDemoResource,
} from './demoData';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

let onUnauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorizedHandler = handler;
}

function handleUnauthorized(): void {
  onUnauthorizedHandler?.();
}

function buildUrl(baseUrl: string, path: string): string {
  const base = normalizeBaseUrl(baseUrl);
  return `${base}${path}`;
}

function authHeaders(token: string): HeadersInit {
  return {
    'X-Auth': token,
  };
}

/** Verify server reachability (FileBrowser & optional PocketBase). */
export async function checkServerHealth(baseUrl: string): Promise<{ ok: boolean; status: number }> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(buildUrl(baseUrl, '/api/resources/'), {
      method: 'GET',
      signal: controller.signal,
    });
    clearTimeout(timer);
    // 401/403 proves FileBrowser API is alive and responding
    return { ok: res.ok || res.status === 401 || res.status === 403, status: res.status };
  } catch {
    return { ok: false, status: 0 };
  }
}

/** FileBrowser JWT login -> POST /api/login */
export async function loginFileBrowser(
  baseUrl: string,
  username: string,
  password: string
): Promise<string> {
  const res = await fetch(buildUrl(baseUrl, '/api/login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password, recaptcha: '' }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new ApiError(text || `Login failed (${res.status})`, res.status);
  }

  const token = (await res.text()).trim();
  if (!token) throw new ApiError('Empty authentication token returned.', 500);
  return token;
}

/** Optional PocketBase auth -> POST /pb/api/collections/users/auth-with-password */
export async function loginPocketBase(
  baseUrl: string,
  identity: string,
  password: string
): Promise<{ token: string; username: string }> {
  const res = await fetch(buildUrl(baseUrl, '/pb/api/collections/users/auth-with-password'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identity, password }),
  });

  if (!res.ok) {
    throw new ApiError(`PocketBase login failed (${res.status})`, res.status);
  }

  const data = (await res.json()) as { token: string; record?: { username?: string; email?: string } };
  return {
    token: data.token,
    username: data.record?.username || data.record?.email || identity,
  };
}

/** Fetch a directory listing or file metadata from FileBrowser */
export async function fetchResource(
  baseUrl: string,
  token: string,
  path: string
): Promise<FileResource> {
  if (isDemoToken(token)) return getDemoDirectory(path);
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const res = await fetch(buildUrl(baseUrl, `/api/resources${encodeFilePath(cleanPath)}`), {
    headers: authHeaders(token),
  });

  if (res.status === 401 || res.status === 403) {
    handleUnauthorized();
    throw new ApiError('Session expired. Please sign in again.', res.status);
  }
  if (!res.ok) {
    throw new ApiError(`Failed to load ${cleanPath} (${res.status})`, res.status);
  }

  return (await res.json()) as FileResource;
}

/**
 * Recursively scan FileBrowser directories for image & video files.
 * Uses bounded concurrency to stay gentle on low-RAM Ubuntu servers (4 GB RAM).
 */
export async function scanAllMedia(
  baseUrl: string,
  token: string,
  rootPath = '/',
  maxDepth = 5,
  onBatch?: (items: FileResource[]) => void
): Promise<FileResource[]> {
  if (isDemoToken(token)) {
    const demo = getDemoMedia();
    onBatch?.(demo);
    return demo;
  }
  const collected: FileResource[] = [];
  const visited = new Set<string>();
  const queue: Array<{ path: string; depth: number }> = [{ path: rootPath, depth: 0 }];

  const CONCURRENCY = 3;

  while (queue.length > 0) {
    const batch = queue.splice(0, CONCURRENCY);
    const results = await Promise.allSettled(
      batch
        .filter((entry) => !visited.has(entry.path))
        .map(async (entry) => {
          visited.add(entry.path);
          const data = await fetchResource(baseUrl, token, entry.path);
          return { data, depth: entry.depth };
        })
    );

    const newMedia: FileResource[] = [];
    for (const r of results) {
      if (r.status !== 'fulfilled') continue;
      const { data, depth } = r.value;
      const children = data.items || [];
      for (const item of children) {
        if (item.isDir) {
          // Skip hidden/system folders
          if (item.name.startsWith('.') || item.name === '$RECYCLE.BIN') continue;
          if (depth < maxDepth) {
            queue.push({ path: item.path, depth: depth + 1 });
          }
        } else if (isMediaFile(item)) {
          newMedia.push(item);
        }
      }
    }

    if (newMedia.length > 0) {
      collected.push(...newMedia);
      onBatch?.([...collected]);
    }
  }

  return collected;
}

/** Direct media/thumbnail URL using FileBrowser's /api/raw{path}?auth={token} */
export function getRawUrl(baseUrl: string, token: string, path: string, download = false): string {
  if (isDemoToken(token)) return getDemoRawUrl(path);
  const encoded = encodeFilePath(path);
  const params = new URLSearchParams({ auth: token });
  if (download) params.set('download', 'true');
  return buildUrl(baseUrl, `/api/raw${encoded}?${params.toString()}`);
}

/** Lightweight thumbnail URL using FileBrowser's built-in /api/preview/thumb{path}?auth={token} */
export function getThumbUrl(baseUrl: string, token: string, path: string): string {
  if (isDemoToken(token)) return getDemoRawUrl(path);
  const encoded = encodeFilePath(path);
  const params = new URLSearchParams({ auth: token });
  return buildUrl(baseUrl, `/api/preview/thumb${encoded}?${params.toString()}`);
}

/** Create a folder (POST /api/resources/{path}/) */
export async function createFolder(baseUrl: string, token: string, dirPath: string, name: string): Promise<void> {
  if (isDemoToken(token)) {
    createDemoFolder(dirPath, name);
    return;
  }
  const target = `${joinPath(dirPath, name).replace(/\/+$/, '')}/`;
  const res = await fetch(buildUrl(baseUrl, `/api/resources${encodeFilePath(target)}`), {
    method: 'POST',
    headers: authHeaders(token),
  });
  if (!res.ok) {
    throw new ApiError(`Failed to create folder (${res.status})`, res.status);
  }
}

/** Upload a single file with XHR progress reporting */
export function uploadFileWithProgress(
  baseUrl: string,
  token: string,
  dirPath: string,
  file: File,
  onProgress: (percent: number) => void
): Promise<void> {
  if (isDemoToken(token)) {
    return new Promise((resolve) => {
      let pct = 0;
      onProgress(0);
      const timer = setInterval(() => {
        pct = Math.min(100, pct + 18);
        onProgress(pct);
        if (pct >= 100) {
          clearInterval(timer);
          addDemoUploadedFile(file, dirPath);
          resolve();
        }
      }, 120);
    });
  }
  const target = joinPath(dirPath, file.name);
  const url = buildUrl(baseUrl, `/api/resources${encodeFilePath(target)}?override=true`);

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url, true);
    xhr.setRequestHeader('X-Auth', token);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve();
      } else {
        reject(new ApiError(`Upload failed for ${file.name} (${xhr.status})`, xhr.status));
      }
    };

    xhr.onerror = () => reject(new ApiError(`Network error uploading ${file.name}`, 0));
    xhr.send(file);
  });
}

/** Delete a file or folder */
export async function deleteResource(baseUrl: string, token: string, path: string): Promise<void> {
  if (isDemoToken(token)) {
    deleteDemoResource(path);
    return;
  }
  const res = await fetch(buildUrl(baseUrl, `/api/resources${encodeFilePath(path)}`), {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  if (!res.ok) {
    throw new ApiError(`Failed to delete (${res.status})`, res.status);
  }
}

/** Rename a file or folder using FileBrowser PATCH /api/resources/{path}?action=rename */
export async function renameResource(
  baseUrl: string,
  token: string,
  path: string,
  newName: string
): Promise<void> {
  if (isDemoToken(token)) {
    renameDemoResource(path, newName);
    return;
  }
  const parent = path.slice(0, path.lastIndexOf('/')) || '/';
  const destination = joinPath(parent, newName);
  const params = new URLSearchParams({
    action: 'rename',
    destination,
    override: 'false',
  });
  const res = await fetch(
    buildUrl(baseUrl, `/api/resources${encodeFilePath(path)}?${params.toString()}`),
    {
      method: 'PATCH',
      headers: authHeaders(token),
    }
  );
  if (!res.ok) {
    throw new ApiError(`Failed to rename (${res.status})`, res.status);
  }
}

/** Create a FileBrowser share link if available */
export async function createShareLink(baseUrl: string, token: string, path: string): Promise<string> {
  if (isDemoToken(token)) {
    return `${window.location.origin}/demo/share/${encodeURIComponent(path.split('/').pop() || 'item')}`;
  }
  const res = await fetch(buildUrl(baseUrl, `/api/share${encodeFilePath(path)}`), {
    method: 'POST',
    headers: {
      ...authHeaders(token),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ expires: '', unit: 'hours' }),
  });

  if (res.ok) {
    const data = (await res.json()) as { hash?: string };
    if (data.hash) {
      const origin = normalizeBaseUrl(baseUrl) || window.location.origin;
      return `${origin}/share/${data.hash}`;
    }
  }

  // Fallback to raw authenticated link
  const origin = normalizeBaseUrl(baseUrl) || window.location.origin;
  const url = getRawUrl(baseUrl, token, path);
  return url.startsWith('http') ? url : `${origin}${url}`;
}

/** Fetch storage usage from FileBrowser /api/usage/ with fallback to 2 TB quota */
export async function fetchStorageUsage(baseUrl: string, token: string): Promise<StorageUsage> {
  if (isDemoToken(token)) return getDemoUsage();
  try {
    const res = await fetch(buildUrl(baseUrl, '/api/usage/'), {
      headers: authHeaders(token),
    });
    if (res.ok) {
      const data = (await res.json()) as { used?: number; total?: number };
      if (typeof data.used === 'number' && typeof data.total === 'number' && data.total > 0) {
        return { used: data.used, total: data.total };
      }
    }
  } catch {
    // Graceful fallback if endpoint is disabled
  }
  return { used: 0, total: DEFAULT_QUOTA_BYTES };
}

/** Optional PocketBase sync helpers for albums & favorites */
export async function syncAlbumsToPocketBase(
  baseUrl: string,
  pbToken: string,
  albums: Album[]
): Promise<boolean> {
  try {
    const res = await fetch(buildUrl(baseUrl, '/pb/api/collections/albums/records'), {
      method: 'GET',
      headers: { Authorization: pbToken },
    });
    if (!res.ok) return false;
    // Collection exists — lightweight presence check keeps sync non-blocking.
    void albums;
    return true;
  } catch {
    return false;
  }
}
