import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Images,
  Loader2,
  Server,
  WifiOff,
} from 'lucide-react';
import { useApp } from '../lib/store';

export const LoginView: React.FC = () => {
  const { config, status, updateConfig, verifyConnection, signIn } = useApp();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [serverUrl, setServerUrl] = useState(config.baseUrl);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<'ok' | 'fail' | null>(null);
  const [error, setError] = useState('');

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const ok = await verifyConnection(serverUrl);
    setTestResult(ok ? 'ok' : 'fail');
    setTesting(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password) {
      setError('Enter your username and password.');
      return;
    }
    setSubmitting(true);
    try {
      await signIn(username.trim(), password, serverUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#0B1120] flex flex-col items-center justify-center px-4 py-12 overflow-hidden">
      {/* Subtle ambient warmth */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_60%_45%_at_50%_0%,rgba(245,158,11,0.08),transparent_70%)]"
      />
      <div className="relative w-full max-w-[400px] animate-scale-in">
        {/* Brand */}
        <div className="mb-8 text-center">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/12 border border-amber-400/25 text-amber-400 shadow-[0_8px_24px_-12px_rgba(245,158,11,0.5)]">
            <Images className="h-6 w-6 stroke-[1.75]" />
          </div>
          <h1 className="text-[26px] font-semibold tracking-[-0.02em] text-slate-50">Gallery</h1>
          <p className="mt-1.5 text-sm text-slate-400">Your photos and videos, always private</p>
        </div>

        {/* Card */}
        <div className="classic-surface rounded-3xl p-7">
          <div className="mb-5 flex items-center justify-between text-xs">
            <span className="text-slate-400">Server status</span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-medium ${
                status === 'connected'
                  ? 'bg-emerald-500/10 text-emerald-400'
                  : status === 'checking'
                    ? 'bg-amber-500/10 text-amber-400'
                    : 'bg-rose-500/10 text-rose-400'
              }`}
            >
              {status === 'connected' ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : status === 'checking' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <WifiOff className="h-3.5 w-3.5" />
              )}
              {status === 'connected'
                ? 'Online'
                : status === 'checking'
                  ? 'Checking...'
                  : 'Unreachable'}
            </span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Username</label>
              <input
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                className="w-full rounded-xl bg-[#0B1120] border border-slate-700/80 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Password</label>
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl bg-[#0B1120] border border-slate-700/80 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
              />
            </div>

            {/* Collapsible Server Config */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="flex w-full items-center justify-between rounded-lg px-1 py-1 text-xs font-medium text-slate-400 hover:text-amber-400 transition-colors"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Server className="h-3.5 w-3.5" />
                  Connection settings
                </span>
                {showAdvanced ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </button>

              {showAdvanced && (
                <div className="mt-2.5 space-y-3 rounded-xl bg-[#0B1120] border border-slate-800 p-3.5 animate-fade-in">
                  <div>
                    <label className="mb-1 block text-xs text-slate-400">
                      Server URL <span className="text-slate-500">(optional)</span>
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="url"
                        value={serverUrl}
                        onChange={(e) => setServerUrl(e.target.value)}
                        placeholder="https://photos.example.com"
                        className="flex-1 rounded-lg bg-[#0F172A] border border-slate-700 px-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleTest}
                        disabled={testing}
                        className="rounded-lg border border-slate-700 bg-[#0F172A] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-amber-500/60 hover:text-amber-400 transition-colors disabled:opacity-50"
                      >
                        {testing ? '...' : 'Test'}
                      </button>
                    </div>
                    {testResult === 'ok' && (
                      <p className="mt-1 text-[11px] text-emerald-400">
                        Server is reachable.
                      </p>
                    )}
                    {testResult === 'fail' && (
                      <p className="mt-1 text-[11px] text-rose-400">
                        Unable to reach server. Please check the URL.
                      </p>
                    )}
                  </div>

                  <label className="flex cursor-pointer items-center justify-between gap-3 pt-1">
                    <div>
                      <span className="block text-xs font-medium text-slate-300">
                        Cloud account sync
                      </span>
                      <span className="block text-[11px] text-slate-500">
                        Sync albums and favorites across devices
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={config.usePocketBase}
                      onChange={(e) => updateConfig({ usePocketBase: e.target.checked })}
                      className="h-4 w-4 rounded border-slate-600 bg-[#0F172A] text-amber-500 focus:ring-amber-500"
                    />
                  </label>
                </div>
              )}
            </div>

            {error && (
              <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="classic-transition w-full rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 shadow-[0_1px_0_rgba(255,255,255,0.25)_inset,0_10px_20px_-10px_rgba(245,158,11,0.55)] hover:bg-amber-400 active:scale-[0.985] disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Sign in
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
