import React from 'react';
import {
  FolderOpen,
  HardDrive,
  Images,
  Layers,
  LogOut,
  Settings,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { NavTab } from '../types';
import { useApp } from '../lib/store';
import { formatBytes } from '../lib/config';

interface LayoutProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'photos', label: 'Photos', icon: Images },
  { id: 'files', label: 'Files', icon: FolderOpen },
  { id: 'albums', label: 'Albums', icon: Layers },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Layout: React.FC<LayoutProps> = ({ activeTab, onTabChange, children }) => {
  const { session, status, usage, signOut } = useApp();
  const usedPercent = Math.min(100, Math.max(0, (usage.used / Math.max(usage.total, 1)) * 100));

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-[#0F172A]/95 border-r border-slate-800/70">
        <div className="flex items-center gap-3 px-6 py-6">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/12 border border-amber-400/25 text-amber-400">
            <HardDrive className="h-[18px] w-[18px] stroke-[1.75]" />
          </span>
          <div>
            <div className="text-[15px] font-semibold tracking-[-0.015em] text-slate-50">Gallery</div>
            <div className="text-[11px] text-slate-500">Personal library</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-2">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onTabChange(id)}
                className={`classic-transition relative flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13.5px] font-medium ${
                  active
                    ? 'bg-amber-500/12 text-amber-300'
                    : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-100'
                }`}
              >
                {active && (
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-0.5 rounded-r-full bg-amber-400" />
                )}
                <Icon className="h-[17px] w-[17px] stroke-[1.8]" />
                {label}
              </button>
            );
          })}
        </nav>

        {/* Minimal Storage Card */}
        <div className="mx-3 mb-3 rounded-xl bg-[#0B1120] border border-slate-800/80 p-3.5">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="text-slate-400 font-medium">Storage</span>
            <span
              className={`inline-flex items-center gap-1 text-[11px] ${
                status === 'connected' ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {status === 'connected' ? (
                <Wifi className="h-3 w-3" />
              ) : (
                <WifiOff className="h-3 w-3" />
              )}
              {status === 'connected' ? 'Online' : 'Offline'}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-amber-500 transition-all duration-300"
              style={{ width: `${Math.max(usedPercent, usage.used > 0 ? 2 : 0)}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
            <span>{formatBytes(usage.used)} used</span>
            <span>{formatBytes(usage.total)}</span>
          </div>
        </div>

        {/* User Footer */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-slate-800/70">
          <div className="truncate text-xs">
            <div className="font-medium text-slate-200 truncate">{session?.username}</div>
            <div className="text-[11px] text-slate-500 capitalize">{session?.provider}</div>
          </div>
          <button
            type="button"
            onClick={signOut}
            title="Sign out"
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-rose-400 transition-colors"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 md:pl-64 flex flex-col min-w-0">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-20 flex items-center justify-between bg-[#0B1120]/95 border-b border-slate-800/70 px-4 py-3 md:hidden">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
              <HardDrive className="h-4 w-4" />
            </span>
            <span className="text-sm font-semibold text-slate-100">Gallery</span>
          </div>
          <div className="flex items-center gap-2 text-[11px]">
            <span className="text-slate-400">
              {formatBytes(usage.used)} / {formatBytes(usage.total)}
            </span>
            <span
              className={`h-2 w-2 rounded-full ${
                status === 'connected' ? 'bg-emerald-400' : 'bg-rose-400'
              }`}
              title={status === 'connected' ? 'Server online' : 'Server offline'}
            />
          </div>
        </header>

        <main className="flex-1 px-4 py-5 pb-24 md:px-7 md:py-6 md:pb-8 max-w-7xl w-full mx-auto">
          {children}
        </main>

        {/* Mobile Bottom Navigation */}
        <nav className="fixed bottom-0 inset-x-0 z-30 flex items-center justify-around bg-[#0F172A]/95 border-t border-slate-800/90 px-2 py-2 pb-safe md:hidden">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onTabChange(id)}
                className={`flex flex-col items-center gap-1 rounded-xl px-4 py-1.5 text-[11px] font-medium transition-colors ${
                  active ? 'text-amber-400' : 'text-slate-400'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
