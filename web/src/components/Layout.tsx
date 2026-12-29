import React, { useRef } from 'react';
import {
  FolderOpen,
  HardDrive,
  Images,
  Layers,
  LogOut,
  Plus,
  Search,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import type { NavTab } from '../types';
import { useApp } from '../lib/store';
import { formatBytes } from '../lib/config';

interface LayoutProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onQuickUpload?: (files: File[]) => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'photos', label: 'Photos', icon: Images },
  { id: 'albums', label: 'Albums', icon: Layers },
  { id: 'files', label: 'Files', icon: FolderOpen },
  { id: 'trash', label: 'Trash', icon: Trash2 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Layout: React.FC<LayoutProps> = ({
  activeTab,
  onTabChange,
  searchQuery,
  onSearchChange,
  onQuickUpload,
  children,
}) => {
  const { session, status, usage, trashPaths, signOut } = useApp();
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const usedPercent = Math.min(100, Math.max(0, (usage.used / Math.max(usage.total, 1)) * 100));
  const initial = (session?.username || 'U').charAt(0).toUpperCase();

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100 flex flex-col">
      {/* Google Photos-style Top App Bar */}
      <header className="sticky top-0 z-30 h-16 bg-[#0B1120]/95 border-b border-slate-800/70 px-3 sm:px-5 flex items-center gap-2.5 sm:gap-5">
        {/* Brand */}
        <button
          type="button"
          onClick={() => onTabChange('photos')}
          className="flex items-center gap-2.5 shrink-0 md:w-52 text-left focus:outline-none"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 border border-amber-400/25 text-amber-400">
            <Images className="h-[18px] w-[18px] stroke-[1.9]" />
          </span>
          <span className="hidden sm:inline text-[19px] font-medium tracking-[-0.02em] text-slate-100">
            Gallery
          </span>
        </button>

        {/* Central Pill Search Bar */}
        <div className="flex-1 max-w-2xl">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-4 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                onSearchChange(e.target.value);
                if (activeTab !== 'photos' && e.target.value.trim()) {
                  onTabChange('photos');
                }
              }}
              placeholder="Search your photos"
              className="classic-transition w-full h-10 sm:h-11 rounded-full bg-[#162036]/90 border border-transparent focus:border-amber-500/40 focus:bg-[#0F172A] pl-10 sm:pl-11 pr-9 text-sm text-slate-100 placeholder-slate-400 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute right-3 rounded-full p-1 text-slate-400 hover:text-slate-100"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Right Actions: Quick Upload, Status & Avatar */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 ml-auto">
          {onQuickUpload && (
            <>
              <input
                ref={uploadInputRef}
                type="file"
                multiple
                accept="image/*,video/*"
                className="hidden"
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  if (files.length) onQuickUpload(files);
                  if (uploadInputRef.current) uploadInputRef.current.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => uploadInputRef.current?.click()}
                title="Upload photos & videos"
                className="classic-transition inline-flex items-center justify-center gap-1.5 h-9 px-2.5 sm:px-3.5 rounded-full bg-amber-500/15 border border-amber-400/25 text-amber-300 hover:bg-amber-500 hover:text-slate-950 text-xs font-semibold"
              >
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">Upload</span>
              </button>
            </>
          )}

          <span
            className="hidden lg:inline-flex items-center gap-1.5 rounded-full bg-[#0F172A] border border-slate-800 px-3 py-1.5 text-[11.5px] text-slate-300"
            title={status === 'connected' ? 'Library online' : 'Offline'}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                status === 'connected' ? 'bg-emerald-400' : 'bg-rose-400'
              }`}
            />
            {formatBytes(usage.used)} / {formatBytes(usage.total)}
          </span>

          <button
            type="button"
            onClick={signOut}
            title={`Signed in as ${session?.username} — Click to sign out`}
            className="classic-transition group flex items-center gap-2 rounded-full p-1 pr-1 sm:pr-2.5 hover:bg-slate-800/70"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-500 text-xs font-bold text-slate-950">
              {initial}
            </span>
            <LogOut className="hidden sm:block h-3.5 w-3.5 text-slate-400 group-hover:text-rose-400 classic-transition" />
          </button>
        </div>
      </header>

      <div className="flex flex-1 min-h-0">
        {/* Google Photos-style Left Rail */}
        <aside className="hidden md:flex md:w-60 md:flex-col shrink-0 py-3 pr-3 sticky top-16 h-[calc(100vh-4rem)]">
          <nav className="space-y-0.5">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              const badge = id === 'trash' && trashPaths.length > 0 ? trashPaths.length : null;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onTabChange(id)}
                  className={`classic-transition flex w-full items-center justify-between rounded-r-full pl-6 pr-4 py-2.5 text-[14px] font-medium ${
                    active
                      ? 'bg-amber-500/15 text-amber-300'
                      : 'text-slate-300 hover:bg-white/[0.04] hover:text-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-4">
                    <Icon className="h-[19px] w-[19px] stroke-[1.8]" />
                    {label}
                  </span>
                  {badge !== null && (
                    <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Storage Meter */}
          <div className="mt-auto pl-6 pr-2 pb-3 pt-4 border-t border-slate-800/60">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-300 mb-2">
              <HardDrive className="h-3.5 w-3.5 text-slate-400" />
              Storage
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-amber-500 transition-all duration-300"
                style={{ width: `${Math.max(usedPercent, usage.used > 0 ? 2 : 0)}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] text-slate-400">
              {formatBytes(usage.used)} of {formatBytes(usage.total)} used
            </p>
          </div>
        </aside>

        {/* Main Scroll Area */}
        <main className="flex-1 min-w-0 px-2 sm:px-5 lg:px-7 py-4 pb-24 md:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 inset-x-0 z-30 flex items-center justify-around bg-[#0F172A]/95 border-t border-slate-800/90 px-1 py-2 pb-safe md:hidden">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onTabChange(id)}
              className={`classic-transition flex flex-col items-center gap-1 rounded-2xl px-2.5 py-1 text-[10.5px] font-medium ${
                active ? 'text-amber-400' : 'text-slate-400'
              }`}
            >
              <span
                className={`flex h-7 w-10 items-center justify-center rounded-full classic-transition ${
                  active ? 'bg-amber-500/18' : ''
                }`}
              >
                <Icon className="h-[18px] w-[18px]" />
              </span>
              <span>{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
