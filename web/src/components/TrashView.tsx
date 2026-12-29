import React, { useMemo, useState } from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import type { FileResource } from '../types';
import { useApp } from '../lib/store';
import { deleteResource } from '../lib/api';
import { MediaThumb } from './MediaThumb';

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

export const TrashView: React.FC = () => {
  const { config, session, trashPaths, restoreFromTrash, removeFromTrash, refreshUsage } = useApp();
  const [busy, setBusy] = useState(false);

  const token = session?.token || '';
  const items = useMemo(() => trashPaths.map(pathToResource), [trashPaths]);

  const handleRestore = (path: string) => {
    restoreFromTrash([path]);
  };

  const handleDeleteForever = async (paths: string[]) => {
    if (!paths.length) return;
    if (
      !confirm(
        paths.length === 1
          ? `Permanently delete this item from storage? This cannot be undone.`
          : `Permanently delete ${paths.length} items from storage? This cannot be undone.`
      )
    ) {
      return;
    }

    setBusy(true);
    const removed: string[] = [];
    for (const p of paths) {
      try {
        await deleteResource(config.baseUrl, token, p);
        removed.push(p);
      } catch {
        // Leave failed item in Trash so user can retry
      }
    }
    if (removed.length) {
      removeFromTrash(removed);
      void refreshUsage();
    }
    setBusy(false);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-100">Trash</h1>
          <p className="text-xs text-slate-400">
            Items stay hidden from Photos until restored or permanently deleted.
          </p>
        </div>

        {items.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => restoreFromTrash(trashPaths)}
              className="classic-transition inline-flex items-center gap-1.5 rounded-full bg-[#0F172A] border border-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-amber-500/50 hover:text-amber-300 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restore all
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleDeleteForever(trashPaths)}
              className="classic-transition inline-flex items-center gap-1.5 rounded-full bg-rose-500/12 border border-rose-500/30 px-3.5 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Empty trash
            </button>
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <div className="mx-1 flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-[#0F172A]/40 py-24 px-4 text-center">
          <Trash2 className="h-10 w-10 text-slate-600 mb-3" />
          <p className="text-sm font-medium text-slate-300">Trash is empty</p>
          <p className="mt-1 text-xs text-slate-500">
            Photos and videos you remove will appear here first.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2">
          {items.map((item) => (
            <div key={item.path} className="group relative">
              <MediaThumb
                item={item}
                baseUrl={config.baseUrl}
                token={token}
                onClick={() => handleRestore(item.path)}
              />
              <div className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 classic-transition">
                <button
                  type="button"
                  onClick={() => handleRestore(item.path)}
                  className="flex-1 inline-flex items-center justify-center gap-1 rounded-md bg-black/75 px-2 py-1 text-[10px] font-medium text-amber-300 hover:bg-black"
                >
                  <RotateCcw className="h-3 w-3" />
                  Restore
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleDeleteForever([item.path])}
                  className="rounded-md bg-black/75 p-1 text-rose-400 hover:bg-rose-500 hover:text-white"
                  title="Delete permanently"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
