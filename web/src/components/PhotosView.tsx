import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Images, Loader2, RefreshCw } from 'lucide-react';
import type { FileResource } from '../types';
import { groupMediaByDate, isImageFile, isVideoFile } from '../lib/config';
import { scanAllMedia } from '../lib/api';
import { useApp } from '../lib/store';
import { MediaThumb } from './MediaThumb';
import { Lightbox } from './Lightbox';

export const PhotosView: React.FC = () => {
  const { config, session, isFavorite, setCalculatedUsage } = useApp();
  const [media, setMedia] = useState<FileResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [filter, setFilter] = useState<'all' | 'photos' | 'videos'>('all');
  const [error, setError] = useState('');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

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

  const filtered = useMemo(() => {
    if (filter === 'photos') return media.filter(isImageFile);
    if (filter === 'videos') return media.filter(isVideoFile);
    return media;
  }, [media, filter]);

  const groups = useMemo(() => groupMediaByDate(filtered), [filtered]);

  const flatOrdered = useMemo(
    () => groups.flatMap((g) => g.items),
    [groups]
  );

  const indexMap = useMemo(() => {
    const map = new Map<string, number>();
    flatOrdered.forEach((item, idx) => map.set(item.path, idx));
    return map;
  }, [flatOrdered]);

  const handleDeleted = (path: string) => {
    setMedia((prev) => prev.filter((item) => item.path !== path));
    setLightboxIndex((current) => {
      if (current === null) return null;
      if (flatOrdered.length <= 1) return null;
      return Math.min(current, flatOrdered.length - 2);
    });
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-100">Photos</h1>
          <p className="text-xs text-slate-400">
            {filtered.length} {filtered.length === 1 ? 'item' : 'items'}
            {scanning ? ' · scanning library...' : ''}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl bg-[#0F172A] border border-slate-800 p-0.5 text-xs">
            {(['all', 'photos', 'videos'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`rounded-lg px-3 py-1.5 font-medium capitalize transition-colors ${
                  filter === tab
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={loadMedia}
            disabled={scanning}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F172A] border border-slate-800 px-3 py-2 text-xs font-medium text-slate-300 hover:border-amber-500/50 hover:text-amber-400 transition-colors disabled:opacity-50"
            title="Refresh timeline"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${scanning ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      {loading && media.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-slate-400">
          <Loader2 className="h-6 w-6 animate-spin text-amber-400 mb-3" />
          <p className="text-sm">Loading your photos timeline...</p>
        </div>
      ) : groups.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-[#0F172A]/40 py-20 px-4 text-center">
          <Images className="h-10 w-10 text-slate-600 mb-3" />
          <p className="text-sm font-medium text-slate-300">No photos or videos found</p>
          <p className="mt-1 text-xs text-slate-500">
            Upload media in the Files tab or back up from the Gallery mobile app.
          </p>
        </div>
      ) : (
        <div className="space-y-9">
          {groups.map((group) => (
            <section key={group.label}>
              <h2 className="sticky top-12 md:top-0 z-10 -mx-1 px-1 py-2.5 mb-2 bg-[#0B1120]/90 text-[13.5px] font-semibold tracking-[-0.01em] text-slate-200 flex items-center gap-2">
                <span>{group.label}</span>
                <span className="text-[11px] font-medium text-slate-500">{group.items.length}</span>
              </h2>
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2 sm:gap-2.5">
                {group.items.map((item) => (
                  <MediaThumb
                    key={item.path}
                    item={item}
                    baseUrl={config.baseUrl}
                    token={token}
                    favorite={isFavorite(item.path)}
                    onClick={() => setLightboxIndex(indexMap.get(item.path) ?? 0)}
                  />
                ))}
              </div>
            </section>
          ))}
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
