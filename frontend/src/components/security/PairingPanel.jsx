import { useEffect, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Laptop,
  QrCode,
  ShieldAlert,
  Trash2,
  Wifi,
} from 'lucide-react';
import { exportWorkspaceData, importWorkspaceData } from '../../services/conversationService.js';
import {
  mergeConversationsWithStrategy,
  pullEncryptedSync,
  pushEncryptedSync,
} from '../../services/syncService.js';

const PAIRED_CONFIG_KEY = 'offline-ai-studio:paired-host';

export default function PairingPanel() {
  const [lanStatus, setLanStatus] = useState(null);
  const [devices, setDevices] = useState([]);
  const [pairingTokenData, setPairingTokenData] = useState(null);
  const [notice, setNotice] = useState(null);

  // Client pairing form
  const [hostUrl, setHostUrl] = useState('');
  const [oneTimeToken, setOneTimeToken] = useState('');
  const [deviceName, setDeviceName] = useState('Android Phone');
  const [pairedHost, setPairedHost] = useState(() => {
    try {
      return JSON.parse(window.localStorage.getItem(PAIRED_CONFIG_KEY) || 'null');
    } catch {
      return null;
    }
  });

  // Encrypted sync controls
  const [syncPassword, setSyncPassword] = useState('');
  const [conflictStrategy, setConflictStrategy] = useState('last-write-wins');

  const refreshHost = async () => {
    try {
      const [st, devs] = await Promise.all([
        fetch('/api/pairing/status').then((r) => (r.ok ? r.json() : null)),
        fetch('/api/pairing/devices').then((r) => (r.ok ? r.json() : null)),
      ]);
      if (st) setLanStatus(st);
      if (devs?.devices) setDevices(devs.devices);
    } catch {
      // Backend unavailable on standalone mobile.
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/pairing/status').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/api/pairing/devices').then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]).then(([st, devs]) => {
      if (!active) return;
      if (st) setLanStatus(st);
      if (devs?.devices) setDevices(devs.devices);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleGenerateQr = async () => {
    setNotice(null);
    try {
      const res = await fetch('/api/pairing/token', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not generate pairing token.');
      setPairingTokenData(data);
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleRevoke = async (id) => {
    await fetch(`/api/pairing/devices/${encodeURIComponent(id)}`, { method: 'DELETE' });
    await refreshHost();
    setNotice({ type: 'ok', text: 'Device revoked immediately.' });
  };

  const handleRedeem = async (e) => {
    e.preventDefault();
    setNotice(null);
    try {
      const cleanUrl = hostUrl.replace(/\/$/, '');
      const res = await fetch(`${cleanUrl}/api/pairing/redeem`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: oneTimeToken.trim(), deviceName: deviceName.trim() || 'Phone' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Pairing failed.');
      const saved = { url: cleanUrl, token: data.token, deviceName: data.deviceName };
      window.localStorage.setItem(PAIRED_CONFIG_KEY, JSON.stringify(saved));
      setPairedHost(saved);
      setOneTimeToken('');
      setNotice({ type: 'ok', text: `Paired with ${cleanUrl}. Requests to this host are authenticated.` });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handlePushSync = async () => {
    if (!syncPassword || syncPassword.length < 4) {
      setNotice({ type: 'error', text: 'Enter an E2E sync passphrase (min 4 chars).' });
      return;
    }
    try {
      const exported = await exportWorkspaceData();
      await pushEncryptedSync({
        hostUrl: pairedHost?.url || '',
        token: pairedHost?.token || '',
        password: syncPassword,
        conversations: exported.conversations,
      });
      setNotice({
        type: 'ok',
        text: `Pushed ${exported.conversations.length} conversations as AES-GCM ciphertext.`,
      });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handlePullSync = async () => {
    if (!syncPassword || syncPassword.length < 4) {
      setNotice({ type: 'error', text: 'Enter your E2E sync passphrase to decrypt.' });
      return;
    }
    try {
      const [localData, remoteData] = await Promise.all([
        exportWorkspaceData(),
        pullEncryptedSync({
          hostUrl: pairedHost?.url || '',
          token: pairedHost?.token || '',
          password: syncPassword,
        }),
      ]);
      const merged = mergeConversationsWithStrategy(
        localData.conversations,
        remoteData.conversations,
        conflictStrategy,
      );
      await importWorkspaceData(merged.conversations, 'replace');
      setNotice({
        type: 'ok',
        text: `Synced ${merged.conversations.length} conversations (${merged.conflicts} conflict(s) resolved via ${conflictStrategy}).`,
      });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  return (
    <section className="space-y-4 rounded-2xl border border-white/8 bg-slate-950/55 p-5 backdrop-blur-xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Wifi size={18} className="text-blue-400" />
          <div>
            <h2 className="text-sm font-semibold text-white">
              LAN Host Mode, Device Pairing &amp; Encrypted Sync
            </h2>
            <p className="text-xs text-slate-400">
              Off by default. Non-loopback requests require a paired device token. Never expose Ollama or ComfyUI ports directly.
            </p>
          </div>
        </div>
        <span
          className={`rounded-full border px-3 py-1 text-[11px] font-medium ${
            lanStatus?.lanHostEnabled
              ? 'border-amber-400/30 bg-amber-400/15 text-amber-200'
              : 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300'
          }`}
        >
          {lanStatus?.lanHostEnabled ? 'LAN Host Enabled' : 'Loopback-only (Default)'}
        </span>
      </div>

      {notice ? (
        <p
          className={`rounded-xl border p-2.5 text-xs ${
            notice.type === 'error'
              ? 'border-rose-400/20 bg-rose-500/10 text-rose-200'
              : 'border-emerald-400/20 bg-emerald-500/10 text-emerald-200'
          }`}
        >
          {notice.text}
        </p>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-3 rounded-xl border border-white/8 bg-white/[0.025] p-4">
          <div className="flex items-center justify-between">
            <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
              <Laptop size={14} className="text-violet-400" /> Host Pairing (PC)
            </h3>
            <button
              type="button"
              onClick={handleGenerateQr}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 px-3 py-1.5 text-[11px] font-medium text-white"
            >
              <QrCode size={12} /> Generate QR Token
            </button>
          </div>

          {!lanStatus?.lanHostEnabled ? (
            <div className="flex items-start gap-2 rounded-lg border border-white/8 bg-black/25 p-2.5 text-[11px] text-slate-400">
              <ShieldAlert size={14} className="mt-0.5 shrink-0 text-amber-300" />
              To accept connections from phones on Wi-Fi or Tailscale, set{' '}
              <code className="text-slate-200">ENABLE_LAN_HOST=true</code> in <code>.env</code> and restart the server.
            </div>
          ) : null}

          {lanStatus?.addresses?.length ? (
            <div className="space-y-1 text-[11px] text-slate-400">
              <p className="text-slate-300">Detected private addresses:</p>
              {lanStatus.addresses.map((a) => (
                <p key={a.address} className="font-mono text-[10px]">
                  {a.url} <span className="uppercase text-blue-300">({a.kind})</span>
                </p>
              ))}
            </div>
          ) : null}

          {pairingTokenData ? (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-blue-400/20 bg-slate-900/90 p-3 text-center">
              <img src={pairingTokenData.qrDataUrl} alt="One-time pairing QR code" className="size-40 rounded-lg bg-white p-1" />
              <p className="font-mono text-xs text-white">Token: {pairingTokenData.token}</p>
              <p className="text-[10px] text-slate-400">
                Single-use · expires {new Date(pairingTokenData.expiresAt).toLocaleTimeString()}
              </p>
            </div>
          ) : null}

          <div className="space-y-1.5 border-t border-white/8 pt-3">
            <p className="text-[11px] font-medium text-slate-400">
              Paired devices ({devices.length})
            </p>
            {devices.length === 0 ? (
              <p className="text-[11px] text-slate-500">No devices paired yet.</p>
            ) : (
              devices.map((d) => (
                <div key={d.id} className="flex items-center justify-between gap-2 rounded-lg border border-white/6 px-2.5 py-1.5 text-[11px]">
                  <span className={d.revoked ? 'text-slate-500 line-through' : 'text-slate-200'}>
                    {d.deviceName} {d.revoked ? '(revoked)' : ''}
                  </span>
                  {!d.revoked ? (
                    <button
                      type="button"
                      onClick={() => handleRevoke(d.id)}
                      className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-rose-300 hover:bg-rose-500/20"
                    >
                      <Trash2 size={10} /> Revoke
                    </button>
                  ) : null}
                </div>
              ))
            )}
          </div>
        </div>

        <div className="space-y-4">
          <form onSubmit={handleRedeem} className="space-y-2.5 rounded-xl border border-white/8 bg-white/[0.025] p-4">
            <h3 className="text-xs font-semibold text-white">Pair This Device With a PC Host</h3>
            <input
              type="url"
              value={hostUrl}
              onChange={(e) => setHostUrl(e.target.value)}
              placeholder="http://192.168.1.x:3001 or Tailscale URL"
              className="w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 text-xs text-white outline-none focus:border-blue-400"
            />
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={oneTimeToken}
                onChange={(e) => setOneTimeToken(e.target.value)}
                placeholder="One-time pairing token"
                className="rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 text-xs text-white outline-none focus:border-blue-400"
              />
              <input
                type="text"
                value={deviceName}
                onChange={(e) => setDeviceName(e.target.value)}
                placeholder="Device name"
                className="rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 text-xs text-white outline-none focus:border-blue-400"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <button
                type="submit"
                disabled={!hostUrl || !oneTimeToken}
                className="rounded-lg bg-white/10 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-white/15 disabled:opacity-40"
              >
                Pair device
              </button>
              {pairedHost ? (
                <span className="truncate text-[10px] text-emerald-300">
                  Paired: {pairedHost.url}
                </span>
              ) : null}
            </div>
          </form>

          <div className="space-y-2.5 rounded-xl border border-white/8 bg-white/[0.025] p-4">
            <h3 className="text-xs font-semibold text-white">Opt-In E2E Encrypted Sync</h3>
            <p className="text-[11px] text-slate-400">
              Conversations are encrypted with AES-GCM 256 before leaving this device.
            </p>
            <input
              type="password"
              value={syncPassword}
              onChange={(e) => setSyncPassword(e.target.value)}
              placeholder="Sync encryption passphrase"
              className="w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 text-xs text-white outline-none focus:border-blue-400"
            />
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={conflictStrategy}
                onChange={(e) => setConflictStrategy(e.target.value)}
                aria-label="Sync conflict strategy"
                className="rounded-lg border border-white/10 bg-slate-900 px-2 py-1.5 text-[11px] text-white"
              >
                <option value="last-write-wins">Conflict: Last write wins</option>
                <option value="keep-both">Conflict: Keep both copies</option>
              </select>
              <button
                type="button"
                onClick={handlePushSync}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-[11px] font-medium text-white hover:bg-blue-500"
              >
                <ArrowUpFromLine size={12} /> Push
              </button>
              <button
                type="button"
                onClick={handlePullSync}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.05] px-3 py-1.5 text-[11px] text-white hover:bg-white/10"
              >
                <ArrowDownToLine size={12} /> Pull
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
