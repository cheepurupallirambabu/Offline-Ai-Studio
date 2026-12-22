import { useRef, useState } from 'react';
import { Archive, Download, Lock, Upload, X } from 'lucide-react';
import { useChat } from '../../hooks/useChat.js';
import { useDevice } from '../../hooks/useDevice.js';
import {
  downloadBlob,
  exportWorkspaceData,
  purgeOldConversations,
} from '../../services/conversationService.js';
import {
  decryptJsonWithPassword,
  encryptJsonWithPassword,
  isEncryptedEnvelope,
} from '../../services/cryptoService.js';

export default function BackupModal({ open, onClose }) {
  const { device } = useDevice();
  const { autoDeleteDays, setAutoDeleteDays, restoreWorkspaceBackup, refreshConversations } =
    useChat();

  const [exportPassword, setExportPassword] = useState('');
  const [importPassword, setImportPassword] = useState('');
  const [importMode, setImportMode] = useState('merge');
  const [pendingEncrypted, setPendingEncrypted] = useState(null);
  const [notice, setNotice] = useState(null);
  const fileRef = useRef(null);

  if (!open) return null;

  const preferLocal = Boolean(device?.isMobile);

  const handleBackup = async () => {
    try {
      const payload = await exportWorkspaceData({ preferLocal });
      let content = payload;
      let filename = `offline-ai-studio-backup-${new Date().toISOString().slice(0, 10)}.json`;
      if (exportPassword.trim()) {
        content = await encryptJsonWithPassword(payload, exportPassword.trim());
        filename = `offline-ai-studio-backup-encrypted-${new Date().toISOString().slice(0, 10)}.json`;
      }
      const blob = new Blob([JSON.stringify(content, null, 2)], { type: 'application/json' });
      downloadBlob(blob, filename);
      setNotice({
        type: 'ok',
        text: exportPassword.trim()
          ? `Encrypted backup saved (${payload.conversations.length} conversations).`
          : `Backup saved (${payload.conversations.length} conversations).`,
      });
      setExportPassword('');
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Backup failed.' });
    }
  };

  const applyImportedPayload = async (payload) => {
    if (!Array.isArray(payload?.conversations)) {
      throw new Error('Backup file does not contain a conversations array.');
    }
    const res = await restoreWorkspaceBackup(payload.conversations, importMode);
    setNotice({
      type: 'ok',
      text: `Restored ${res.imported} conversation(s) (${importMode}).`,
    });
    setPendingEncrypted(null);
    setImportPassword('');
  };

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (isEncryptedEnvelope(parsed)) {
        setPendingEncrypted(parsed);
        setNotice({ type: 'ok', text: 'Encrypted backup detected. Enter password below to decrypt.' });
      } else {
        await applyImportedPayload(parsed);
      }
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Could not read backup file.' });
    } finally {
      event.target.value = '';
    }
  };

  const handleDecryptAndRestore = async () => {
    if (!pendingEncrypted) return;
    try {
      const decrypted = await decryptJsonWithPassword(pendingEncrypted, importPassword);
      await applyImportedPayload(decrypted);
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Decryption failed.' });
    }
  };

  const handlePurgeNow = async () => {
    if (!autoDeleteDays) return;
    const res = await purgeOldConversations(autoDeleteDays, { preferLocal });
    await refreshConversations();
    setNotice({ type: 'ok', text: `Deleted ${res.deletedCount || 0} unpinned old conversation(s).` });
  };

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="backup-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/10 bg-slate-950 p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Archive size={18} className="text-blue-400" />
            <h2 id="backup-modal-title" className="text-base font-semibold text-white">
              Workspace backup &amp; retention
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close backup modal"
            className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X size={16} />
          </button>
        </div>

        {notice ? (
          <p
            className={`mb-4 rounded-xl border p-2.5 text-xs ${
              notice.type === 'error'
                ? 'border-rose-400/20 bg-rose-500/10 text-rose-200'
                : 'border-emerald-400/20 bg-emerald-500/10 text-emerald-200'
            }`}
          >
            {notice.text}
          </p>
        ) : null}

        <section className="mb-4 space-y-2.5 rounded-xl border border-white/8 bg-white/[0.03] p-4">
          <h3 className="text-xs font-semibold text-white">Export backup</h3>
          <label className="block text-[11px] text-slate-400">
            Optional encryption password (AES-GCM 256)
            <div className="relative mt-1">
              <Lock size={12} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="password"
                value={exportPassword}
                onChange={(e) => setExportPassword(e.target.value)}
                placeholder="Leave blank for plain JSON"
                className="w-full rounded-xl border border-white/10 bg-slate-900 py-2 pl-8 pr-3 text-xs text-white outline-none focus:border-blue-400"
              />
            </div>
          </label>
          <button
            type="button"
            onClick={handleBackup}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-xs font-medium text-white hover:from-blue-500 hover:to-violet-500"
          >
            <Download size={13} /> Download backup
          </button>
        </section>

        <section className="mb-4 space-y-2.5 rounded-xl border border-white/8 bg-white/[0.03] p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-white">Restore backup</h3>
            <select
              value={importMode}
              onChange={(e) => setImportMode(e.target.value)}
              aria-label="Restore mode"
              className="rounded-lg border border-white/10 bg-slate-900 px-2 py-1 text-[11px] text-slate-200"
            >
              <option value="merge">Merge with existing</option>
              <option value="replace">Replace all</option>
            </select>
          </div>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] px-4 py-2 text-xs font-medium text-white hover:bg-white/10"
          >
            <Upload size={13} /> Choose backup JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            onChange={handleFileChange}
            className="hidden"
          />

          {pendingEncrypted ? (
            <div className="mt-2 space-y-2 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] p-3">
              <p className="text-[11px] text-amber-200">Enter password to decrypt backup:</p>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={importPassword}
                  onChange={(e) => setImportPassword(e.target.value)}
                  placeholder="Backup password"
                  className="flex-1 rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-white outline-none focus:border-blue-400"
                />
                <button
                  type="button"
                  onClick={handleDecryptAndRestore}
                  className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-medium text-slate-950 hover:bg-amber-400"
                >
                  Decrypt
                </button>
              </div>
            </div>
          ) : null}
        </section>

        <section className="space-y-2.5 rounded-xl border border-white/8 bg-white/[0.03] p-4">
          <h3 className="text-xs font-semibold text-white">Auto-delete unpinned chats by age</h3>
          <div className="flex items-center gap-2">
            <select
              value={autoDeleteDays}
              onChange={(e) => setAutoDeleteDays(Number(e.target.value))}
              aria-label="Auto-delete conversation age"
              className="flex-1 rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-blue-400"
            >
              <option value={0}>Off (keep forever)</option>
              <option value={7}>Older than 7 days</option>
              <option value={30}>Older than 30 days</option>
              <option value={90}>Older than 90 days</option>
              <option value={180}>Older than 180 days</option>
            </select>
            <button
              type="button"
              onClick={handlePurgeNow}
              disabled={!autoDeleteDays}
              className="rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-200 hover:bg-rose-500/20 disabled:opacity-40"
            >
              Purge now
            </button>
          </div>
          <p className="text-[11px] text-slate-500">Pinned conversations are never auto-deleted.</p>
        </section>
      </div>
    </div>
  );
}
