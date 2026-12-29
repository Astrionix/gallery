import React, { useMemo, useState } from 'react';
import { ArrowLeft, Heart, Layers, Plus, Trash2 } from 'lucide-react';
import type { FileResource } from '../types';
import { useApp } from '../lib/store';
import { getRawUrl } from '../lib/api';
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

interface CoverProps {
  paths: string[];
  baseUrl: string;
  token: string;
  fallbackIcon: React.ReactNode;
}

const AlbumCover: React.FC<CoverProps> = ({ paths, baseUrl, token, fallbackIcon }) => {
  const preview = paths.slice(0, 4);
  if (preview.length === 0) {
    return (
      <div className="flex aspect-square w-full items-center justify-center bg-[#162036]/70">
        {fallbackIcon}
      </div>
    );
  }
  if (preview.length < 4) {
    return (
      <div className="aspect-square w-full overflow-hidden bg-[#162036]">
        <img
          src={getRawUrl(baseUrl, token, preview[0])}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
        />
      </div>
    );
  }
  return (
    <div className="grid aspect-square w-full grid-cols-2 grid-rows-2 gap-0.5 overflow-hidden bg-[#0B1120]">
      {preview.map((p) => (
        <img
          key={p}
          src={getRawUrl(baseUrl, token, p)}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
        />
      ))}
    </div>
  );
};

export const AlbumsView: React.FC = () => {
  const {
    config,
    session,
    favorites,
    albums,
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
      <div className="space-y-5 animate-fade-in px-1">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="classic-transition rounded-full bg-[#0F172A] border border-slate-800 p-2 text-slate-300 hover:text-amber-400"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <h1 className="text-xl font-semibold text-slate-100">{title}</h1>
              <p className="text-xs text-slate-400">{activeItems.length} items</p>
            </div>
          </div>

          {activeAlbum && (
            <button
              type="button"
              onClick={() => {
                deleteAlbum(activeAlbum.id);
                setSelectedId(null);
              }}
              className="classic-transition inline-flex items-center gap-1.5 rounded-full bg-rose-500/10 border border-rose-500/30 px-3.5 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Album
            </button>
          )}
        </div>

        {activeItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 bg-[#0F172A]/40 py-20 text-center text-xs text-slate-500">
            No items here yet. Select photos in the Photos tab to add them here.
          </div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-1">
            {activeItems.map((item, idx) => (
              <div key={item.path} className="relative group">
                <MediaThumb
                  item={item}
                  baseUrl={config.baseUrl}
                  token={token}
                  favorite={isFavorite(item.path)}
                  onToggleFavorite={() => toggleFavorite(item.path)}
                  onClick={() => setLightboxIndex(idx)}
                />
                {activeAlbum && (
                  <button
                    type="button"
                    onClick={() => removeFromAlbum(activeAlbum.id, item.path)}
                    className="classic-transition absolute right-1.5 top-1.5 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] text-slate-200 opacity-0 group-hover:opacity-100 hover:text-rose-400"
                    title="Remove from album"
                  >
                    Remove
                  </button>
                )}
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
    <div className="space-y-6 animate-fade-in px-1">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-100">Albums</h1>
          <p className="text-xs text-slate-400">Collections without duplicating your files</p>
        </div>

        <form onSubmit={handleCreate} className="flex items-center gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New album..."
            className="rounded-full bg-[#0F172A] border border-slate-800 px-4 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-amber-500 focus:outline-none"
          />
          <button
            type="submit"
            className="classic-transition inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400"
          >
            <Plus className="h-3.5 w-3.5" />
            Create
          </button>
        </form>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
        {/* Favorites Card with real photo collage */}
        <button
          type="button"
          onClick={() => setSelectedId('favorites')}
          className="group text-left focus:outline-none"
        >
          <div className="overflow-hidden rounded-2xl ring-1 ring-inset ring-white/[0.06] group-hover:ring-amber-400/50 classic-transition">
            <AlbumCover
              paths={favorites}
              baseUrl={config.baseUrl}
              token={token}
              fallbackIcon={
                <Heart className="h-10 w-10 text-amber-400 fill-amber-400/25 transition-transform duration-300 group-hover:scale-110" />
              }
            />
          </div>
          <div className="mt-2.5 px-0.5">
            <div className="text-sm font-medium text-slate-100">Favorites</div>
            <div className="text-xs text-slate-500">{favorites.length} items</div>
          </div>
        </button>

        {/* User Albums with real photo collage */}
        {albums.map((alb) => (
          <button
            key={alb.id}
            type="button"
            onClick={() => setSelectedId(alb.id)}
            className="group text-left focus:outline-none"
          >
            <div className="overflow-hidden rounded-2xl ring-1 ring-inset ring-white/[0.06] group-hover:ring-amber-400/50 classic-transition">
              <AlbumCover
                paths={alb.paths}
                baseUrl={config.baseUrl}
                token={token}
                fallbackIcon={
                  <Layers className="h-9 w-9 text-slate-500 transition-transform duration-300 group-hover:scale-110 group-hover:text-amber-400" />
                }
              />
            </div>
            <div className="mt-2.5 px-0.5">
              <div className="truncate text-sm font-medium text-slate-100">{alb.name}</div>
              <div className="text-xs text-slate-500">{alb.paths.length} items</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};
