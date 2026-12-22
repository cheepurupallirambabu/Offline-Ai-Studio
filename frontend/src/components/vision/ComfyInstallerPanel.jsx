import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  FolderOpen,
  Loader2,
  Play,
  RefreshCw,
  Square,
  Trash2,
} from 'lucide-react';
import { formatBytes } from '../../services/modelManagerService.js';

function getItemBadgeColor(item) {
  if (item.downloaded) return 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300';
  if (item.recommended) return 'border-blue-400/30 bg-blue-500/15 text-blue-200';
  if (item.id === 'sdxl-base') return 'border-amber-400/25 bg-amber-400/10 text-amber-200';
  return 'border-white/10 bg-white/[0.04] text-slate-300';
}

export default function ComfyInstallerPanel({ onComfyStarted, compact = false }) {
  const [catalog, setCatalog] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const [confirmItem, setConfirmItem] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [downloadState, setDownloadState] = useState(null); // { itemId, status, completed, total, progress }
  const [actionError, setActionError] = useState(null);
  const [actionNotice, setActionNotice] = useState(null);
  const [launchingMode, setLaunchingMode] = useState(null);

  const abortRef = useRef(null);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch('/api/comfy/catalog');
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Failed to load catalog (${res.status}).`);
      setCatalog(data);
    } catch (err) {
      setLoadError(err.message || 'Backend server is not reachable.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/comfy/catalog')
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || `Failed to load catalog (${res.status}).`);
        return data;
      })
      .then((data) => {
        if (active) {
          setCatalog(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setLoadError(err.message || 'Backend server is not reachable.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => () => abortRef.current?.abort(), []);

  const handleConfirmDownload = async (item) => {
    setConfirmItem(null);
    setActionError(null);
    setActionNotice(null);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setDownloadState({
      itemId: item.id,
      status: 'Starting download…',
      completed: 0,
      total: item.sizeBytes,
      progress: 0,
    });

    try {
      const res = await fetch('/api/comfy/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ itemId: item.id }),
      });

      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `Download rejected (${res.status}).`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let doneEvent = null;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line) continue;
          let evt;
          try {
            evt = JSON.parse(line);
          } catch {
            continue;
          }
          if (evt.error) throw new Error(evt.error);
          setDownloadState({
            itemId: item.id,
            status: evt.status || 'Downloading…',
            completed: evt.completed || 0,
            total: evt.total || item.sizeBytes,
            progress: typeof evt.progress === 'number' ? evt.progress : 0,
          });
          if (evt.done) doneEvent = evt;
        }
      }

      setActionNotice(
        item.kind === 'comfyui'
          ? `Downloaded ${item.filename}. Extract it into the folder below using 7-Zip, WinRAR, or Windows Explorer.`
          : `Downloaded ${item.filename}${doneEvent?.localPath ? ` to ${doneEvent.localPath}` : ''}.`,
      );
      await loadCatalog();
      onComfyStarted?.();
    } catch (err) {
      if (err.name === 'AbortError') {
        setActionNotice('Download cancelled and partial file removed.');
      } else {
        setActionError(err.message || 'Download failed.');
      }
    } finally {
      abortRef.current = null;
      setDownloadState(null);
    }
  };

  const handleCancelDownload = () => {
    abortRef.current?.abort();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const item = deleteTarget;
    setDeleteTarget(null);
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await fetch(`/api/comfy/files/${encodeURIComponent(item.id)}`, {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Delete failed (${res.status}).`);
      setActionNotice(`Removed ${item.filename}.`);
      await loadCatalog();
      onComfyStarted?.();
    } catch (err) {
      setActionError(err.message || 'Could not remove file.');
    }
  };

  const handleLaunch = async (mode) => {
    setLaunchingMode(mode);
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await fetch('/api/comfy/launch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Launch failed (${res.status}).`);
      if (data.alreadyRunning) {
        setActionNotice('ComfyUI is already running on port 8188. Click Check to refresh status.');
        onComfyStarted?.();
      } else if (data.starting) {
        setActionNotice(
          `ComfyUI is already starting${data.pid ? ` (PID ${data.pid})` : ''}. Please wait ~30–45 seconds before clicking Check — do not launch another copy.`,
        );
      } else {
        setActionNotice(
          `Started ComfyUI (${data.script}${data.pid ? `, PID ${data.pid}` : ''}). Startup takes ~30–45 seconds — please wait instead of clicking Launch again, then click Check.${
            data.hasCheckpoint === false
              ? ' Note: no checkpoint is installed yet. Download DreamShaper 8 below before generating images.'
              : ''
          }${data.logPath ? ` Logs: ${data.logPath}` : ''}`,
        );
        setTimeout(() => {
          onComfyStarted?.();
        }, 6000);
      }
    } catch (err) {
      setActionError(err.message || 'Could not launch ComfyUI.');
    } finally {
      setLaunchingMode(null);
    }
  };

  const comfyItems = catalog?.items?.filter((i) => i.kind === 'comfyui') || [];
  const checkpointItems = catalog?.items?.filter((i) => i.kind === 'checkpoint') || [];
  const hasDownloadedArchive = comfyItems.some((i) => i.downloaded);
  const busyDownload = Boolean(downloadState);

  const renderItemCard = (item) => {
    const isDownloading = downloadState?.itemId === item.id;
    const pct = isDownloading ? Math.round((downloadState.progress || 0) * 100) : 0;

    return (
      <article
        key={item.id}
        className={`flex flex-col justify-between rounded-xl border p-3.5 transition ${
          item.downloaded
            ? 'border-emerald-400/25 bg-emerald-500/[0.04]'
            : item.recommended
              ? 'border-blue-400/25 bg-blue-500/[0.04]'
              : 'border-white/10 bg-slate-900/50'
        }`}
      >
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h4 className="text-xs font-semibold text-white">{item.name}</h4>
            <span
              className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${getItemBadgeColor(item)}`}
            >
              {item.downloaded
                ? 'Downloaded'
                : item.recommended
                  ? 'Recommended'
                  : item.id === 'sdxl-base'
                    ? '8+ GB VRAM'
                    : item.sizeLabel}
            </span>
          </div>
          <p className="text-[11px] leading-relaxed text-slate-400">{item.description}</p>
          <p className="font-mono text-[10px] text-slate-500">
            {item.filename} · {item.downloaded && item.actualSizeBytes ? formatBytes(item.actualSizeBytes) : item.sizeLabel}
          </p>
          {item.vramHint ? (
            <p className="text-[10px] text-slate-400">Requirement: {item.vramHint}</p>
          ) : null}
        </div>

        <div className="mt-3 space-y-2">
          {isDownloading ? (
            <div className="space-y-1.5 rounded-lg border border-blue-400/20 bg-blue-500/10 p-2">
              <div className="flex items-center justify-between text-[11px] text-blue-200">
                <span className="flex items-center gap-1.5 truncate">
                  <Loader2 size={12} className="shrink-0 animate-spin" />
                  {downloadState.status}
                </span>
                <span className="font-mono">{pct}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-blue-500 to-violet-500 transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-300">
                <span>
                  {formatBytes(downloadState.completed)} / {formatBytes(downloadState.total)}
                </span>
                <button
                  type="button"
                  onClick={handleCancelDownload}
                  className="inline-flex items-center gap-1 text-rose-200 hover:text-white"
                >
                  <Square size={10} /> Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {item.downloaded ? (
                <>
                  <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300">
                    <CheckCircle2 size={13} /> Saved locally
                  </span>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    disabled={busyDownload}
                    className="ml-auto inline-flex items-center gap-1 rounded-lg border border-rose-400/20 bg-rose-500/10 px-2.5 py-1 text-[11px] text-rose-200 hover:bg-rose-500/20 disabled:opacity-45"
                  >
                    <Trash2 size={11} /> Delete
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmItem(item)}
                  disabled={busyDownload}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 px-3 py-1.5 text-[11px] font-medium text-white hover:from-blue-500 hover:to-violet-500 disabled:opacity-45"
                >
                  <Download size={12} /> Download ({item.sizeLabel})
                </button>
              )}
              <a
                href={item.officialPage || item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] text-slate-300 hover:bg-white/10 hover:text-white"
              >
                <ExternalLink size={11} /> Official
              </a>
            </div>
          )}
        </div>
      </article>
    );
  };

  return (
    <section
      className={`space-y-4 rounded-2xl border border-white/10 bg-slate-950/60 ${
        compact ? 'p-4' : 'p-5'
      } backdrop-blur-xl`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-white">Download ComfyUI &amp; Stable Diffusion</h3>
          <p className="mt-0.5 text-[11px] text-slate-400">
            Official builds downloaded straight to your PC from GitHub &amp; Hugging Face (loopback-only, allowlisted).
            For a 4 GB RTX 3050 laptop, choose <strong>NVIDIA CUDA 12.6</strong> + <strong>DreamShaper 8</strong>.
          </p>
        </div>
        <button
          type="button"
          onClick={loadCatalog}
          disabled={loading}
          className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[11px] text-slate-300 hover:bg-white/10 disabled:opacity-50"
        >
          <RefreshCw size={12} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      {catalog ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/8 bg-white/[0.02] px-3.5 py-2.5 text-[11px]">
          <div className="flex min-w-0 items-center gap-2 text-slate-300">
            <FolderOpen size={14} className="shrink-0 text-blue-300" />
            <span className="truncate font-mono text-[10px] text-slate-300" title={catalog.installDir}>
              Install dir: {catalog.installDir}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {catalog.canLaunchGpu ? (
              <button
                type="button"
                onClick={() => handleLaunch('gpu')}
                disabled={Boolean(launchingMode)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                {launchingMode === 'gpu' ? <Loader2 size={12} className="animate-spin" /> : <Play size={12} />}
                Launch ComfyUI (GPU)
              </button>
            ) : null}
            {catalog.canLaunchCpu ? (
              <button
                type="button"
                onClick={() => handleLaunch('cpu')}
                disabled={Boolean(launchingMode)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] px-3 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-white/15 disabled:opacity-50"
              >
                {launchingMode === 'cpu' ? <Loader2 size={12} className="animate-spin" /> : <Play size={12} />}
                Launch ComfyUI (CPU)
              </button>
            ) : null}
            {!catalog.canLaunchGpu && !catalog.canLaunchCpu ? (
              <span className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-0.5 text-[10px] text-slate-400">
                {hasDownloadedArchive ? 'Archive downloaded — extract to enable Launch' : 'Not extracted yet'}
              </span>
            ) : null}
          </div>
        </div>
      ) : null}

      {catalog && !catalog.extractedDir && hasDownloadedArchive ? (
        <div className="rounded-xl border border-amber-400/20 bg-amber-400/[0.06] p-3 text-[11px] leading-relaxed text-amber-100">
          <p className="font-medium text-amber-200">Next step: Extract the .7z archive</p>
          <p className="mt-1 text-amber-100/80">
            Extract the downloaded file inside <code className="font-mono">{catalog.installDir}\downloads\</code> into{' '}
            <code className="font-mono">{catalog.installDir}\</code> using 7-Zip, WinRAR, or Windows 11 Explorer so{' '}
            <code className="font-mono">ComfyUI_windows_portable\run_nvidia_gpu.bat</code> exists. If you downloaded a
            checkpoint before extracting, move it into{' '}
            <code className="font-mono">ComfyUI_windows_portable\ComfyUI\models\checkpoints\</code>, then click{' '}
            <strong>Refresh</strong>.
          </p>
        </div>
      ) : null}

      {catalog?.extractedDir && catalog.hasCheckpoint === false ? (
        <div className="rounded-xl border border-blue-400/20 bg-blue-500/[0.06] p-3 text-[11px] leading-relaxed text-blue-100">
          <p className="font-medium text-blue-200">Checkpoint needed before generating images</p>
          <p className="mt-1 text-blue-100/80">
            ComfyUI is extracted and ready to launch, but no <code>.safetensors</code> model is in{' '}
            <code className="font-mono">models\checkpoints\</code> yet. Download{' '}
            <strong>DreamShaper 8 (~2.13 GB)</strong> in section <strong>2. Stable Diffusion Checkpoints</strong> below.
          </p>
        </div>
      ) : null}

      {loadError ? (
        <p className="rounded-xl border border-rose-400/20 bg-rose-500/10 p-3 text-xs text-rose-200">
          {loadError}
        </p>
      ) : null}

      {actionError ? (
        <p className="rounded-xl border border-rose-400/20 bg-rose-500/10 p-3 text-xs text-rose-200">
          {actionError}
        </p>
      ) : null}

      {actionNotice ? (
        <p className="rounded-xl border border-emerald-400/20 bg-emerald-500/10 p-3 text-xs text-emerald-200">
          {actionNotice}
        </p>
      ) : null}

      {loading && !catalog ? (
        <div className="flex items-center gap-2 py-6 text-xs text-slate-400">
          <Loader2 size={14} className="animate-spin" /> Loading official download catalog…
        </div>
      ) : catalog ? (
        <div className="space-y-4">
          <div className="space-y-2">
            <h4 className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              1. ComfyUI Windows Portable (Engine)
            </h4>
            <div className={`grid gap-3 ${compact ? 'md:grid-cols-2' : 'md:grid-cols-2 xl:grid-cols-4'}`}>
              {comfyItems.map(renderItemCard)}
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              2. Stable Diffusion Checkpoints (Image Models)
            </h4>
            <div className={`grid gap-3 ${compact ? 'md:grid-cols-2' : 'md:grid-cols-3'}`}>
              {checkpointItems.map(renderItemCard)}
            </div>
          </div>
        </div>
      ) : null}

      {confirmItem ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="comfy-confirm-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-blue-400/25 bg-slate-950 p-5 shadow-2xl">
            <h2 id="comfy-confirm-title" className="text-base font-semibold text-white">
              Confirm download?
            </h2>
            <p className="mt-1 text-xs text-slate-300">{confirmItem.name}</p>

            <dl className="mt-4 space-y-1.5 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-[11px]">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Filename</dt>
                <dd className="truncate font-mono text-white">{confirmItem.filename}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Estimated size</dt>
                <dd className="font-semibold text-blue-200">{confirmItem.sizeLabel}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Save folder</dt>
                <dd className="truncate font-mono text-slate-300" title={confirmItem.targetDir}>
                  {confirmItem.targetDir}
                </dd>
              </div>
              {confirmItem.vramHint ? (
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-400">Hardware note</dt>
                  <dd className="text-slate-200">{confirmItem.vramHint}</dd>
                </div>
              ) : null}
            </dl>

            {confirmItem.id === 'sdxl-base' ? (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-400/25 bg-amber-400/10 p-2.5 text-[11px] text-amber-100">
                <AlertTriangle size={14} className="mt-0.5 shrink-0 text-amber-300" />
                <span>
                  SDXL Base 1.0 needs 8+ GB VRAM for smooth generation and may be very slow or run out of memory on
                  4 GB GPUs like an RTX 3050. Consider <strong>DreamShaper 8 (~2.13 GB)</strong> instead.
                </span>
              </div>
            ) : null}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <a
                href={confirmItem.officialPage || confirmItem.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-blue-300 hover:text-white"
              >
                <ExternalLink size={12} /> View official source
              </a>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmItem(null)}
                  className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-xs text-slate-300 hover:bg-white/[0.08]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleConfirmDownload(confirmItem)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-xs font-medium text-white hover:from-blue-500 hover:to-violet-500"
                >
                  <Download size={13} /> Download ({confirmItem.sizeLabel})
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {deleteTarget ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl border border-rose-400/25 bg-slate-950 p-5 shadow-2xl">
            <h2 className="mb-2 text-base font-semibold text-white">Delete downloaded file?</h2>
            <p className="mb-4 text-xs text-slate-300">
              Remove <strong className="font-mono text-white">{deleteTarget.filename}</strong> from local disk?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-xs text-slate-300 hover:bg-white/[0.08]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-medium text-white hover:bg-rose-500"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
