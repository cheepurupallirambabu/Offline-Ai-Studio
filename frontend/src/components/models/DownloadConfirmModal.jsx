import { AlertTriangle, Download, HardDrive, X } from 'lucide-react';
import { formatBytes } from '../../services/modelManagerService.js';

export default function DownloadConfirmModal({
  model,
  action = 'download',
  storageSummary,
  onConfirm,
  onCancel,
}) {
  if (!model) return null;

  const isNotRecommended = model.compatibility?.badge === 'not recommended';
  const isMayBeSlow = model.compatibility?.badge === 'may be slow';
  const freeBytes =
    storageSummary?.browserQuotaBytes > 0
      ? Math.max(0, storageSummary.browserQuotaBytes - storageSummary.browserUsageBytes)
      : null;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="download-confirm-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-slate-950 p-5 shadow-2xl">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="grid size-9 place-items-center rounded-xl bg-blue-500/15 text-blue-400">
              <Download size={18} />
            </div>
            <div>
              <h2 id="download-confirm-title" className="text-base font-semibold text-white">
                {action === 'update' ? 'Confirm model update' : 'Confirm model download'}
              </h2>
              <p className="text-xs text-slate-400">{model.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X size={16} />
          </button>
        </div>

        <div className="mb-4 space-y-2 rounded-xl border border-white/8 bg-white/[0.03] p-3 text-xs text-slate-300">
          <div className="flex items-center justify-between gap-3">
            <span className="text-slate-400">Model ID</span>
            <span className="font-mono text-slate-100">{model.id}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-slate-400">Download size</span>
            <span className="inline-flex items-center gap-1 font-medium text-white">
              <HardDrive size={12} />
              {model.sizeLabel || formatBytes(model.sizeBytes)}
            </span>
          </div>
          {model.quantization ? (
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-400">Quantization</span>
              <span>{model.quantization}</span>
            </div>
          ) : null}
          {freeBytes !== null && model.engine === 'webllm' ? (
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-400">Browser quota free (est.)</span>
              <span>{formatBytes(freeBytes)}</span>
            </div>
          ) : null}
        </div>

        {isNotRecommended || isMayBeSlow ? (
          <div
            className={`mb-4 flex items-start gap-2.5 rounded-xl border p-3 text-xs ${
              isNotRecommended
                ? 'border-rose-400/25 bg-rose-500/10 text-rose-200'
                : 'border-amber-400/25 bg-amber-400/10 text-amber-100'
            }`}
          >
            <AlertTriangle size={15} className="mt-0.5 shrink-0" />
            <span>
              <strong>{model.compatibility.badge}:</strong> {model.compatibility.reason}
            </span>
          </div>
        ) : null}

        <p className="mb-4 text-[11px] leading-relaxed text-slate-500">
          {model.engine === 'webllm'
            ? 'Weights will be downloaded directly into browser storage for on-device WebGPU inference. Do not close the tab until initialization completes.'
            : 'Weights will be pulled into your local Ollama instance. You can cancel the download at any time.'}
        </p>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-medium text-slate-300 hover:bg-white/[0.08]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onConfirm(model)}
            className="rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-xs font-medium text-white hover:from-blue-500 hover:to-violet-500"
          >
            {action === 'update' ? 'Confirm & Update' : 'Confirm & Download'}
          </button>
        </div>
      </div>
    </div>
  );
}
