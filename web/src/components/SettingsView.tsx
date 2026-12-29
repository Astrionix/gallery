import React, { useState } from 'react';
import {
  CheckCircle2,
  Database,
  HardDrive,
  LogOut,
  Server,
  WifiOff,
} from 'lucide-react';
import { useApp } from '../lib/store';
import { formatBytes } from '../lib/config';

export const SettingsView: React.FC = () => {
  const { config, session, status, usage, pbReady, updateConfig, verifyConnection, signOut } =
    useApp();
  const [url, setUrl] = useState(config.baseUrl);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');

  const usedPercent = Math.min(100, Math.max(0, (usage.used / Math.max(usage.total, 1)) * 100));

  const handleSaveUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback('');
    updateConfig({ baseUrl: url });
    const ok = await verifyConnection(url);
    setFeedback(
      ok
        ? 'Saved and verified connection to FileBrowser API.'
        : 'Saved, but server did not respond. Verify Tailscale/Tunnel URL.'
    );
    setSaving(false);
  };

  return (
    <div className="max-w-2xl space-y-6 animate-fade-in">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-100">Settings</h1>
        <p className="text-xs text-slate-400">Server connection, storage, and account options</p>
      </div>

      {/* Storage Overview */}
      <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <HardDrive className="h-4 w-4 text-amber-400" />
            Storage Mount
          </div>
          <span className="text-xs text-slate-400 font-mono">/mnt/storage/cloud</span>
        </div>

        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-amber-500 transition-all duration-300"
            style={{ width: `${Math.max(usedPercent, usage.used > 0 ? 2 : 0)}%` }}
          />
        </div>

        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>
            <strong className="text-slate-100">{formatBytes(usage.used)}</strong> used
          </span>
          <span>
            <strong className="text-slate-100">
              {formatBytes(Math.max(0, usage.total - usage.used))}
            </strong>{' '}
            free of {formatBytes(usage.total)}
          </span>
        </div>
      </div>

      {/* Server Base URL */}
      <form
        onSubmit={handleSaveUrl}
        className="rounded-2xl bg-[#0F172A] border border-slate-800 p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Server className="h-4 w-4 text-amber-400" />
            Server Base URL
          </div>
          <span
            className={`inline-flex items-center gap-1.5 text-xs ${
              status === 'connected' ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {status === 'connected' ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <WifiOff className="h-3.5 w-3.5" />
            )}
            {status === 'connected' ? 'Connected' : 'Offline'}
          </span>
        </div>

        <p className="text-xs text-slate-400">
          Leave blank when served through Nginx on the same origin. Or enter your Tailscale IP (
          <code className="text-amber-300">http://100.122.101.113</code>) or Cloudflare Tunnel URL.
        </p>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Same origin (leave empty) or http://100.122.101.113"
            className="flex-1 rounded-xl bg-[#0B1120] border border-slate-700 px-3.5 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-amber-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors disabled:opacity-60"
          >
            {saving ? 'Testing...' : 'Save & Test'}
          </button>
        </div>
        {feedback && <p className="text-xs text-amber-300">{feedback}</p>}
      </form>

      {/* PocketBase Toggle */}
      <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-5 flex items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Database className="h-4 w-4 text-amber-400" />
            PocketBase Sync &amp; Auth
          </div>
          <p className="text-xs text-slate-400">
            Optional multi-user accounts, albums &amp; favorites via <code className="text-slate-300">/pb/</code>.{' '}
            Status: <span className={pbReady ? 'text-emerald-400' : 'text-slate-300'}>{pbReady ? 'Active' : 'Local fallback'}</span>
          </p>
        </div>
        <input
          type="checkbox"
          checked={config.usePocketBase}
          onChange={(e) => updateConfig({ usePocketBase: e.target.checked })}
          className="h-5 w-5 rounded border-slate-600 bg-[#0B1120] text-amber-500 focus:ring-amber-500"
        />
      </div>

      {/* Account */}
      <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-5 flex items-center justify-between">
        <div>
          <div className="text-sm font-semibold text-slate-100">{session?.username}</div>
          <div className="text-xs text-slate-400 capitalize">
            Signed in via {session?.provider}
          </div>
        </div>
        <button
          type="button"
          onClick={signOut}
          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20 transition-colors"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </button>
      </div>
    </div>
  );
};
