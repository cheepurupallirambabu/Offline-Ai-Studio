import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Columns2,
  Cpu,
  Gauge,
  HardDrive,
  RefreshCw,
  Square,
  Timer,
} from 'lucide-react';
import { useDevice } from '../hooks/useDevice.js';
import { useModels } from '../hooks/useModels.js';
import { MODEL_CATEGORIES } from '../services/modelCatalogService.js';
import { formatBytes } from '../services/modelManagerService.js';
import ModelCard from '../components/models/ModelCard.jsx';
import DownloadConfirmModal from '../components/models/DownloadConfirmModal.jsx';
import FallbackOfferModal from '../components/models/FallbackOfferModal.jsx';
import BenchmarkPanel from '../components/models/BenchmarkPanel.jsx';
import CompareView from '../components/models/CompareView.jsx';
import WebGpuNoticeBanner from '../components/layout/WebGpuNoticeBanner.jsx';
import ComfyInstallerPanel from '../components/vision/ComfyInstallerPanel.jsx';

export default function ModelsPage() {
  const { device, activeEngineType, engineCapabilities } = useDevice();
  const {
    models,
    refreshing,
    listError,
    refreshModels,
    activeModelId,
    modelState,
    modelError,
    setModelError,
    initProgress,
    downloadState,
    loadModel,
    unloadModel,
    downloadModel,
    cancelDownload,
    deleteModel,
    storageSummary,
    idleTimeoutMin,
    setIdleTimeoutMin,
    fallbackOffer,
    dismissFallbackOffer,
  } = useModels();

  const [tab, setTab] = useState('chat'); // chat | embedding | vision | speech | image | benchmark | compare
  const [confirmRequest, setConfirmRequest] = useState(null); // { model, action: 'download' | 'update' }
  const [deleteTarget, setDeleteTarget] = useState(null);

  const busy = modelState === 'loading' || Boolean(downloadState);
  const filteredModels = models.filter((m) => m.category === tab);

  const handleConfirmDownload = async (model) => {
    setConfirmRequest(null);
    await downloadModel(model.id);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    await deleteModel(target.id);
  };

  const handleAcceptFallback = async (suggestedModel) => {
    dismissFallbackOffer();
    if (suggestedModel.installed) {
      await loadModel(suggestedModel.id);
    } else {
      setConfirmRequest({ model: suggestedModel, action: 'download' });
    }
  };

  return (
    <div className="space-y-5">
      <WebGpuNoticeBanner />
      <section className="rounded-2xl border border-white/8 bg-slate-950/55 p-5 shadow-2xl shadow-black/20 backdrop-blur-xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="grid size-11 place-items-center rounded-xl bg-gradient-to-br from-blue-500/20 to-violet-500/20 text-blue-300">
              <Cpu size={22} />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-white">Model Management</h1>
              <p className="text-xs text-slate-400">
                Engine:{' '}
                <span className="font-medium text-slate-200">
                  {engineCapabilities?.label || activeEngineType.toUpperCase()}
                </span>
                {' · '}
                {storageSummary.installedCount} installed ({formatBytes(storageSummary.totalInstalledBytes)})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-slate-300">
              <Timer size={13} className="text-slate-400" />
              <span>Idle unload</span>
              <select
                value={idleTimeoutMin}
                onChange={(e) => setIdleTimeoutMin(Number(e.target.value))}
                className="bg-transparent text-white outline-none"
                aria-label="Idle model unload timeout"
              >
                <option className="bg-slate-900" value={0}>Off</option>
                <option className="bg-slate-900" value={5}>5 min</option>
                <option className="bg-slate-900" value={15}>15 min</option>
                <option className="bg-slate-900" value={30}>30 min</option>
                <option className="bg-slate-900" value={60}>60 min</option>
              </select>
            </label>

            <button
              type="button"
              onClick={refreshModels}
              disabled={refreshing}
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-slate-200 hover:bg-white/[0.08] disabled:opacity-50"
            >
              <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
              Refresh
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/8 pt-4 text-xs">
          <div className="flex items-center gap-2">
            {activeModelId && modelState === 'ready' ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1 text-emerald-300">
                <CheckCircle2 size={13} />
                Active &amp; ready: <strong className="font-mono">{activeModelId}</strong>
              </span>
            ) : modelState === 'loading' ? (
              <span className="rounded-full border border-blue-400/25 bg-blue-400/10 px-3 py-1 text-blue-200">
                Initializing {initProgress?.modelId || 'model'}…
              </span>
            ) : (
              <span className="text-slate-400">No model currently loaded in memory.</span>
            )}
          </div>

          <div className="flex items-center gap-3">
            {storageSummary.browserQuotaBytes > 0 ? (
              <span className="inline-flex items-center gap-1.5 text-slate-400">
                <HardDrive size={13} />
                Browser storage: {formatBytes(storageSummary.browserUsageBytes)} /{' '}
                {formatBytes(storageSummary.browserQuotaBytes)}
                {storageSummary.persisted === true ? ' (persistent)' : ''}
              </span>
            ) : null}
            {activeModelId ? (
              <button
                type="button"
                onClick={unloadModel}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/25 bg-amber-400/10 px-3 py-1 text-amber-200 hover:bg-amber-400/20"
              >
                <Square size={11} />
                Unload
              </button>
            ) : null}
          </div>
        </div>
      </section>

      {activeEngineType === 'lan' ? (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-400/20 bg-amber-400/[0.06] p-4 text-xs text-amber-100">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-300" />
          LAN host mode is disabled until pairing and explicit approval are implemented in Phase 13. Switch to
          Ollama or WebLLM on the Device tab to manage local models.
        </div>
      ) : null}

      {listError || modelError ? (
        <div className="flex items-start justify-between gap-3 rounded-2xl border border-rose-400/20 bg-rose-500/10 p-4 text-xs text-rose-200">
          <div className="flex items-start gap-2.5">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" />
            <span>{modelError || listError}</span>
          </div>
          {modelError ? (
            <button
              type="button"
              onClick={() => setModelError(null)}
              className="text-rose-300 underline hover:text-white"
            >
              Dismiss
            </button>
          ) : null}
        </div>
      ) : null}

      <nav className="flex flex-wrap gap-2" aria-label="Model categories and tools">
        {MODEL_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setTab(cat.id)}
            className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
              tab === cat.id
                ? 'border-blue-400/40 bg-blue-500/15 text-white'
                : 'border-white/8 bg-white/[0.03] text-slate-400 hover:border-white/15 hover:text-slate-200'
            }`}
          >
            {cat.label}
          </button>
        ))}
        <div className="ml-auto flex gap-2">
          <button
            type="button"
            onClick={() => setTab('benchmark')}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
              tab === 'benchmark'
                ? 'border-violet-400/40 bg-violet-500/15 text-white'
                : 'border-white/8 bg-white/[0.03] text-slate-400 hover:text-slate-200'
            }`}
          >
            <Gauge size={13} />
            Benchmark
          </button>
          <button
            type="button"
            onClick={() => setTab('compare')}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
              tab === 'compare'
                ? 'border-violet-400/40 bg-violet-500/15 text-white'
                : 'border-white/8 bg-white/[0.03] text-slate-400 hover:text-slate-200'
            }`}
          >
            <Columns2 size={13} />
            Compare
          </button>
        </div>
      </nav>

      {tab === 'benchmark' ? (
        <BenchmarkPanel />
      ) : tab === 'compare' ? (
        <CompareView />
      ) : (
        <div className="space-y-4">
          {tab === 'image' && !device?.isMobile ? <ComfyInstallerPanel /> : null}
          <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredModels.map((model) => (
              <ModelCard
                key={model.id}
                model={model}
                isActive={activeModelId === model.id && modelState === 'ready'}
                isLoading={modelState === 'loading' && initProgress?.modelId === model.id}
                initProgress={initProgress}
                downloadState={downloadState}
                busy={busy || activeEngineType === 'lan'}
                onLoad={(m) => loadModel(m.id)}
                onUnload={unloadModel}
                onRequestDownload={(m) => setConfirmRequest({ model: m, action: 'download' })}
                onCancelDownload={cancelDownload}
                onRequestUpdate={(m) => setConfirmRequest({ model: m, action: 'update' })}
                onRequestDelete={(m) => setDeleteTarget(m)}
              />
            ))}
          </section>
        </div>
      )}

      <DownloadConfirmModal
        model={confirmRequest?.model}
        action={confirmRequest?.action}
        storageSummary={storageSummary}
        onConfirm={handleConfirmDownload}
        onCancel={() => setConfirmRequest(null)}
      />

      <FallbackOfferModal
        offer={fallbackOffer}
        onAccept={handleAcceptFallback}
        onDismiss={dismissFallbackOffer}
      />

      {deleteTarget ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl border border-rose-400/25 bg-slate-950 p-5 shadow-2xl">
            <h2 className="mb-2 text-base font-semibold text-white">Delete local model?</h2>
            <p className="mb-4 text-xs text-slate-300">
              Remove <strong className="font-mono text-white">{deleteTarget.id}</strong> from local storage?
              You will need to re-download it to use it again offline.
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
    </div>
  );
}
