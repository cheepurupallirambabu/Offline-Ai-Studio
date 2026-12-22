const LOW_MEMORY_MODE_KEY = 'offline-ai-studio:low-memory-mode';

export function readStoredLowMemoryMode() {
  try {
    const raw = window.localStorage.getItem(LOW_MEMORY_MODE_KEY);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    return null; // null means auto from detected hardware tier
  } catch {
    return null;
  }
}

export function saveLowMemoryMode(enabled) {
  try {
    if (enabled === null) {
      window.localStorage.removeItem(LOW_MEMORY_MODE_KEY);
    } else {
      window.localStorage.setItem(LOW_MEMORY_MODE_KEY, String(Boolean(enabled)));
    }
  } catch {
    // Ignore storage errors.
  }
}

/**
 * Compute runtime memory guardrails for the active device and optional low-memory toggle.
 */
export function getMemoryPolicy(device, lowMemoryOverride = null) {
  const autoLow = !device || device.tier === 'low';
  const lowMemoryMode = lowMemoryOverride === null ? autoLow : Boolean(lowMemoryOverride);
  const isMobile = Boolean(device?.isMobile);
  const isLowAndroid =
    device?.platform === 'Android' &&
    ((device.deviceMemoryEstimate && device.deviceMemoryEstimate <= 4) || device.tier === 'low');

  const warnings = [];
  if (isLowAndroid) {
    warnings.push(
      'Low-memory Android device detected (~4 GB est.). Use the smallest quantized model (Qwen2.5-0.5B-Instruct-q4f16_1-MLC) and avoid running RAG indexing, speech, or image generation alongside chat.',
    );
  } else if (lowMemoryMode) {
    warnings.push(
      'Low-memory mode is active: context length, output tokens, and concurrent heavy tasks are restricted to prevent out-of-memory crashes.',
    );
  }

  return {
    lowMemoryMode,
    autoLow,
    allowImageGenAlongsideLLM: !lowMemoryMode && !isMobile,
    allowConcurrentRagIndexing: !lowMemoryMode && !isLowAndroid,
    allowConcurrentVoiceModels: !lowMemoryMode && !isLowAndroid,
    maxContextLength: lowMemoryMode ? 2048 : isMobile ? 4096 : device?.tier === 'high' ? 16384 : 8192,
    maxOutputTokens: lowMemoryMode ? 512 : isMobile ? 1024 : device?.tier === 'high' ? 4096 : 2048,
    ragBatchSize: lowMemoryMode ? 2 : isMobile ? 4 : 16,
    warnings,
  };
}

export async function requestPersistentStorage() {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
    return { supported: false, persisted: false };
  }
  try {
    const persisted = await navigator.storage.persist();
    return { supported: true, persisted };
  } catch {
    return { supported: true, persisted: false };
  }
}

export function checkStorageHealth(storage, neededBytes = 0, { engineType = 'webllm' } = {}) {
  const isOllama = engineType === 'ollama';
  if (!storage || !storage.quotaBytes) {
    return {
      status: isOllama ? 'healthy' : 'unknown',
      freeBytes: 0,
      warnings: isOllama ? [] : ['Browser storage quota could not be determined.'],
      note: isOllama
        ? 'Ollama stores model weights on your computer disk (not in browser storage).'
        : null,
    };
  }

  const freeBytes = Math.max(0, storage.quotaBytes - (storage.usageBytes || 0));
  const warnings = [];

  if (storage.persisted === false && !isOllama) {
    warnings.push(
      'Storage is best-effort and may be evicted by the browser under disk pressure. Model weights cached in browser storage are NOT protected by the service worker.',
    );
  }
  if (neededBytes > 0 && freeBytes < neededBytes) {
    warnings.push(
      `Estimated free quota (${Math.round(freeBytes / 1e6)} MB) is below the required size (${Math.round(neededBytes / 1e6)} MB).`,
    );
  } else if (freeBytes < 500 * 1024 * 1024 && !isOllama) {
    warnings.push('Less than 500 MB of browser storage quota appears free.');
  }

  return {
    status: warnings.length === 0 ? 'healthy' : 'warning',
    freeBytes,
    warnings,
    note: isOllama
      ? 'Desktop Ollama stores model weights on disk, unaffected by browser eviction. Browser storage only holds cached UI assets, IndexedDB mirror, and gallery images.'
      : null,
  };
}
