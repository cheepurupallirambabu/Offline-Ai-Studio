import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Fingerprint,
  Lock,
  ShieldCheck,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useDevice } from '../hooks/useDevice.js';
import { useOnlineStatus } from '../hooks/useOnlineStatus.js';
import { useSecurity } from '../hooks/useSecurity.js';
import { localDb } from '../services/localDb.js';
import { formatBytes } from '../services/modelManagerService.js';
import PairingPanel from '../components/security/PairingPanel.jsx';

export default function PrivacyPage() {
  const { device } = useDevice();
  const isOnline = useOnlineStatus();
  const {
    hasLock,
    autoLockMin,
    setAutoLockMin,
    webAuthnRegistered,
    lockNow,
    enablePinLock,
    disablePinLock,
    registerWebAuthn,
    strictOffline,
    setStrictOffline,
    blockedRequests,
    wipeAllData,
  } = useSecurity();

  const [sqliteCounts, setSqliteCounts] = useState(null);
  const [dexieCounts, setDexieCounts] = useState(null);
  const [newPin, setNewPin] = useState('');
  const [pinNotice, setPinNotice] = useState(null);
  const [wipeModalOpen, setWipeModalOpen] = useState(false);
  const [wipeConfirmText, setWipeConfirmText] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/privacy/summary')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data) setSqliteCounts(data);
      })
      .catch(() => undefined);

    Promise.all([
      localDb.conversations.count(),
      localDb.ragDocuments.count(),
      localDb.imageGallery.count(),
    ])
      .then(([conversations, ragDocuments, imageGallery]) => {
        if (active) setDexieCounts({ conversations, ragDocuments, imageGallery });
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  const handleSetPin = async (e) => {
    e.preventDefault();
    try {
      await enablePinLock(newPin);
      setNewPin('');
      setPinNotice({ type: 'ok', text: 'App Lock PIN saved (hashed locally with PBKDF2-SHA256).' });
    } catch (err) {
      setPinNotice({ type: 'error', text: err.message });
    }
  };

  const handleWipe = async () => {
    if (wipeConfirmText !== 'DELETE') return;
    await wipeAllData();
    setWipeModalOpen(false);
    window.location.href = '/';
  };

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-white/8 bg-slate-950/55 p-5 backdrop-blur-xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="grid size-11 place-items-center rounded-xl bg-emerald-500/15 text-emerald-300">
              <ShieldCheck size={22} />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-white">Privacy &amp; Security Dashboard</h1>
              <p className="text-xs text-slate-400">
                All prompts, documents, embeddings, and history stay on your device or localhost. Zero telemetry.
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs ${
              isOnline
                ? 'border-blue-400/25 bg-blue-400/10 text-blue-200'
                : 'border-amber-400/25 bg-amber-400/10 text-amber-200'
            }`}
          >
            {isOnline ? <Wifi size={13} /> : <WifiOff size={13} />}
            {isOnline ? 'Network connected (AI stays local)' : 'Offline'}
          </span>
        </div>
      </section>

      <div className="grid gap-5 md:grid-cols-2">
        <section className="space-y-3 rounded-2xl border border-white/8 bg-slate-950/55 p-5 backdrop-blur-xl">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Strict Offline Mode</h2>
            <button
              type="button"
              onClick={() => setStrictOffline(!strictOffline)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                strictOffline
                  ? 'border-emerald-400/35 bg-emerald-400/15 text-emerald-200'
                  : 'border-white/10 bg-white/[0.04] text-slate-300'
              }`}
            >
              {strictOffline ? 'Enabled' : 'Disabled'}
            </button>
          </div>
          <p className="text-xs leading-relaxed text-slate-400">
            Blocks all non-local <code>fetch()</code> requests while enabled (only <code>localhost</code>,{' '}
            <code>127.0.0.1</code>, relative API routes, <code>data:</code>, and <code>blob:</code> are allowed).
            Turn off temporarily if you need to download a new model or language pack.
          </p>
          <div className="rounded-xl border border-white/8 bg-black/25 p-3 text-xs">
            <p className="mb-1 text-[11px] font-medium text-slate-300">
              Blocked external attempts ({blockedRequests.length})
            </p>
            {blockedRequests.length === 0 ? (
              <p className="text-[11px] text-emerald-300">No external requests blocked this session.</p>
            ) : (
              <ul className="max-h-28 space-y-1 overflow-y-auto font-mono text-[10px] text-amber-200">
                {blockedRequests.map((b, i) => (
                  <li key={`${b.time}-${i}`}>
                    {new Date(b.time).toLocaleTimeString()} · {b.origin}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="space-y-3 rounded-2xl border border-white/8 bg-slate-950/55 p-5 backdrop-blur-xl">
          <h2 className="text-sm font-semibold text-white">Local Data Inventory</h2>
          <div className="grid gap-2 text-xs text-slate-300 sm:grid-cols-2">
            <div className="rounded-xl border border-white/6 bg-white/[0.025] p-3">
              <p className="mb-1 text-[10px] uppercase tracking-wider text-slate-500">Desktop SQLite</p>
              {sqliteCounts ? (
                <ul className="space-y-0.5 text-[11px]">
                  <li>Conversations: <strong>{sqliteCounts.conversations}</strong></li>
                  <li>Messages: <strong>{sqliteCounts.messages}</strong></li>
                  <li>RAG Docs: <strong>{sqliteCounts.ragDocuments}</strong></li>
                  <li>RAG Chunks: <strong>{sqliteCounts.ragChunks}</strong></li>
                </ul>
              ) : (
                <p className="text-[11px] text-slate-500">Unavailable (offline or mobile)</p>
              )}
            </div>
            <div className="rounded-xl border border-white/6 bg-white/[0.025] p-3">
              <p className="mb-1 text-[10px] uppercase tracking-wider text-slate-500">Browser IndexedDB</p>
              {dexieCounts ? (
                <ul className="space-y-0.5 text-[11px]">
                  <li>Conversations: <strong>{dexieCounts.conversations}</strong></li>
                  <li>RAG Docs: <strong>{dexieCounts.ragDocuments}</strong></li>
                  <li>Gallery Images: <strong>{dexieCounts.imageGallery}</strong></li>
                  <li>
                    Quota used: <strong>{formatBytes(device?.storage?.usageBytes || 0)}</strong>
                  </li>
                </ul>
              ) : (
                <p className="text-[11px] text-slate-500">Inspecting…</p>
              )}
            </div>
          </div>
          <p className="text-[11px] text-slate-500">
            Prompt content is never written to server logs or sent to third-party servers.
          </p>
        </section>

        <section className="space-y-3 rounded-2xl border border-white/8 bg-slate-950/55 p-5 backdrop-blur-xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Lock size={15} className="text-violet-400" />
              App Lock (PIN / Password)
            </div>
            {hasLock ? (
              <button
                type="button"
                onClick={lockNow}
                className="rounded-lg border border-blue-400/25 bg-blue-500/15 px-2.5 py-1 text-[11px] text-blue-200"
              >
                Lock now
              </button>
            ) : null}
          </div>

          <form onSubmit={handleSetPin} className="flex gap-2">
            <input
              type="password"
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              placeholder={hasLock ? 'Enter new PIN/password…' : 'Set PIN/password (min 4 chars)'}
              className="min-w-0 flex-1 rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-blue-400"
            />
            <button
              type="submit"
              disabled={newPin.length < 4}
              className="rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-xs font-medium text-white disabled:opacity-40"
            >
              {hasLock ? 'Update' : 'Enable'}
            </button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
            <label className="flex items-center gap-2">
              <span className="text-slate-400">Auto-lock</span>
              <select
                value={autoLockMin}
                onChange={(e) => setAutoLockMin(Number(e.target.value))}
                className="rounded-lg border border-white/10 bg-slate-900 px-2 py-1 text-xs text-white"
              >
                <option value={0}>Off</option>
                <option value={1}>1 min</option>
                <option value={5}>5 min</option>
                <option value={15}>15 min</option>
                <option value={30}>30 min</option>
              </select>
            </label>

            {hasLock ? (
              <div className="flex gap-2">
                {device?.webAuthn ? (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await registerWebAuthn();
                        setPinNotice({ type: 'ok', text: 'Biometric unlock registered.' });
                      } catch (err) {
                        setPinNotice({ type: 'error', text: err.message });
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-white/10"
                  >
                    <Fingerprint size={12} /> {webAuthnRegistered ? 'Re-register' : 'Add biometric'}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={disablePinLock}
                  className="rounded-lg border border-rose-400/20 bg-rose-500/10 px-2.5 py-1 text-[11px] text-rose-200"
                >
                  Disable lock
                </button>
              </div>
            ) : null}
          </div>

          {pinNotice ? (
            <p className={`text-[11px] ${pinNotice.type === 'error' ? 'text-rose-300' : 'text-emerald-300'}`}>
              {pinNotice.text}
            </p>
          ) : null}
        </section>

        <section className="space-y-3 rounded-2xl border border-rose-400/20 bg-rose-500/[0.06] p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-rose-100">
            <AlertTriangle size={16} className="text-rose-300" />
            Danger Zone: Secure Wipe
          </div>
          <p className="text-xs leading-relaxed text-rose-100/80">
            Permanently delete all local conversations, messages, FTS5 search index, RAG documents, gallery images,
            presets, personas, lock PIN, and browser caches. Downloaded Ollama weights remain inside Ollama.
          </p>
          <button
            type="button"
            onClick={() => setWipeModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-medium text-white hover:bg-rose-500"
          >
            <Trash2 size={13} /> Delete all data
          </button>
        </section>
      </div>

      <PairingPanel />

      {wipeModalOpen ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl border border-rose-400/30 bg-slate-950 p-5 shadow-2xl">
            <h2 className="mb-2 text-base font-semibold text-white">Confirm permanent wipe</h2>
            <p className="mb-3 text-xs text-slate-300">
              Type <strong className="font-mono text-rose-300">DELETE</strong> to permanently erase all local
              Offline AI Studio data.
            </p>
            <input
              type="text"
              value={wipeConfirmText}
              onChange={(e) => setWipeConfirmText(e.target.value)}
              placeholder="DELETE"
              className="mb-4 w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setWipeModalOpen(false);
                  setWipeConfirmText('');
                }}
                className="rounded-xl border border-white/10 px-4 py-2 text-xs text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={wipeConfirmText !== 'DELETE'}
                onClick={handleWipe}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-medium text-white disabled:opacity-40"
              >
                Wipe everything
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
