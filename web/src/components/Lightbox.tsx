import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FolderPlus,
  Heart,
  Info,
  Share2,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
  Check,
} from 'lucide-react';
import type { FileResource } from '../types';
import { formatBytes, formatDateTime, isVideoFile } from '../lib/config';
import { createShareLink, deleteResource, getRawUrl } from '../lib/api';
import { useApp } from '../lib/store';

interface LightboxProps {
  items: FileResource[];
  index: number;
  onClose: () => void;
  onIndexChange: (nextIndex: number) => void;
  onDeleted: (path: string) => void;
}

export const Lightbox: React.FC<LightboxProps> = ({
  items,
  index,
  onClose,
  onIndexChange,
  onDeleted,
}) => {
  const { config, session, isFavorite, toggleFavorite, albums, addToAlbum, createAlbum } = useApp();
  const [showInfo, setShowInfo] = useState(false);
  const [showAlbums, setShowAlbums] = useState(false);
  const [newAlbumName, setNewAlbumName] = useState('');
  const [zoom, setZoom] = useState(1);
  const [copied, setCopied] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const item = items[index];
  const token = session?.token || '';

  useEffect(() => {
    setZoom(1);
    setShowAlbums(false);
  }, [index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && index > 0) onIndexChange(index - 1);
      if (e.key === 'ArrowRight' && index < items.length - 1) onIndexChange(index + 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, items.length, onClose, onIndexChange]);

  if (!item) return null;

  const video = isVideoFile(item);
  const rawUrl = getRawUrl(config.baseUrl, token, item.path);
  const downloadUrl = getRawUrl(config.baseUrl, token, item.path, true);
  const fav = isFavorite(item.path);

  const handleShare = async () => {
    try {
      const link = await createShareLink(config.baseUrl, token, item.path);
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(link);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm(`Delete "${item.name}" from the server?`)) return;
    setDeleting(true);
    try {
      await deleteResource(config.baseUrl, token, item.path);
      onDeleted(item.path);
    } catch {
      alert('Failed to delete file.');
    } finally {
      setDeleting(false);
    }
  };

  const handleCreateAndAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAlbumName.trim()) return;
    const alb = createAlbum(newAlbumName.trim());
    addToAlbum(alb.id, item.path);
    setNewAlbumName('');
  };

  const onTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const delta = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (delta > 60 && index > 0) onIndexChange(index - 1);
    else if (delta < -60 && index < items.length - 1) onIndexChange(index + 1);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#060A14]/95 animate-fade-in">
      {/* Top Toolbar */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800/70 bg-[#0B1120]/90">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
            title="Close"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <div className="truncate text-sm font-medium text-slate-100">{item.name}</div>
            <div className="text-[11px] text-slate-400">
              {index + 1} / {items.length} · {formatBytes(item.size)}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {!video && (
            <>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(1))))}
                className="hidden sm:inline-flex rounded-lg p-2 text-slate-300 hover:bg-slate-800 hover:text-white"
                title="Zoom out"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(3, Number((z + 0.5).toFixed(1))))}
                className="hidden sm:inline-flex rounded-lg p-2 text-slate-300 hover:bg-slate-800 hover:text-white"
                title="Zoom in"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => toggleFavorite(item.path)}
            className={`rounded-lg p-2 transition-colors ${
              fav ? 'text-amber-400 bg-amber-500/15' : 'text-slate-300 hover:bg-slate-800'
            }`}
            title={fav ? 'Remove favorite' : 'Add to favorites'}
          >
            <Heart className={`h-4 w-4 ${fav ? 'fill-amber-400' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => setShowAlbums((v) => !v)}
            className={`rounded-lg p-2 transition-colors ${
              showAlbums ? 'text-amber-400 bg-amber-500/15' : 'text-slate-300 hover:bg-slate-800'
            }`}
            title="Add to album"
          >
            <FolderPlus className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="rounded-lg p-2 text-slate-300 hover:bg-slate-800 hover:text-amber-400 transition-colors"
            title="Copy share link"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Share2 className="h-4 w-4" />}
          </button>

          <a
            href={downloadUrl}
            download={item.name}
            className="rounded-lg p-2 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
            title="Download"
          >
            <Download className="h-4 w-4" />
          </a>

          <button
            type="button"
            onClick={() => setShowInfo((v) => !v)}
            className={`rounded-lg p-2 transition-colors ${
              showInfo ? 'text-amber-400 bg-amber-500/15' : 'text-slate-300 hover:bg-slate-800'
            }`}
            title="File info"
          >
            <Info className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting}
            className="rounded-lg p-2 text-slate-300 hover:bg-rose-500/15 hover:text-rose-400 transition-colors disabled:opacity-50"
            title="Delete"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Main Stage */}
      <div className="relative flex flex-1 min-h-0 overflow-hidden">
        <div
          className="relative flex flex-1 items-center justify-center p-4 overflow-auto"
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          {index > 0 && (
            <button
              type="button"
              onClick={() => onIndexChange(index - 1)}
              className="absolute left-3 top-1/2 -translate-y-1/2 z-10 rounded-full bg-black/50 p-2.5 text-slate-200 hover:bg-black/80 hover:text-amber-400 transition-colors"
              aria-label="Previous"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
          )}

          {video ? (
            <video
              key={item.path}
              src={rawUrl}
              controls
              autoPlay
              playsInline
              className="max-h-full max-w-full rounded-lg shadow-2xl"
            />
          ) : (
            <img
              key={item.path}
              src={rawUrl}
              alt={item.name}
              onDoubleClick={() => setZoom((z) => (z > 1 ? 1 : 2))}
              style={{ transform: `scale(${zoom})` }}
              className="max-h-full max-w-full object-contain transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] select-none cursor-zoom-in"
            />
          )}

          {index < items.length - 1 && (
            <button
              type="button"
              onClick={() => onIndexChange(index + 1)}
              className="absolute right-3 top-1/2 -translate-y-1/2 z-10 rounded-full bg-black/50 p-2.5 text-slate-200 hover:bg-black/80 hover:text-amber-400 transition-colors"
              aria-label="Next"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          )}

          {/* Add to Album Popover */}
          {showAlbums && (
            <div className="absolute right-4 top-4 z-20 w-64 rounded-xl bg-[#0F172A] border border-slate-700 p-3.5 shadow-2xl animate-scale-in">
              <div className="mb-2 text-xs font-semibold text-slate-200">Add to Album</div>
              <div className="max-h-40 space-y-1 overflow-y-auto mb-3">
                {albums.length === 0 ? (
                  <p className="text-[11px] text-slate-500">No albums yet.</p>
                ) : (
                  albums.map((alb) => {
                    const included = alb.paths.includes(item.path);
                    return (
                      <button
                        key={alb.id}
                        type="button"
                        onClick={() => addToAlbum(alb.id, item.path)}
                        className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-800 transition-colors"
                      >
                        <span className="truncate">{alb.name}</span>
                        {included && <Check className="h-3.5 w-3.5 text-amber-400" />}
                      </button>
                    );
                  })
                )}
              </div>
              <form onSubmit={handleCreateAndAdd} className="flex gap-1.5">
                <input
                  type="text"
                  value={newAlbumName}
                  onChange={(e) => setNewAlbumName(e.target.value)}
                  placeholder="New album..."
                  className="flex-1 rounded-lg bg-[#0B1120] border border-slate-700 px-2.5 py-1 text-xs text-slate-100 placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-amber-500 px-2.5 py-1 text-xs font-semibold text-slate-950 hover:bg-amber-400"
                >
                  Add
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Metadata Panel */}
        {showInfo && (
          <aside className="hidden sm:flex w-72 flex-col bg-[#0F172A] border-l border-slate-800 p-5 space-y-4 animate-fade-in">
            <h3 className="text-sm font-semibold text-slate-100">Details</h3>
            <dl className="space-y-3 text-xs">
              <div>
                <dt className="text-slate-500">Filename</dt>
                <dd className="mt-0.5 break-all text-slate-200">{item.name}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Path</dt>
                <dd className="mt-0.5 break-all text-slate-300 font-mono text-[11px]">{item.path}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Size</dt>
                <dd className="mt-0.5 text-slate-200">{formatBytes(item.size)}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Modified</dt>
                <dd className="mt-0.5 text-slate-200">{formatDateTime(item.modified)}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Type</dt>
                <dd className="mt-0.5 uppercase text-amber-400">{item.extension || (video ? 'video' : 'image')}</dd>
              </div>
            </dl>
          </aside>
        )}
      </div>

      {/* Bottom Thumbnail Filmstrip */}
      {items.length > 1 && (
        <div className="flex items-center justify-center gap-1.5 overflow-x-auto border-t border-slate-800/70 bg-[#0B1120]/95 px-4 py-2.5">
          {items.slice(Math.max(0, index - 8), Math.min(items.length, index + 9)).map((thumb) => {
            const thumbIdx = items.findIndex((i) => i.path === thumb.path);
            const active = thumbIdx === index;
            return (
              <button
                key={`strip-${thumb.path}`}
                type="button"
                onClick={() => onIndexChange(thumbIdx)}
                className={`classic-transition h-11 w-11 shrink-0 overflow-hidden rounded-md ${
                  active
                    ? 'ring-2 ring-amber-400 scale-105 opacity-100'
                    : 'opacity-45 hover:opacity-90'
                }`}
              >
                <img
                  src={getRawUrl(config.baseUrl, token, thumb.path)}
                  alt=""
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
