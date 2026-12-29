import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  FolderPlus,
  Heart,
  Images,
  Loader2,
  RefreshCw,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import type { FileResource } from '../types';
import { formatDateHeader, groupMediaByDate, isImageFile, isVideoFile } from '../lib/config';
import { getRawUrl, scanAllMedia, uploadFileWithProgress } from '../lib/api';
import { useApp } from '../lib/store';
import { MediaThumb } from './MediaThumb';
import { Lightbox } from './Lightbox';

interface PhotosViewProps {
  searchQuery?: string;
  incomingFiles?: File[];
  onIncomingHandled?: () => void;
}

export const PhotosView: React.FC<PhotosViewProps> = ({
  searchQuery = '',
  incomingFiles,
  onIncomingHandled,
}) => {
  const {
    config,
    session,
    isFavorite,
    toggleFavorite,
    isTrashed,
    moveToTrash,
    restoreFromTrash,
    albums,
    addToAlbum,
    createAlbum,
    usage,
    setCalculatedUsage,
    refreshUsage,
  } = useApp();

  const [media, setMedia] = useState<FileResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [filter, setFilter] = useState<'all' | 'photos' | 'videos'>('all');
  const [error, setError] = useState('');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // Multi-select state
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set());
  const [showBulkAlbums, setShowBulkAlbums] = useState(false);
  const [newAlbumName, setNewAlbumName] = useState('');

  // Drag-and-drop & upload state
  const [isDragging, setIsDragging] = useState(false);
  const [toast, setToast] = useState<{ message: string; undoPaths?: string[] } | null>(null);
  const [uploadState, setUploadState] = useState<{
    name: string;
    percent: number;
    current: number;
    total: number;
    done?: boolean;
  } | null>(null);

  const token = session?.token || '';

  const loadMedia = useCallback(async () => {
    if (!token) return;
    setError('');
    setScanning(true);
    try {
      const results = await scanAllMedia(config.baseUrl, token, '/', 5, (batch) => {
        setMedia(batch);
      });
      setMedia(results);
      const totalBytes = results.reduce((sum, f) => sum + (f.size || 0), 0);
      setCalculatedUsage(totalBytes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load photos.');
    } finally {
      setLoading(false);
      setScanning(false);
    }
  }, [config.baseUrl, token, setCalculatedUsage]);

  useEffect(() => {
    void loadMedia();
  }, [loadMedia]);

  const handleUploadFiles = useCallback(
    async (files: File[]) => {
      if (!files.length || !token) return;
      const incomingBytes = files.reduce((sum, f) => sum + (f.size || 0), 0);
      if (usage.total > 0 && usage.used + incomingBytes > usage.total) {
        setError('Storage limit reached (20 GB per user). Delete items from Trash to free space.');
        return;
      }
      const now = new Date();
      const targetDir = `/CameraBackup/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}`;
      setError('');
      try {
        for (let i = 0; i < files.length; i += 1) {
          const file = files[i];
          setUploadState({ name: file.name, percent: 0, current: i + 1, total: files.length });
          await uploadFileWithProgress(config.baseUrl, token, targetDir, file, (percent) => {
            setUploadState({ name: file.name, percent, current: i + 1, total: files.length });
          });
        }
        await loadMedia();
        void refreshUsage();
        setUploadState({
          name: files.length === 1 ? files[0].name : `${files.length} items uploaded`,
          percent: 100,
          current: files.length,
          total: files.length,
          done: true,
        });
        setTimeout(() => {
          setUploadState((prev) => (prev?.done ? null : prev));
        }, 3000);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Upload failed.');
        setUploadState(null);
      }
    },
    [config.baseUrl, token, usage.total, usage.used, loadMedia, refreshUsage]
  );

  useEffect(() => {
    if (incomingFiles && incomingFiles.length > 0) {
      void handleUploadFiles(incomingFiles);
      onIncomingHandled?.();
    }
  }, [incomingFiles, handleUploadFiles, onIncomingHandled]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return media.filter((item) => {
      if (isTrashed(item.path)) return false;
      if (filter === 'photos' && !isImageFile(item)) return false;
      if (filter === 'videos' && !isVideoFile(item)) return false;
      if (q) {
        const hay = `${item.name} ${item.path} ${formatDateHeader(item.modified)}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [media, filter, searchQuery, isTrashed]);

  const groups = useMemo(() => groupMediaByDate(filtered), [filtered]);
  const flatOrdered = useMemo(() => groups.flatMap((g) => g.items), [groups]);

  const indexMap = useMemo(() => {
    const map = new Map<string, number>();
    flatOrdered.forEach((item, idx) => map.set(item.path, idx));
    return map;
  }, [flatOrdered]);

  const memories = useMemo(() => {
    if (searchQuery.trim() || filter !== 'all' || selectedPaths.size > 0) return [];
    return flatOrdered.slice(0, 4);
  }, [flatOrdered, searchQuery, filter, selectedPaths.size]);

  const selectionMode = selectedPaths.size > 0;

  const toggleSelect = (path: string) => {
    setSelectedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const clearSelection = () => {
    setSelectedPaths(new Set());
    setShowBulkAlbums(false);
  };

  const showToast = (message: string, undoPaths?: string[]) => {
    setToast({ message, undoPaths });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4000);
  };

  const handleBulkFavorite = () => {
    const count = selectedPaths.size;
    for (const path of selectedPaths) {
      if (!isFavorite(path)) toggleFavorite(path);
    }
    clearSelection();
    showToast(`Added ${count} ${count === 1 ? 'item' : 'items'} to Favorites`);
  };

  const handleBulkTrash = () => {
    const paths = Array.from(selectedPaths);
    moveToTrash(paths);
    clearSelection();
    showToast(`Moved ${paths.length} ${paths.length === 1 ? 'item' : 'items'} to Trash`, paths);
  };

  const handleBulkAddAlbum = (albumId: string) => {
    for (const path of selectedPaths) addToAlbum(albumId, path);
    clearSelection();
  };

  const handleBulkCreateAlbum = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAlbumName.trim()) return;
    const alb = createAlbum(newAlbumName.trim());
    handleBulkAddAlbum(alb.id);
    setNewAlbumName('');
  };

  const handleDeleted = (path: string) => {
    setMedia((prev) => prev.filter((item) => item.path !== path));
    setLightboxIndex((current) => {
      if (current === null) return null;
      if (flatOrdered.length <= 1) return null;
      return Math.min(current, flatOrdered.length - 2);
    });
  };

  return (
    <div
      className="relative space-y-6 animate-fade-in min-h-[70vh]"
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDragging) setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        const files = Array.from(e.dataTransfer.files || []).filter(
          (f) => f.type.startsWith('image/') || f.type.startsWith('video/')
        );
        if (files.length) void handleUploadFiles(files);
      }}
    >
      {/* Drag-and-drop overlay */}
      {isDragging && (
        <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-[#0B1120]/85 border-2 border-dashed border-amber-400 m-4 rounded-3xl animate-fade-in">
          <div className="text-center">
            <UploadCloud className="mx-auto h-12 w-12 text-amber-400 mb-3" />
            <p className="text-lg font-semibold text-slate-100">Drop photos &amp; videos to upload</p>
            <p className="text-xs text-slate-400 mt-1">Saved automatically to your camera backup folder</p>
          </div>
        </div>
      )}

      {/* Selection Action Bar OR Filter Bar */}
      {selectionMode ? (
        <div className="sticky top-16 z-20 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#162036] border border-amber-500/30 px-4 py-2.5 shadow-xl animate-fade-in">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={clearSelection}
              className="rounded-full p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
              title="Clear selection"
            >
              <X className="h-4 w-4" />
            </button>
            <span className="text-sm font-semibold text-slate-100">
              {selectedPaths.size} selected
            </span>
          </div>

          <div className="relative flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleBulkFavorite}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 hover:text-amber-300"
            >
              <Heart className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Favorite</span>
            </button>
            <button
              type="button"
              onClick={() => setShowBulkAlbums((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 hover:text-amber-300"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Album</span>
            </button>
            <button
              type="button"
              onClick={handleBulkTrash}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/15"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Move to Trash</span>
            </button>

            {showBulkAlbums && (
              <div className="absolute right-0 top-11 z-30 w-60 rounded-xl bg-[#0F172A] border border-slate-700 p-3 shadow-2xl animate-scale-in">
                <div className="mb-2 text-xs font-semibold text-slate-200">Add to album</div>
                <div className="max-h-36 overflow-y-auto space-y-1 mb-2.5">
                  {albums.map((alb) => (
                    <button
                      key={alb.id}
                      type="button"
                      onClick={() => handleBulkAddAlbum(alb.id)}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
                    >
                      <span className="truncate">{alb.name}</span>
                      <Check className="h-3.5 w-3.5 text-amber-400 opacity-70" />
                    </button>
                  ))}
                  {albums.length === 0 && (
                    <p className="text-[11px] text-slate-500">No albums yet.</p>
                  )}
                </div>
                <form onSubmit={handleBulkCreateAlbum} className="flex gap-1.5">
                  <input
                    type="text"
                    value={newAlbumName}
                    onChange={(e) => setNewAlbumName(e.target.value)}
                    placeholder="New album..."
                    className="flex-1 rounded-lg bg-[#0B1120] border border-slate-700 px-2.5 py-1 text-xs text-slate-100 placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-amber-500 px-2.5 py-1 text-xs font-semibold text-slate-950"
                  >
                    Add
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3 px-1">
          <div className="inline-flex rounded-full bg-[#0F172A] border border-slate-800/80 p-0.5 text-xs">
            {(['all', 'photos', 'videos'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`classic-transition rounded-full px-3.5 py-1.5 font-medium capitalize ${
                  filter === tab
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline text-xs text-slate-500">
              {filtered.length} {filtered.length === 1 ? 'item' : 'items'}
              {scanning ? ' · syncing...' : ''}
            </span>
            <button
              type="button"
              onClick={loadMedia}
              disabled={scanning}
              className="classic-transition rounded-full p-2 text-slate-400 hover:bg-slate-800/70 hover:text-amber-400 disabled:opacity-50"
              title="Refresh timeline"
            >
              <RefreshCw className={`h-4 w-4 ${scanning ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      )}

      {/* Floating Google Photos-style Upload Progress Card */}
      {uploadState && (
        <div className="fixed bottom-20 md:bottom-6 right-4 z-40 w-80 max-w-[calc(100vw-2rem)] classic-surface rounded-2xl p-4 shadow-2xl border border-amber-500/25 animate-scale-in">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2 min-w-0">
              {uploadState.done ? (
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
                  <Check className="h-3.5 w-3.5" />
                </span>
              ) : (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-amber-400" />
              )}
              <span className="text-xs font-semibold text-slate-100 truncate">
                {uploadState.done
                  ? 'Upload complete'
                  : `Uploading ${uploadState.current} of ${uploadState.total}`}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span
                className={`text-xs font-semibold ${
                  uploadState.done ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {uploadState.percent}%
              </span>
              <button
                type="button"
                onClick={() => setUploadState(null)}
                className="rounded-full p-0.5 text-slate-400 hover:text-slate-100"
                aria-label="Close"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <p className="truncate text-[11px] text-slate-400 mb-2.5">{uploadState.name}</p>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full rounded-full transition-all duration-200 ease-out ${
                uploadState.done ? 'bg-emerald-400' : 'bg-amber-500'
              }`}
              style={{ width: `${uploadState.percent}%` }}
            />
          </div>
        </div>
      )}

      {/* Memories / Highlights Strip */}
      {memories.length >= 2 && (
        <section className="px-1">
          <div className="flex gap-3 overflow-x-auto pb-1">
            {memories.map((item) => (
              <button
                key={`mem-${item.path}`}
                type="button"
                onClick={() => setLightboxIndex(indexMap.get(item.path) ?? 0)}
                className="group relative h-44 w-36 sm:h-52 sm:w-44 shrink-0 overflow-hidden rounded-2xl bg-[#0F172A] ring-1 ring-inset ring-white/[0.06] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <img
                  src={getRawUrl(config.baseUrl, token, item.path)}
                  alt={item.name}
                  className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                <div className="absolute bottom-3 left-3 right-3">
                  <div className="text-[11px] font-medium text-amber-300/95">
                    {formatDateHeader(item.modified)}
                  </div>
                  <div className="truncate text-[13px] font-semibold text-white">
                    {item.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ')}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {error && (
        <div className="mx-1 rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      {loading && media.length === 0 ? (
        <div className="space-y-6 px-1">
          <div>
            <div className="h-4 w-20 rounded-md skeleton-tile mb-3" />
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-1">
              {Array.from({ length: 12 }).map((_, i) => (
                <div key={i} className="aspect-square rounded-[3px] skeleton-tile" />
              ))}
            </div>
          </div>
          <div>
            <div className="h-4 w-28 rounded-md skeleton-tile mb-3" />
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-1">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="aspect-square rounded-[3px] skeleton-tile" />
              ))}
            </div>
          </div>
        </div>
      ) : groups.length === 0 ? (
        <div className="mx-1 flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-[#0F172A]/40 py-20 px-4 text-center">
          <Images className="h-10 w-10 text-slate-600 mb-3" />
          <p className="text-sm font-medium text-slate-300">
            {searchQuery.trim() ? 'No matching photos found' : 'No photos or videos yet'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {searchQuery.trim()
              ? 'Try a different filename or clear your search.'
              : 'Click Upload or drag and drop photos right here.'}
          </p>
        </div>
      ) : (
        <div className="relative space-y-6">
          {/* Right-edge Timeline Scrubber */}
          {groups.length >= 2 && (
            <div className="hidden lg:flex fixed right-3 top-1/2 -translate-y-1/2 z-20 flex-col items-end gap-1">
              {groups.map((group) => (
                <button
                  key={`jump-${group.label}`}
                  type="button"
                  onClick={() => {
                    const el = document.getElementById(`group-${group.label.replace(/\s+/g, '-')}`);
                    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="classic-transition rounded-full bg-[#0F172A]/85 border border-slate-800/80 px-2.5 py-0.5 text-[10.5px] font-medium text-slate-400 hover:border-amber-500/50 hover:text-amber-300"
                >
                  {group.label}
                </button>
              ))}
            </div>
          )}

          {groups.map((group) => (
            <section key={group.label} id={`group-${group.label.replace(/\s+/g, '-')}`} className="scroll-mt-20">
              <h2 className="sticky top-16 z-10 px-1 py-2.5 bg-[#0B1120]/90 text-[14px] font-medium tracking-[-0.01em] text-slate-100 flex items-center gap-2">
                <span>{group.label}</span>
                <span className="text-[11px] font-normal text-slate-500">{group.items.length}</span>
              </h2>
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-1">
                {group.items.map((item) => (
                  <MediaThumb
                    key={item.path}
                    item={item}
                    baseUrl={config.baseUrl}
                    token={token}
                    favorite={isFavorite(item.path)}
                    selected={selectedPaths.has(item.path)}
                    selectionMode={selectionMode}
                    onToggleSelect={() => toggleSelect(item.path)}
                    onToggleFavorite={() => toggleFavorite(item.path)}
                    onClick={() => setLightboxIndex(indexMap.get(item.path) ?? 0)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Subtle Bottom Toast with Undo */}
      {toast && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 rounded-full bg-[#162036] border border-slate-700 px-4 py-2.5 text-xs font-medium text-slate-100 shadow-2xl animate-fade-in">
          <span>{toast.message}</span>
          {toast.undoPaths && (
            <button
              type="button"
              onClick={() => {
                restoreFromTrash(toast.undoPaths!);
                setToast(null);
              }}
              className="font-semibold text-amber-400 hover:text-amber-300"
            >
              Undo
            </button>
          )}
        </div>
      )}

      {lightboxIndex !== null && (
        <Lightbox
          items={flatOrdered}
          index={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onIndexChange={setLightboxIndex}
          onDeleted={handleDeleted}
        />
      )}
    </div>
  );
};
