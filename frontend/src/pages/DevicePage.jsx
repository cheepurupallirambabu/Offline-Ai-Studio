import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  HardDrive,
  MonitorSmartphone,
  RefreshCw,
  ShieldAlert,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { useDevice } from '../hooks/useDevice.js';
import { usePwaInstall } from '../hooks/usePwaInstall.js';
import { ENGINE_METADATA } from '../services/engineFactory.js';
import { checkStorageHealth } from '../services/memoryPolicy.js';

function Capability({ label, value, hint }) {
  return (
    <div className="flex flex-col justify-between gap-1 rounded-xl border border-white/6 bg-white/[0.025] px-4 py-3">
      <div className="flex items-center justify-between gap-4">
        <span className="text-sm text-slate-400">{label}</span>
        <span className="text-right text-sm font-medium text-slate-100">{value}</span>
      </div>
      {hint ? <span className="text-[11px] text-slate-500">{hint}</span> : null}
    </div>
  );
}

function FeaturePill({ label, enabled }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${
        enabled
          ? 'border-emerald-400/20 bg-emerald-400/[0.08] text-emerald-300'
          : 'border-white/10 bg-white/[0.03] text-slate-400'
      }`}
    >
      {enabled ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
      {label}
    </span>
  );
}

function formatStorage(storage) {
  if (!storage) return 'Unavailable';
  const usedMB = Math.round(storage.usageBytes / 1024 / 1024);
  const quotaMB = Math.round(storage.quotaBytes / 1024 / 1024);
  const persistLabel =
    storage.persisted === true ? ' · persistent' : storage.persisted === false ? ' · best-effort' : '';
  return `${usedMB.toLocaleString()} MB / ${quotaMB.toLocaleString()} MB${persistLabel}`;
}

function formatGpu(device) {
  const info = device.adapterInfo;
  if (!device.webGPU) return 'Unavailable';
  const name = info?.description || info?.device || info?.architecture || info?.vendor || 'Available';
  if (device.gpuEstimate?.estimatedVramGB) {
    return `${name} (~${device.gpuEstimate.estimatedVramGB} GB VRAM est.)`;
  }
  return name;
}

export default function DevicePage() {
  const {
    device,
    detectError,
    activeEngineType,
    manualOverride,
    setManualOverride,
    lowMemoryOverride,
    setLowMemoryMode,
    memoryPolicy,
    requestPersistStorage,
    engineCapabilities,
    engineStatus,
    refreshEngineStatus,
    redetectDevice,
  } = useDevice();
  const { canInstall, installed, promptInstall } = usePwaInstall();
  const [persistNotice, setPersistNotice] = useState(null);

  if (detectError) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-rose-400/20 bg-rose-500/10 p-6 text-center">
        <p className="mb-3 text-sm text-rose-200">{detectError}</p>
        <button
          type="button"
          onClick={redetectDevice}
          className="rounded-xl bg-white/10 px-4 py-2 text-sm text-white hover:bg-white/15"
        >
          Retry detection
        </button>
      </div>
    );
  }

  if (!device) {
    return <div className="py-12 text-center text-sm text-slate-400">Detecting this device…</div>;
  }

  const handleRequestPersist = async () => {
    const res = await requestPersistStorage();
    if (!res.supported) {
      setPersistNotice('This browser does not support navigator.storage.persist().');
    } else if (res.persisted) {
      setPersistNotice('Persistent storage granted. Browser eviction risk is reduced.');
    } else {
      setPersistNotice(
        'Browser denied persistent storage for now (common before installing the PWA or bookmarking).',
      );
    }
  };

  const memoryLabel = device.deviceMemoryEstimate
    ? `${device.deviceMemoryEstimate} GB${device.deviceMemoryCappedHint ? '+' : ''}`
    : 'Unavailable';
  const memoryHint = device.deviceMemoryCappedHint
    ? 'Browser-capped estimate (not free RAM; real RAM may be higher).'
    : device.deviceMemoryEstimate
      ? 'Browser estimate only, not free RAM.'
      : undefined;

  const micLabel =
    device.media?.audioInputCount !== null && device.media?.audioInputCount !== undefined
      ? device.media.audioInputCount > 0
        ? `Detected (${device.media.audioInputCount})`
        : 'None found'
      : device.microphoneAvailable
        ? 'API available'
        : 'Unavailable';

  const camLabel =
    device.media?.videoInputCount !== null && device.media?.videoInputCount !== undefined
      ? device.media.videoInputCount > 0
        ? `Detected (${device.media.videoInputCount})`
        : 'None found'
      : device.cameraAvailable
        ? 'API available'
        : 'Unavailable';

  const features = device.recommendation.features || {};
  const storageHealth = checkStorageHealth(device.storage, 0, { engineType: activeEngineType });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-white">
            Device readiness, memory &amp; offline PWA
          </h1>
          <p className="text-xs text-slate-400">
            Estimated hardware tier, browser capabilities, engine selection, and storage persistence.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {canInstall ? (
            <button
              type="button"
              onClick={promptInstall}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-blue-600 to-violet-600 px-3.5 py-2 text-xs font-medium text-white hover:from-blue-500 hover:to-violet-500"
            >
              <Download size={14} />
              Install App
            </button>
          ) : installed ? (
            <span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1.5 text-xs text-emerald-300">
              Installed PWA
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => {
              redetectDevice();
              refreshEngineStatus();
            }}
            className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-slate-200 transition hover:bg-white/[0.08]"
            aria-label="Re-check device capabilities and engine status"
          >
            <RefreshCw size={14} />
            Refresh
          </button>
        </div>
      </div>

      {device.compatibility?.issues?.length > 0 ? (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-400/20 bg-amber-400/[0.06] p-4 text-sm text-amber-100">
          <AlertTriangle className="mt-0.5 shrink-0 text-amber-300" size={18} />
          <div className="space-y-1">
            <p className="font-medium text-amber-200">Compatibility notices</p>
            {device.compatibility.issues.map((issue) => (
              <p key={issue} className="text-xs leading-relaxed text-amber-100/80">
                {issue}
              </p>
            ))}
          </div>
        </div>
      ) : null}

      <section className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="rounded-2xl border border-white/8 bg-slate-950/55 p-5 shadow-2xl shadow-black/20 backdrop-blur-xl">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="grid size-11 place-items-center rounded-xl bg-blue-500/10 text-blue-400">
                <MonitorSmartphone size={22} />
              </div>
              <div>
                <h2 className="font-semibold text-white">
                  {device.platform} · {device.compatibility?.browserLabel || device.browser?.name}
                </h2>
                <p className="text-sm capitalize text-slate-400">
                  {device.tier} hardware tier (estimated)
                </p>
              </div>
            </div>
            <span className="rounded-full border border-blue-400/20 bg-blue-400/10 px-3 py-1 text-xs font-medium uppercase tracking-wider text-blue-300">
              {device.tier}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Capability label="Secure context" value={device.secureContext ? 'Yes' : 'No'} />
            <Capability label="WebGPU" value={device.webGPU ? 'Available' : 'Unavailable'} />
            <Capability label="GPU adapter" value={formatGpu(device)} />
            <Capability label="Device memory" value={memoryLabel} hint={memoryHint} />
            <Capability label="CPU threads" value={device.cpuConcurrency || 'Unavailable'} />
            <Capability label="Storage" value={formatStorage(device.storage)} />
            <Capability label="Microphone" value={micLabel} />
            <Capability label="Camera" value={camLabel} />
            <Capability label="Web Crypto" value={device.webCrypto ? 'Available' : 'Unavailable'} />
            <Capability label="WebAuthn" value={device.webAuthn ? 'Available' : 'Unavailable'} />
          </div>

          <div className="mt-5 border-t border-white/8 pt-4">
            <p className="mb-2.5 text-xs font-medium uppercase tracking-wider text-slate-500">
              Recommended feature set for this tier
            </p>
            <div className="flex flex-wrap gap-2">
              <FeaturePill label="Chat" enabled={features.chat} />
              <FeaturePill label="Embeddings" enabled={features.embeddings} />
              <FeaturePill label="Speech-to-text" enabled={features.voiceStt} />
              <FeaturePill label="Text-to-speech" enabled={features.voiceTts} />
              <FeaturePill label="OCR" enabled={features.ocr} />
              <FeaturePill label="Vision" enabled={features.vision} />
              <FeaturePill label="Image Gen" enabled={features.imageGen} />
              <FeaturePill label="Heavy RAG Indexing" enabled={features.heavyRagIndexing} />
            </div>
          </div>
        </div>

        <aside className="rounded-2xl border border-white/8 bg-slate-950/55 p-5 shadow-2xl shadow-black/20 backdrop-blur-xl">
          <div className="mb-5 flex items-center gap-3">
            <div className="grid size-11 place-items-center rounded-xl bg-violet-500/10 text-violet-400">
              <Cpu size={22} />
            </div>
            <div>
              <h2 className="font-semibold text-white">Recommended engine</h2>
              <p className="text-sm text-slate-400">
                {ENGINE_METADATA[device.recommendation.engine]?.label || device.recommendation.engine}
              </p>
            </div>
          </div>

          <label
            className="mb-2 block text-xs font-medium uppercase tracking-wider text-slate-500"
            htmlFor="engine"
          >
            Manual engine override
          </label>
          <select
            id="engine"
            className="mb-4 w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-3 text-sm text-white outline-none focus:border-blue-400"
            value={manualOverride}
            onChange={(event) => setManualOverride(event.target.value)}
          >
            <option value="">
              Auto ({ENGINE_METADATA[device.recommendation.engine]?.label || device.recommendation.engine})
            </option>
            <option value="ollama">{ENGINE_METADATA.ollama.label}</option>
            <option value="webllm">{ENGINE_METADATA.webllm.label}</option>
            <option value="lan">{ENGINE_METADATA.lan.label}</option>
          </select>

          <div className="space-y-2.5 text-sm">
            <div>
              <span className="text-slate-500">Active engine:</span>{' '}
              <span className="font-medium uppercase text-slate-100">{activeEngineType}</span>
            </div>
            <div>
              <span className="text-slate-500">Starter model:</span>{' '}
              <span className="text-slate-200">{device.recommendation.modelLabel}</span>
            </div>
            <div>
              <span className="text-slate-500">Context length:</span>{' '}
              <span className="text-slate-200">
                {device.recommendation.contextLength.toLocaleString()} tokens
              </span>
            </div>
            <div>
              <span className="text-slate-500">Max output tokens:</span>{' '}
              <span className="text-slate-200">
                {device.recommendation.maxOutputTokens.toLocaleString()} tokens
              </span>
            </div>
            <p className="rounded-xl border border-blue-400/10 bg-blue-400/[0.05] p-3 text-xs leading-relaxed text-slate-300">
              {device.recommendation.note}
            </p>
          </div>

          {engineCapabilities ? (
            <div className="mt-4 rounded-xl border border-white/8 bg-white/[0.02] p-3 text-xs text-slate-400">
              <p className="mb-1.5 font-medium text-slate-300">Engine interface capabilities</p>
              <p>
                Streaming: {engineCapabilities.streaming ? 'Yes' : 'No'} · Vision:{' '}
                {engineCapabilities.vision ? 'Yes' : 'No'} · Tools:{' '}
                {engineCapabilities.tools ? 'Yes' : 'No'} · Embeddings:{' '}
                {engineCapabilities.embeddings ? 'Yes' : 'No'}
              </p>
            </div>
          ) : null}

          {activeEngineType === 'lan' ? (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] p-3 text-xs text-amber-100">
              <WifiOff className="mt-0.5 shrink-0 text-amber-300" size={15} />
              <div>
                <p className="font-medium text-amber-200">
                  Remote LAN Host mode: {engineStatus?.running ? 'Connected' : 'Not connected'}
                </p>
                <p className="mt-0.5 text-amber-100/80">
                  {engineStatus?.remoteHost
                    ? `Requests run on paired PC at ${engineStatus.remoteHost}.`
                    : engineStatus?.error || 'Pair this device on the Privacy page to connect.'}
                </p>
              </div>
            </div>
          ) : engineStatus ? (
            <div className="mt-4 rounded-xl border border-white/8 bg-white/[0.02] p-3 text-xs text-slate-400">
              Engine check:{' '}
              <span
                className={`font-medium ${engineStatus.running ? 'text-emerald-300' : 'text-amber-300'}`}
              >
                {engineStatus.running ? 'reachable' : 'not reachable'}
              </span>
              {engineStatus.version ? ` (v${engineStatus.version})` : ''}
              {engineStatus.error ? ` — ${engineStatus.error}` : ''}
            </div>
          ) : null}
        </aside>
      </section>

      <section className="grid gap-5 md:grid-cols-2">
        <div className="rounded-2xl border border-white/8 bg-slate-950/55 p-5 backdrop-blur-xl">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <ShieldAlert size={16} className="text-violet-400" />
              Memory guardrails
            </div>
            <select
              value={lowMemoryOverride === null ? 'auto' : lowMemoryOverride ? 'on' : 'off'}
              onChange={(e) => {
                const v = e.target.value;
                setLowMemoryMode(v === 'auto' ? null : v === 'on');
              }}
              aria-label="Low-memory mode"
              className="rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1 text-xs text-white"
            >
              <option value="auto">Auto ({memoryPolicy.autoLow ? 'Low-memory ON' : 'Standard'})</option>
              <option value="on">Force Low-memory ON</option>
              <option value="off">Force Standard</option>
            </select>
          </div>
          <div className="space-y-1.5 text-xs text-slate-300">
            <p>Max context: <strong>{memoryPolicy.maxContextLength.toLocaleString()}</strong> tokens</p>
            <p>Max output: <strong>{memoryPolicy.maxOutputTokens.toLocaleString()}</strong> tokens</p>
            <p>RAG indexing batch size: <strong>{memoryPolicy.ragBatchSize}</strong></p>
            <p>
              Image gen alongside LLM:{' '}
              <strong>{memoryPolicy.allowImageGenAlongsideLLM ? 'Allowed' : 'Disabled'}</strong>
            </p>
          </div>
          {memoryPolicy.warnings.map((w) => (
            <p
              key={w}
              className="mt-3 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] p-2.5 text-[11px] leading-relaxed text-amber-100"
            >
              {w}
            </p>
          ))}
        </div>

        <div className="rounded-2xl border border-white/8 bg-slate-950/55 p-5 backdrop-blur-xl">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <HardDrive size={16} className="text-blue-400" />
              Offline storage &amp; eviction protection
            </div>
            <button
              type="button"
              onClick={handleRequestPersist}
              disabled={device.storage?.persisted === true}
              className="rounded-lg border border-white/10 bg-white/[0.05] px-2.5 py-1 text-xs text-slate-200 hover:bg-white/10 disabled:opacity-50"
            >
              {device.storage?.persisted === true ? 'Persistent' : 'Request persistent'}
            </button>
          </div>
          <p className="mb-2 text-xs leading-relaxed text-slate-400">
            The service worker caches the app shell offline. Model weights are stored separately in{' '}
            <strong className="text-slate-200">Ollama</strong> (desktop) or{' '}
            <strong className="text-slate-200">WebLLM Cache / IndexedDB</strong> (mobile), so persistence
            depends on disk quota and browser eviction policies.
          </p>
          {storageHealth.note ? (
            <p className="mt-2 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] p-2.5 text-[11px] text-emerald-200">
              {storageHealth.note}
            </p>
          ) : null}
          {storageHealth.warnings.map((w) => (
            <p
              key={w}
              className="mt-2 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] p-2.5 text-[11px] text-amber-100"
            >
              {w}
            </p>
          ))}
          {persistNotice ? <p className="mt-2 text-[11px] text-blue-200">{persistNotice}</p> : null}
        </div>
      </section>
    </div>
  );
}
