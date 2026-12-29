import React, { useMemo, useState } from 'react';
import { ArrowLeft, Heart, Layers, Plus, Trash2 } from 'lucide-react';
import type { FileResource } from '../types';
import { useApp } from '../lib/store';
import { MediaThumb } from './MediaThumb';
import { Lightbox } from './Lightbox';

function pathToResource(path: string): FileResource {
  const name = path.split('/').pop() || path;
  const dot = name.lastIndexOf('.');
  return {
    path,
    name,
    size: 0,
    extension: dot >= 0 ? name.slice(dot + 1) : '',
    modified: new Date().toISOString(),
    mode: 0,
    isDir: false,
  };
}

export const AlbumsView: React.FC = () => {
  const {
    config,
    session,
    favorites,
    albums,
    pbReady,
    createAlbum,
    deleteAlbum,
    isFavorite,
    removeFromAlbum,
    toggleFavorite,
  } = useApp();

  const [selectedId, setSelectedId] = useState<'favorites' | string | null>(null);
  const [newName, setNewName] = useState('');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const token = session?.token || '';

  const activeAlbum = useMemo(
    () => (selectedId && selectedId !== 'favorites' ? albums.find((a) => a.id === selectedId) : null),
    [selectedId, albums]
  );

  const activeItems = useMemo(() => {
    const paths = selectedId === 'favorites' ? favorites : activeAlbum?.paths || [];
    return paths.map(pathToResource);
  }, [selectedId, favorites, activeAlbum]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    createAlbum(newName.trim());
    setNewName('');
  };

  if (selectedId) {
    const title = selectedId === 'favorites' ? 'Favorites' : activeAlbum?.name || 'Album';
    return (
      <div className="space-y-5 animate-fade-in">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="rounded-xl bg-[#0F172A] border border-slate-800 p-2 text-slate-300 hover:text-amber-400"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <h1 className="text-xl font-semibold text-slate-100">{title}</h1>
              <p className="text-xs text-slate-400">{activeItems.length} virtual items</p>
            </div>
          </div>

          {activeAlbum && (
            <button
              type="button"
              onClick={() => {
                if (confirm(`Delete album "${activeAlbum.name}"? Files will NOT be deleted.`)) {
                  deleteAlbum(activeAlbum.id);
                  setSelectedId(null);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/10 border border-rose-500/30 px-3 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Album
            </button>
          )}
        </div>

        {activeItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 bg-[#0F172A]/40 py-20 text-center text-xs text-slate-500">
            No items here yet. Open any photo in the Lightbox to add it here.
          </div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2">
            {activeItems.map((item, idx) => (
              <div key={item.path} className="relative group">
                <MediaThumb
                  item={item}
                  baseUrl={config.baseUrl}
                  token={token}
                  favorite={isFavorite(item.path)}
                  onClick={() => setLightboxIndex(idx)}
                />
                <button
                  type="button"
                  onClick={() => {
                    if (selectedId === 'favorites') toggleFavorite(item.path);
                    else if (activeAlbum) removeFromAlbum(activeAlbum.id, item.path);
                  }}
                  className="absolute left-1.5 top-1.5 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] text-slate-200 opacity-0 group-hover:opacity-100 transition-opacity hover:text-rose-400"
                  title="Remove from collection"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}

        {lightboxIndex !== null && (
          <Lightbox
            items={activeItems}
            index={lightboxIndex}
            onClose={() => setLightboxIndex(null)}
            onIndexChange={setLightboxIndex}
            onDeleted={(path) => {
              if (activeAlbum) removeFromAlbum(activeAlbum.id, path);
              if (isFavorite(path)) toggleFavorite(path);
              setLightboxIndex(null);
            }}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-100">Albums</h1>
          <p className="text-xs text-slate-400">
            Virtual collections — zero file duplication on your 2 TB drive ·{' '}
            <span className={pbReady ? 'text-emerald-400' : 'text-amber-400'}>
              {pbReady ? 'PocketBase synced' : 'Local fallback'}
            </span>
          </p>
        </div>

        <form onSubmit={handleCreate} className="flex items-center gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New album name..."
            className="rounded-xl bg-[#0F172A] border border-slate-800 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-amber-500 focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            Create
          </button>
        </form>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
        {/* Favorites Card */}
        <button
          type="button"
          onClick={() => setSelectedId('favorites')}
          className="group flex flex-col overflow-hidden rounded-2xl bg-[#0F172A] border border-slate-800 hover:border-amber-500/50 transition-colors text-left"
        >
          <div className="flex aspect-[4/3] w-full items-center justify-center bg-amber-500/10 text-amber-400">
            <Heart className="h-10 w-10 fill-amber-400/30 transition-transform group-hover:scale-110" />
          </div>
          <div className="p-3.5">
            <div className="text-sm font-semibold text-slate-100">Favorites</div>
            <div className="text-xs text-slate-400">{favorites.length} items</div>
          </div>
        </button>

        {/* User Albums */}
        {albums.map((alb) => (
          <button
            key={alb.id}
            type="button"
            onClick={() => setSelectedId(alb.id)}
            className="group flex flex-col overflow-hidden rounded-2xl bg-[#0F172A] border border-slate-800 hover:border-amber-500/50 transition-colors text-left"
          >
            <div className="flex aspect-[4/3] w-full items-center justify-center bg-slate-800/50 text-slate-400">
              <Layers className="h-9 w-9 transition-transform group-hover:scale-110 group-hover:text-amber-400" />
            </div>
            <div className="p-3.5">
              <div className="truncate text-sm font-semibold text-slate-100">{alb.name}</div>
              <div className="text-xs text-slate-400">{alb.paths.length} items</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};
