import React, { useState } from 'react';
import { Film, Heart, ImageOff } from 'lucide-react';
import type { FileResource } from '../types';
import { isVideoFile } from '../lib/config';
import { getRawUrl } from '../lib/api';

interface MediaThumbProps {
  item: FileResource;
  baseUrl: string;
  token: string;
  favorite?: boolean;
  onClick: () => void;
}

export const MediaThumb: React.FC<MediaThumbProps> = ({
  item,
  baseUrl,
  token,
  favorite = false,
  onClick,
}) => {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const video = isVideoFile(item);
  const rawUrl = getRawUrl(baseUrl, token, item.path);

  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative aspect-square w-full overflow-hidden rounded-lg bg-[#0F172A] ring-1 ring-inset ring-white/[0.05] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 classic-transition active:scale-[0.985]"
      title={item.name}
    >
      {failed ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-slate-500 p-2">
          {video ? <Film className="h-5 w-5" /> : <ImageOff className="h-5 w-5" />}
          <span className="max-w-full truncate text-[10px]">{item.name}</span>
        </div>
      ) : video ? (
        <div className="relative h-full w-full bg-[#0F172A]">
          <video
            src={`${rawUrl}#t=0.1`}
            preload="metadata"
            muted
            playsInline
            onLoadedData={() => setLoaded(true)}
            onError={() => setFailed(true)}
            className={`h-full w-full object-cover transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04] ${
              loaded ? 'opacity-100' : 'opacity-0'
            }`}
          />
          <div className="absolute inset-0 flex items-center justify-center bg-black/15 group-hover:bg-black/25 classic-transition">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-black/55 ring-1 ring-white/25 text-amber-300 shadow-lg">
              <Film className="h-4 w-4" />
            </span>
          </div>
        </div>
      ) : (
        <img
          src={rawUrl}
          alt={item.name}
          loading="lazy"
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`h-full w-full object-cover transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04] ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}

      {/* Subtle hover vignette */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent opacity-0 group-hover:opacity-100 classic-transition" />

      {favorite && (
        <span
          className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-black/45 ring-1 ring-white/15"
          aria-label="Favorite"
        >
          <Heart className="h-3 w-3 fill-amber-400 text-amber-400" />
        </span>
      )}
    </button>
  );
};
