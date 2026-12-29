import React from 'react';
import { CheckCircle2, HardDrive, LogOut, WifiOff } from 'lucide-react';
import { useApp } from '../lib/store';
import { formatBytes } from '../lib/config';

export const SettingsView: React.FC = () => {
  const { config, session, status, usage, updateConfig, signOut } = useApp();
  const usedPercent = Math.min(100, Math.max(0, (usage.used / Math.max(usage.total, 1)) * 100));
  const initial = (session?.username || 'U').charAt(0).toUpperCase();

  return (
    <div className="max-w-xl space-y-5 animate-fade-in px-1">
      <div className="pb-1">
        <h1 className="text-xl font-semibold tracking-tight text-slate-100">Settings</h1>
      </div>

      {/* Account */}
      <div className="classic-surface rounded-2xl p-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-500 text-sm font-bold text-slate-950">
            {initial}
          </span>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-slate-100">{session?.username}</div>
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              {status === 'connected' ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <WifiOff className="h-3.5 w-3.5 text-rose-400" />
              )}
              <span>{status === 'connected' ? 'Synced & online' : 'Offline'}</span>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={signOut}
          className="classic-transition inline-flex items-center gap-1.5 rounded-full border border-slate-700 px-4 py-2 text-xs font-medium text-slate-200 hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </button>
      </div>

      {/* Storage */}
      <div className="classic-surface rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-medium text-slate-100">
            <HardDrive className="h-4 w-4 text-amber-400" />
            Storage
          </div>
          <span className="text-xs text-slate-400">
            {formatBytes(Math.max(0, usage.total - usage.used))} free
          </span>
        </div>

        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-amber-500 transition-all duration-300"
            style={{ width: `${Math.max(usedPercent, usage.used > 0 ? 2 : 0)}%` }}
          />
        </div>

        <p className="text-xs text-slate-400">
          {formatBytes(usage.used)} of {formatBytes(usage.total)} used
        </p>
      </div>

      {/* Preferences */}
      <div className="classic-surface rounded-2xl p-5 flex items-center justify-between gap-4">
        <div>
          <div className="text-sm font-medium text-slate-100">Cloud account sync</div>
          <p className="text-xs text-slate-400 mt-0.5">
            Keep albums and favorites synced across your devices
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={config.usePocketBase}
          onClick={() => updateConfig({ usePocketBase: !config.usePocketBase })}
          className={`classic-transition relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border ${
            config.usePocketBase
              ? 'bg-amber-500 border-amber-400'
              : 'bg-slate-800 border-slate-700'
          }`}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform duration-200 ${
              config.usePocketBase ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>
    </div>
  );
};
