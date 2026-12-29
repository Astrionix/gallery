import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronRight,
  Download,
  File as FileIcon,
  Film,
  Folder,
  FolderPlus,
  Image as ImageIcon,
  Loader2,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type { FileResource } from '../types';
import {
  formatBytes,
  formatDateTime,
  isImageFile,
  isMediaFile,
  isVideoFile,
} from '../lib/config';
import {
  createFolder,
  deleteResource,
  fetchResource,
  getRawUrl,
  renameResource,
  uploadFileWithProgress,
} from '../lib/api';
import { useApp } from '../lib/store';
import { Lightbox } from './Lightbox';

export const FilesView: React.FC = () => {
  const { config, session, usage, refreshUsage } = useApp();
  const [currentPath, setCurrentPath] = useState('/');
  const [items, setItems] = useState<FileResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'folders' | 'images' | 'videos' | 'other'>('all');
  const [uploadProgress, setUploadProgress] = useState<{
    name: string;
    percent: number;
    current: number;
    total: number;
  } | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const token = session?.token || '';

  const loadDir = useCallback(async (path: string) => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const data = await fetchResource(config.baseUrl, token, path);
      const list = [...(data.items || [])].sort((a, b) => {
        if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
      setItems(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load directory.');
    } finally {
      setLoading(false);
    }
  }, [config.baseUrl, token]);

  useEffect(() => {
    void loadDir(currentPath);
  }, [currentPath, loadDir]);

  const breadcrumbs = useMemo(() => {
    const parts = currentPath.split('/').filter(Boolean);
    const crumbs = [{ label: 'Home', path: '/' }];
    let acc = '';
    for (const part of parts) {
      acc += `/${part}`;
      crumbs.push({ label: part, path: acc });
    }
    return crumbs;
  }, [currentPath]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (q && !item.name.toLowerCase().includes(q)) return false;
      if (typeFilter === 'folders') return item.isDir;
      if (typeFilter === 'images') return isImageFile(item);
      if (typeFilter === 'videos') return isVideoFile(item);
      if (typeFilter === 'other') return !item.isDir && !isMediaFile(item);
      return true;
    });
  }, [items, search, typeFilter]);

  const mediaInDir = useMemo(() => filteredItems.filter(isMediaFile), [filteredItems]);

  const handleCreateFolder = async () => {
    const name = prompt('New folder name:');
    if (!name?.trim()) return;
    try {
      await createFolder(config.baseUrl, token, currentPath, name.trim());
      await loadDir(currentPath);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to create folder.');
    }
  };

  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const incomingBytes = files.reduce((sum, f) => sum + (f.size || 0), 0);
    if (usage.total > 0 && usage.used + incomingBytes > usage.total) {
      setError('Storage limit reached (20 GB per user). Free up space to upload more files.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    try {
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i];
        setUploadProgress({ name: file.name, percent: 0, current: i + 1, total: files.length });
        await uploadFileWithProgress(config.baseUrl, token, currentPath, file, (percent) => {
          setUploadProgress({ name: file.name, percent, current: i + 1, total: files.length });
        });
      }
      await loadDir(currentPath);
      void refreshUsage();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadProgress(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRename = async (item: FileResource) => {
    const nextName = prompt('Rename to:', item.name);
    if (!nextName?.trim() || nextName.trim() === item.name) return;
    try {
      await renameResource(config.baseUrl, token, item.path, nextName.trim());
      await loadDir(currentPath);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Rename failed.');
    }
  };

  const handleDelete = async (item: FileResource) => {
    if (!confirm(`Delete "${item.name}"?`)) return;
    try {
      await deleteResource(config.baseUrl, token, item.path);
      await loadDir(currentPath);
      void refreshUsage();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const openItem = (item: FileResource) => {
    if (item.isDir) {
      setCurrentPath(item.path);
      setSearch('');
      return;
    }
    if (isMediaFile(item)) {
      const idx = mediaInDir.findIndex((m) => m.path === item.path);
      if (idx >= 0) setLightboxIndex(idx);
      return;
    }
    window.open(getRawUrl(config.baseUrl, token, item.path), '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-100">Files</h1>
          <p className="text-xs text-slate-400">Browse and manage /mnt/storage/cloud</p>
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            onChange={handleUploadFiles}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors"
          >
            <Upload className="h-3.5 w-3.5" />
            Upload
          </button>
          <button
            type="button"
            onClick={handleCreateFolder}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F172A] border border-slate-800 px-3 py-2 text-xs font-medium text-slate-200 hover:border-amber-500/50 hover:text-amber-400 transition-colors"
          >
            <FolderPlus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">New Folder</span>
          </button>
          <button
            type="button"
            onClick={() => loadDir(currentPath)}
            className="rounded-xl bg-[#0F172A] border border-slate-800 p-2 text-slate-300 hover:border-amber-500/50 hover:text-amber-400 transition-colors"
            title="Refresh"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Upload Progress Bar */}
      {uploadProgress && (
        <div className="rounded-xl bg-[#0F172A] border border-amber-500/30 p-3.5">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="truncate font-medium text-slate-200">
              Uploading ({uploadProgress.current}/{uploadProgress.total}): {uploadProgress.name}
            </span>
            <span className="text-amber-400 font-semibold">{uploadProgress.percent}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full bg-amber-500 transition-all duration-150"
              style={{ width: `${uploadProgress.percent}%` }}
            />
          </div>
        </div>
      )}

      {/* Breadcrumbs */}
      <div className="flex flex-wrap items-center gap-1 text-xs text-slate-400">
        {breadcrumbs.map((crumb, idx) => (
          <React.Fragment key={crumb.path}>
            {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-slate-600" />}
            <button
              type="button"
              onClick={() => setCurrentPath(crumb.path)}
              className={`rounded-md px-2 py-1 transition-colors ${
                idx === breadcrumbs.length - 1
                  ? 'bg-slate-800/80 text-amber-400 font-medium'
                  : 'hover:bg-slate-800/50 hover:text-slate-100'
              }`}
            >
              {crumb.label}
            </button>
          </React.Fragment>
        ))}
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search files in this folder..."
            className="w-full rounded-xl bg-[#0F172A] border border-slate-800 pl-9 pr-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-amber-500 focus:outline-none"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) =>
            setTypeFilter(e.target.value as 'all' | 'folders' | 'images' | 'videos' | 'other')
          }
          className="rounded-xl bg-[#0F172A] border border-slate-800 px-3 py-2 text-xs text-slate-200 focus:border-amber-500 focus:outline-none"
        >
          <option value="all">All types</option>
          <option value="folders">Folders</option>
          <option value="images">Images</option>
          <option value="videos">Videos</option>
          <option value="other">Other files</option>
        </select>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* Listing */}
      <div className="overflow-hidden rounded-2xl bg-[#0F172A] border border-slate-800/90">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-5 w-5 animate-spin text-amber-400" />
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="py-16 text-center text-xs text-slate-500">This folder is empty.</div>
        ) : (
          <div className="divide-y divide-slate-800/70">
            {filteredItems.map((item) => {
              const Icon = item.isDir
                ? Folder
                : isImageFile(item)
                  ? ImageIcon
                  : isVideoFile(item)
                    ? Film
                    : FileIcon;

              return (
                <div
                  key={item.path}
                  className="group flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-800/40 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => openItem(item)}
                    className="flex flex-1 items-center gap-3 min-w-0 text-left"
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                        item.isDir
                          ? 'bg-amber-500/15 text-amber-400'
                          : 'bg-slate-800/80 text-slate-300'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-slate-100">{item.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {item.isDir ? 'Folder' : formatBytes(item.size)} · {formatDateTime(item.modified)}
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                    {!item.isDir && (
                      <a
                        href={getRawUrl(config.baseUrl, token, item.path, true)}
                        download={item.name}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-700 hover:text-white"
                        title="Download"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => handleRename(item)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-700 hover:text-amber-400"
                      title="Rename"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-400"
                      title="Delete"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {lightboxIndex !== null && (
        <Lightbox
          items={mediaInDir}
          index={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onIndexChange={setLightboxIndex}
          onDeleted={() => {
            void loadDir(currentPath);
            setLightboxIndex(null);
          }}
        />
      )}
    </div>
  );
};
