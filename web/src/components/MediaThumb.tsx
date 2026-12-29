import React, { useState } from 'react';
import { Check, Film, Heart, ImageOff } from 'lucide-react';
import type { FileResource } from '../types';
import { isVideoFile } from '../lib/config';
import { getRawUrl, getThumbUrl } from '../lib/api';

interface MediaThumbProps {
  item: FileResource;
  baseUrl: string;
  token: string;
  favorite?: boolean;
  selected?: boolean;
  selectionMode?: boolean;
  onToggleSelect?: () => void;
  onToggleFavorite?: (e: React.MouseEvent) => void;
  onClick: () => void;
}

export const MediaThumb: React.FC<MediaThumbProps> = ({
  item,
  baseUrl,
  token,
  favorite = false,
  selected = false,
  selectionMode = false,
  onToggleSelect,
  onToggleFavorite,
  onClick,
}) => {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [useRawFallback, setUseRawFallback] = useState(false);
  const video = isVideoFile(item);
  const rawUrl = getRawUrl(baseUrl, token, item.path);
  const imgSrc = useRawFallback ? rawUrl : getThumbUrl(baseUrl, token, item.path);

  return (
    <div
      onClick={() => {
        if (selectionMode && onToggleSelect) {
          onToggleSelect();
        } else {
          onClick();
        }
      }}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (selectionMode && onToggleSelect) onToggleSelect();
          else onClick();
        }
      }}
      className={`group relative aspect-square w-full overflow-hidden rounded-[3px] bg-[#0F172A] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
        selected ? 'ring-2 ring-inset ring-amber-400' : ''
      }`}
      title={item.name}
    >
      <div
        className={`h-full w-full transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          selected ? 'scale-[0.88] rounded-lg overflow-hidden' : ''
        }`}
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
              className={`h-full w-full object-cover transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03] ${
                loaded ? 'opacity-100' : 'opacity-0'
              }`}
            />
            <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-black/55 text-white">
              <Film className="h-3 w-3" />
            </span>
          </div>
        ) : (
          <img
            src={imgSrc}
            alt={item.name}
            loading="lazy"
            decoding="async"
            onLoad={() => setLoaded(true)}
            onError={() => {
              if (!useRawFallback) {
                setUseRawFallback(true);
              } else {
                setFailed(true);
              }
            }}
            className={`h-full w-full object-cover transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03] ${
              loaded ? 'opacity-100' : 'opacity-0'
            }`}
          />
        )}
      </div>

      {/* Subtle Google Photos hover gradient */}
      <div
        className={`pointer-events-none absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/25 classic-transition ${
          selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
        }`}
      />

      {/* Top-left multi-select checkmark */}
      {onToggleSelect && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSelect();
          }}
          aria-label={selected ? 'Deselect' : 'Select'}
          className={`classic-transition absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-full border ${
            selected
              ? 'bg-amber-500 border-amber-400 text-slate-950 opacity-100'
              : selectionMode
                ? 'bg-black/45 border-white/70 text-transparent opacity-100 hover:border-amber-300'
                : 'bg-black/35 border-white/70 text-transparent opacity-0 group-hover:opacity-100 hover:border-amber-300'
          }`}
        >
          <Check className="h-3.5 w-3.5 stroke-[3]" />
        </button>
      )}

      {/* Direct favorite toggle on hover (or visible when favorited) */}
      {onToggleFavorite ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(e);
          }}
          aria-label={favorite ? 'Remove favorite' : 'Add to favorites'}
          className={`classic-transition absolute bottom-2 left-2 flex h-7 w-7 items-center justify-center rounded-full ${
            favorite
              ? 'bg-black/45 opacity-100'
              : 'bg-black/35 opacity-0 group-hover:opacity-100 hover:bg-black/60'
          }`}
        >
          <Heart
            className={`h-4 w-4 ${favorite ? 'fill-amber-400 text-amber-400' : 'text-white'}`}
          />
        </button>
      ) : (
        favorite && (
          <span
            className="absolute bottom-2 left-2 flex h-6 w-6 items-center justify-center rounded-full bg-black/45"
            aria-label="Favorite"
          >
            <Heart className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
          </span>
        )
      )}
    </div>
  );
};
