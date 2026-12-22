import { AlertTriangle, ArrowRight, X } from 'lucide-react';

export default function FallbackOfferModal({ offer, onAccept, onDismiss }) {
  if (!offer?.suggestedModel) return null;

  const { failedModelId, reason, suggestedModel } = offer;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fallback-offer-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-amber-400/25 bg-slate-950 p-5 shadow-2xl">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="grid size-9 place-items-center rounded-xl bg-amber-400/15 text-amber-300">
              <AlertTriangle size={18} />
            </div>
            <div>
              <h2 id="fallback-offer-title" className="text-base font-semibold text-white">
                Low memory detected
              </h2>
              <p className="text-xs text-slate-400">No silent switch was performed</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss fallback offer"
            className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X size={16} />
          </button>
        </div>

        <p className="mb-3 text-xs leading-relaxed text-slate-300">
          Loading <span className="font-mono text-white">{failedModelId}</span> failed due to memory limits:
        </p>
        <p className="mb-4 rounded-xl border border-white/8 bg-white/[0.03] p-2.5 font-mono text-[11px] text-rose-200">
          {reason}
        </p>

        <div className="mb-4 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] p-3 text-xs">
          <p className="mb-1 text-slate-400">Recommended smaller alternative:</p>
          <p className="font-semibold text-white">{suggestedModel.name}</p>
          <p className="mt-0.5 text-slate-300">
            {suggestedModel.sizeLabel} · {suggestedModel.installed ? 'Already installed' : 'Download confirmation required'}
          </p>
        </div>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onDismiss}
            className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-medium text-slate-300 hover:bg-white/[0.08]"
          >
            Keep current
          </button>
          <button
            type="button"
            onClick={() => onAccept(suggestedModel)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-xs font-medium text-white hover:from-blue-500 hover:to-violet-500"
          >
            {suggestedModel.installed ? 'Switch & Load' : 'Review Download'}
            <ArrowRight size={13} />
          </button>
        </div>
      </div>
    </div>
  );
}
