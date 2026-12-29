import React, { useState } from 'react';
import { CheckCircle2, Images, Loader2, WifiOff } from 'lucide-react';
import { useApp } from '../lib/store';
import { DEMO_PASSWORD, DEMO_USERNAME } from '../lib/demoData';

export const LoginView: React.FC = () => {
  const { status, signIn } = useApp();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password) {
      setError('Enter your username and password.');
      return;
    }
    setSubmitting(true);
    try {
      await signIn(username.trim(), password);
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
            <span className="text-slate-400">Status</span>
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
                  : 'Offline'}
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
                placeholder="Username"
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

            {import.meta.env.DEV && (
              <button
                type="button"
                onClick={() => {
                  setUsername(DEMO_USERNAME);
                  setPassword(DEMO_PASSWORD);
                  setError('');
                }}
                className="classic-transition w-full rounded-xl border border-slate-700/70 bg-transparent px-4 py-2 text-xs font-medium text-slate-400 hover:border-amber-500/40 hover:text-amber-300"
              >
                Use demo account ({DEMO_USERNAME} / {DEMO_PASSWORD})
              </button>
            )}
          </form>
        </div>
      </div>
    </div>
  );
};
