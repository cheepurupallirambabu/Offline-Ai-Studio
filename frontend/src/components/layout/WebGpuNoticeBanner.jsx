import { AlertTriangle, Wifi } from 'lucide-react';
import { useDevice } from '../../hooks/useDevice.js';

/**
 * Shown when on-device WebLLM cannot run because WebGPU is missing.
 * Never switches to LAN or cloud automatically — requires explicit user approval.
 */
export default function WebGpuNoticeBanner() {
  const { device, activeEngineType, setManualOverride } = useDevice();

  if (!device) return null;
  const shouldShow =
    !device.webGPU && (activeEngineType === 'webllm' || (device.isMobile && activeEngineType !== 'lan'));

  if (!shouldShow) return null;

  return (
    <div className="mb-3 flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-amber-400/25 bg-amber-400/[0.07] p-4 text-xs text-amber-100">
      <div className="flex items-start gap-2.5">
        <AlertTriangle size={17} className="mt-0.5 shrink-0 text-amber-300" />
        <div className="space-y-1">
          <p className="font-semibold text-amber-200">WebGPU unavailable for on-device AI</p>
          <p className="leading-relaxed text-amber-100/80">
            This browser does not expose WebGPU, so WebLLM cannot run locally on this device. No cloud fallback
            will ever be used. On Android, open this app in an up-to-date Chrome/Edge browser with WebGPU enabled,
            or explicitly opt into LAN host mode.
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setManualOverride('lan')}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-amber-300/30 bg-amber-400/15 px-3 py-2 font-medium text-amber-100 hover:bg-amber-400/25"
      >
        <Wifi size={13} />
        Use LAN host mode (explicit opt-in)
      </button>
    </div>
  );
}
