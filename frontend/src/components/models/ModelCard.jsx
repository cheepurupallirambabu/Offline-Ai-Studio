import {
  CheckCircle2,
  Download,
  HardDrive,
  Loader2,
  Play,
  RefreshCw,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { formatBytes } from '../../services/modelManagerService.js';

const BADGE_STYLES = {
  recommended: 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300',
  'may be slow': 'border-amber-400/25 bg-amber-400/10 text-amber-200',
  'not recommended': 'border-rose-400/25 bg-rose-400/10 text-rose-200',
};

export default function ModelCard({
  model,
  isActive,
  isLoading,
  initProgress,
  downloadState,
  busy,
  onLoad,
  onUnload,
  onRequestDownload,
  onCancelDownload,
  onRequestUpdate,
  onRequestDelete,
}) {
  const isExternal = model.engine === 'external';
  const isDownloading = downloadState?.modelId === model.id;
  const pct =
    isDownloading && typeof downloadState.progress === 'number'
      ? Math.round(downloadState.progress * 100)
      : isLoading && typeof initProgress?.progress === 'number'
        ? Math.round(initProgress.progress * 100)
        : null;

  const badge = model.compatibility?.badge || 'may be slow';
  const sizeText = model.actualSizeBytes ? formatBytes(model.actualSizeBytes) : model.sizeLabel;

  return (
    <article
      className={`flex flex-col justify-between rounded-2xl border p-4 backdrop-blur-xl transition ${
        isActive
          ? 'border-blue-400/40 bg-blue-500/[0.06] shadow-lg shadow-blue-950/30'
          : 'border-white/8 bg-slate-950/55 hover:border-white/15'
      }`}
    >
      <div>
        <div className="mb-2 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold text-white">{model.name}</h3>
            <p className="truncate font-mono text-[11px] text-slate-500">{model.id}</p>
          </div>
          <span
            className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize ${
              BADGE_STYLES[badge] || BADGE_STYLES['may be slow']
            }`}
            title={model.compatibility?.reason}
          >
            {badge}
          </span>
        </div>

        <p className="mb-3 text-xs leading-relaxed text-slate-400">{model.description}</p>

        <div className="mb-3 flex flex-wrap gap-1.5 text-[11px] text-slate-300">
          <span className="inline-flex items-center gap-1 rounded-lg border border-white/8 bg-white/[0.03] px-2 py-1">
            <HardDrive size={11} className="text-slate-400" />
            {sizeText}
          </span>
          {model.quantization ? (
            <span className="rounded-lg border border-white/8 bg-white/[0.03] px-2 py-1">
              {model.quantization}
            </span>
          ) : null}
          {model.contextLength ? (
            <span className="rounded-lg border border-white/8 bg-white/[0.03] px-2 py-1">
              {model.contextLength.toLocaleString()} ctx
            </span>
          ) : null}
          {model.supportsVision ? (
            <span className="rounded-lg border border-violet-400/20 bg-violet-400/10 px-2 py-1 text-violet-200">
              Vision
            </span>
          ) : null}
          {model.installed ? (
            <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/20 bg-emerald-400/10 px-2 py-1 text-emerald-300">
              <CheckCircle2 size={11} />
              Installed
            </span>
          ) : null}
        </div>

        {model.compatibility?.reason ? (
          <p className="mb-3 text-[11px] text-slate-500">{model.compatibility.reason}</p>
        ) : null}

        {isDownloading || isLoading ? (
          <div className="mb-3 rounded-xl border border-blue-400/20 bg-blue-500/[0.07] p-2.5">
            <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] text-blue-200">
              <span className="flex items-center gap-1.5 truncate">
                <Loader2 size={12} className="shrink-0 animate-spin" />
                {isDownloading ? downloadState.status : initProgress?.text || 'Initializing…'}
              </span>
              {pct !== null ? <span className="shrink-0 font-mono">{pct}%</span> : null}
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-blue-500 to-violet-500 transition-all"
                style={{ width: `${pct !== null ? pct : 35}%` }}
              />
            </div>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        {isExternal ? (
          <span className="text-[11px] text-slate-400">
            {model.externalStatus === 'phase-10'
              ? 'Manage in Voice / Settings (Browser Speech & local Whisper)'
              : 'Available via the ComfyUI installer above & Studio → Image Gen'}
          </span>
        ) : isDownloading ? (
          <button
            type="button"
            onClick={onCancelDownload}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/20"
          >
            <X size={13} />
            Cancel
          </button>
        ) : (
          <>
            {model.installed ? (
              isActive ? (
                <button
                  type="button"
                  onClick={onUnload}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/25 bg-amber-400/10 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-400/20 disabled:opacity-50"
                >
                  <Square size={12} />
                  Unload
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onLoad(model)}
                  disabled={busy || model.category === 'embedding'}
                  title={
                    model.category === 'embedding'
                      ? 'Embedding models are loaded automatically during RAG indexing (Phase 9).'
                      : undefined
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-3 py-1.5 text-xs font-medium text-white hover:from-blue-500 hover:to-violet-500 disabled:opacity-45"
                >
                  {isLoading ? <Loader2 size={12} className="animate-spin" /> : <Play size={12} />}
                  {isLoading ? 'Loading…' : 'Load'}
                </button>
              )
            ) : (
              <button
                type="button"
                onClick={() => onRequestDownload(model)}
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/15 disabled:opacity-45"
              >
                <Download size={13} />
                Download
              </button>
            )}

            {model.installed && model.engine === 'ollama' ? (
              <button
                type="button"
                onClick={() => onRequestUpdate(model)}
                disabled={busy}
                aria-label={`Update ${model.name}`}
                title="Update (re-pull latest tag)"
                className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs text-slate-300 hover:bg-white/[0.08] disabled:opacity-45"
              >
                <RefreshCw size={12} />
                Update
              </button>
            ) : null}

            {model.installed ? (
              <button
                type="button"
                onClick={() => onRequestDelete(model)}
                disabled={busy}
                aria-label={`Delete ${model.name}`}
                title="Delete local model"
                className="ml-auto inline-flex items-center gap-1 rounded-xl border border-rose-400/15 bg-rose-500/[0.06] px-2.5 py-1.5 text-xs text-rose-300 hover:bg-rose-500/15 disabled:opacity-45"
              >
                <Trash2 size={12} />
                Delete
              </button>
            ) : null}
          </>
        )}
      </div>
    </article>
  );
}
