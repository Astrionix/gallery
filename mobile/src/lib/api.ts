import * as FileSystem from 'expo-file-system';
import type { FileResource, StorageUsage } from '../types';
import {
  DEFAULT_QUOTA_BYTES,
  encodeFilePath,
  isMediaFile,
  joinPath,
  normalizeBaseUrl,
} from './format';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function buildUrl(baseUrl: string, path: string): string {
  return `${normalizeBaseUrl(baseUrl)}${path}`;
}

export async function verifyServer(baseUrl: string): Promise<{ ok: boolean; status: number }> {
  const normalized = normalizeBaseUrl(baseUrl);
  if (!normalized || !/^https?:\/\//i.test(normalized)) {
    return { ok: false, status: 0 };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(`${normalized}/api/resources/`, {
      method: 'GET',
      signal: controller.signal,
    });
    clearTimeout(timer);
    return { ok: res.ok || res.status === 401 || res.status === 403, status: res.status };
  } catch {
    clearTimeout(timer);
    return { ok: false, status: 0 };
  }
}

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
  if (!token) throw new ApiError('Empty auth token returned.', 500);
  return token;
}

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

export async function fetchResource(
  baseUrl: string,
  token: string,
  path: string
): Promise<FileResource> {
  const clean = path.startsWith('/') ? path : `/${path}`;
  const res = await fetch(buildUrl(baseUrl, `/api/resources${encodeFilePath(clean)}`), {
    headers: { 'X-Auth': token },
  });
  if (!res.ok) {
    throw new ApiError(`Failed to load ${clean} (${res.status})`, res.status);
  }
  return (await res.json()) as FileResource;
}

export async function scanAllMedia(
  baseUrl: string,
  token: string,
  rootPath = '/',
  maxDepth = 5
): Promise<FileResource[]> {
  const collected: FileResource[] = [];
  const visited = new Set<string>();
  const queue: Array<{ path: string; depth: number }> = [{ path: rootPath, depth: 0 }];

  while (queue.length > 0) {
    const batch = queue.splice(0, 3);
    const settled = await Promise.allSettled(
      batch
        .filter((b) => !visited.has(b.path))
        .map(async (b) => {
          visited.add(b.path);
          return { data: await fetchResource(baseUrl, token, b.path), depth: b.depth };
        })
    );
    for (const r of settled) {
      if (r.status !== 'fulfilled') continue;
      for (const item of r.value.data.items || []) {
        if (item.isDir) {
          if (item.name.startsWith('.')) continue;
          if (r.value.depth < maxDepth) queue.push({ path: item.path, depth: r.value.depth + 1 });
        } else if (isMediaFile(item)) {
          collected.push(item);
        }
      }
    }
  }
  return collected;
}

export function getRawUrl(baseUrl: string, token: string, path: string, download = false): string {
  const encoded = encodeFilePath(path);
  const query = `auth=${encodeURIComponent(token)}${download ? '&download=true' : ''}`;
  return buildUrl(baseUrl, `/api/raw${encoded}?${query}`);
}

export async function createFolder(
  baseUrl: string,
  token: string,
  dirPath: string,
  name: string
): Promise<void> {
  const target = `${joinPath(dirPath, name).replace(/\/+$/, '')}/`;
  const res = await fetch(buildUrl(baseUrl, `/api/resources${encodeFilePath(target)}`), {
    method: 'POST',
    headers: { 'X-Auth': token },
  });
  if (!res.ok) {
    throw new ApiError(`Failed to create folder (${res.status})`, res.status);
  }
}

/** Ensure nested folders exist (e.g., /CameraBackup/2026/12) before uploading */
export async function ensureDirectoryPath(
  baseUrl: string,
  token: string,
  dirPath: string
): Promise<void> {
  const parts = dirPath.split('/').filter(Boolean);
  let current = '/';
  for (const part of parts) {
    const next = joinPath(current, part);
    try {
      await fetchResource(baseUrl, token, next);
    } catch {
      // Folder missing — create it
      await fetch(buildUrl(baseUrl, `/api/resources${encodeFilePath(next)}/`), {
        method: 'POST',
        headers: { 'X-Auth': token },
      });
    }
    current = next;
  }
}

/** Upload a local file URI via binary POST to FileBrowser /api/resources/ with progress */
export async function uploadLocalFile(
  baseUrl: string,
  token: string,
  targetDir: string,
  fileName: string,
  localUri: string,
  onProgress: (percent: number) => void
): Promise<void> {
  await ensureDirectoryPath(baseUrl, token, targetDir);
  const targetPath = joinPath(targetDir, fileName);
  const url = buildUrl(baseUrl, `/api/resources${encodeFilePath(targetPath)}?override=true`);

  const task = FileSystem.createUploadTask(
    url,
    localUri,
    {
      httpMethod: 'POST',
      uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
      headers: {
        'X-Auth': token,
      },
    },
    (progress) => {
      if (progress.totalBytesExpectedToSend > 0) {
        onProgress(
          Math.round((progress.totalBytesSent / progress.totalBytesExpectedToSend) * 100)
        );
      }
    }
  );

  const result = await task.uploadAsync();
  if (!result || result.status < 200 || result.status >= 300) {
    throw new ApiError(`Upload failed (${result?.status || 0})`, result?.status || 0);
  }
  onProgress(100);
}

export async function deleteResource(baseUrl: string, token: string, path: string): Promise<void> {
  const res = await fetch(buildUrl(baseUrl, `/api/resources${encodeFilePath(path)}`), {
    method: 'DELETE',
    headers: { 'X-Auth': token },
  });
  if (!res.ok) throw new ApiError(`Delete failed (${res.status})`, res.status);
}

export async function renameResource(
  baseUrl: string,
  token: string,
  path: string,
  newName: string
): Promise<void> {
  const parent = path.slice(0, path.lastIndexOf('/')) || '/';
  const destination = joinPath(parent, newName);
  const url = buildUrl(
    baseUrl,
    `/api/resources${encodeFilePath(path)}?action=rename&destination=${encodeURIComponent(
      destination
    )}&override=false`
  );
  const res = await fetch(url, {
    method: 'PATCH',
    headers: { 'X-Auth': token },
  });
  if (!res.ok) throw new ApiError(`Rename failed (${res.status})`, res.status);
}

export async function fetchStorageUsage(baseUrl: string, token: string): Promise<StorageUsage> {
  try {
    const res = await fetch(buildUrl(baseUrl, '/api/usage/'), {
      headers: { 'X-Auth': token },
    });
    if (res.ok) {
      const data = (await res.json()) as { used?: number; total?: number };
      if (typeof data.used === 'number' && typeof data.total === 'number' && data.total > 0) {
        return { used: data.used, total: data.total };
      }
    }
  } catch {
    // ignore
  }
  return { used: 0, total: DEFAULT_QUOTA_BYTES };
}
