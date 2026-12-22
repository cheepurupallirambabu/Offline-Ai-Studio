/**
 * Device detection, hardware-tier classification, and engine recommendations.
 *
 * Important: Browser-reported metrics (such as navigator.deviceMemory) are
 * estimates only. Chromium-based browsers cap navigator.deviceMemory at 8 GB,
 * so it is NOT free RAM and cannot distinguish 8 GB from 32+ GB desktops.
 */

export const VERIFIED_WEBLLM_LOW_MODEL = 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC';
export const DEFAULT_OLLAMA_MODEL = 'qwen3:8b';
export const LOW_TIER_OLLAMA_MODEL = 'qwen3:1.7b';

export function detectPlatform(userAgent = navigator.userAgent) {
  if (/android/i.test(userAgent)) return 'Android';
  if (/iPad|iPhone|iPod/i.test(userAgent)) return 'iPhone/iPad';
  if (/Windows/i.test(userAgent)) return 'Windows';
  if (/Macintosh/i.test(userAgent)) return 'macOS';
  if (/Linux/i.test(userAgent)) return 'Linux';
  return 'Unknown';
}

export function detectBrowser(userAgent = navigator.userAgent) {
  if (/SamsungBrowser\/([\d.]+)/i.test(userAgent)) {
    return { name: 'Samsung Internet', version: RegExp.$1 };
  }
  if (/EdgA?\/([\d.]+)/i.test(userAgent)) {
    return { name: 'Edge', version: RegExp.$1 };
  }
  if (/OPR\/([\d.]+)/i.test(userAgent)) {
    return { name: 'Opera', version: RegExp.$1 };
  }
  if (/Firefox\/([\d.]+)/i.test(userAgent)) {
    return { name: 'Firefox', version: RegExp.$1 };
  }
  if (/Chrome\/([\d.]+)/i.test(userAgent)) {
    return { name: 'Chrome', version: RegExp.$1 };
  }
  if (/Version\/([\d.]+).*Safari/i.test(userAgent)) {
    return { name: 'Safari', version: RegExp.$1 };
  }
  return { name: 'Unknown', version: null };
}

export function assessBrowserCompatibility({ platform, browser, webGPU, secureContext }) {
  const isMobile = platform === 'Android' || platform === 'iPhone/iPad';
  const issues = [];

  if (!secureContext) {
    issues.push('Not a secure context (HTTPS or localhost required for WebGPU, Web Crypto, and microphone).');
  }
  if (isMobile && !webGPU) {
    if (platform === 'Android') {
      issues.push('WebGPU is unavailable. On Android, use an up-to-date Chrome/Edge browser with WebGPU enabled, or opt into LAN host mode.');
    } else {
      issues.push('WebGPU is unavailable on this iOS browser. On-device WebLLM inference requires WebGPU support.');
    }
  }
  if (isMobile && browser.name === 'Firefox') {
    issues.push('Firefox on mobile has limited WebGPU support for WebLLM; Chromium-based browsers are generally more compatible.');
  }

  return {
    compatible: issues.length === 0,
    onDeviceReady: secureContext && webGPU,
    browserLabel: browser.version ? `${browser.name} ${browser.version}` : browser.name,
    issues,
  };
}

function estimateVramFromGpu(adapterInfo, limits) {
  const description = [
    adapterInfo?.description,
    adapterInfo?.device,
    adapterInfo?.architecture,
    adapterInfo?.vendor,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  // Heuristic hints from adapter description only; browsers do not expose exact VRAM.
  let estimatedVramGB = null;
  if (/rtx\s*(4090|5090)/i.test(description)) estimatedVramGB = 24;
  else if (/rtx\s*(4080|3090|5080)/i.test(description)) estimatedVramGB = 16;
  else if (/rtx\s*(4070|3080|4060\s*ti)/i.test(description)) estimatedVramGB = 12;
  else if (/rtx\s*(4060|3070|3060|2070|2080)|rx\s*(6800|7700|7800|7900)/i.test(description)) estimatedVramGB = 8;
  else if (/gtx\s*16|rtx\s*(3050|2060)|mx\d+/i.test(description)) estimatedVramGB = 4;
  else if (/apple\s*m[1-4]\s*(max|ultra)/i.test(description)) estimatedVramGB = 32;
  else if (/apple\s*m[1-4]\s*pro/i.test(description)) estimatedVramGB = 16;

  return {
    estimatedVramGB,
    maxBufferSizeMB: limits?.maxBufferSize ? Math.round(limits.maxBufferSize / (1024 * 1024)) : null,
    isEstimate: true,
    isDiscreteHint: /(nvidia|rtx|gtx|radeon rx|arc\s*a\d+)/i.test(description),
  };
}

export function classifyHardware({
  platform,
  deviceMemory = null,
  webGPU = false,
  cpuConcurrency = null,
  gpuEstimate = null,
}) {
  const isMobile = platform === 'Android' || platform === 'iPhone/iPad';

  if (isMobile) {
    if (!webGPU) return 'low';
    if (deviceMemory !== null && deviceMemory <= 4) return 'low';
    if (deviceMemory !== null && deviceMemory <= 6) return 'medium';
    if (deviceMemory !== null && deviceMemory >= 8) return 'high';
    // Fallback when browser hides deviceMemory on mobile
    if (cpuConcurrency !== null && cpuConcurrency <= 4) return 'low';
    return 'medium';
  }

  // Desktop: navigator.deviceMemory is capped at 8 GB in Chromium, so 8 GB must NOT
  // force a desktop into 'low' tier by itself.
  if (gpuEstimate?.estimatedVramGB !== null && gpuEstimate?.estimatedVramGB !== undefined) {
    if (gpuEstimate.estimatedVramGB >= 12) return 'high';
    if (gpuEstimate.estimatedVramGB >= 6) return 'medium';
    return 'low';
  }

  if (deviceMemory !== null && deviceMemory <= 4) return 'low';

  if (gpuEstimate?.isDiscreteHint && webGPU) {
    return cpuConcurrency !== null && cpuConcurrency >= 12 ? 'high' : 'medium';
  }

  if (deviceMemory !== null && deviceMemory >= 8 && webGPU) {
    return cpuConcurrency !== null && cpuConcurrency >= 12 ? 'high' : 'medium';
  }

  if (webGPU && cpuConcurrency !== null && cpuConcurrency >= 8) return 'medium';
  if (!webGPU && (deviceMemory === null || deviceMemory <= 8)) return 'medium';
  return 'medium';
}

export function recommendationFor(tier, platform, webGPU) {
  const isMobile = platform === 'Android' || platform === 'iPhone/iPad';

  if (isMobile) {
    if (!webGPU) {
      return {
        engine: 'lan',
        model: null,
        modelLabel: 'No on-device model (WebGPU unavailable)',
        contextLength: 2048,
        maxOutputTokens: 512,
        features: {
          chat: false,
          embeddings: false,
          voiceStt: true,
          voiceTts: true,
          ocr: true,
          vision: false,
          imageGen: false,
          heavyRagIndexing: false,
        },
        note: 'WebGPU is unavailable in this browser. On-device WebLLM cannot run. You may explicitly opt into LAN host mode after pairing with your computer.',
      };
    }

    if (tier === 'low') {
      return {
        engine: 'webllm',
        model: VERIFIED_WEBLLM_LOW_MODEL,
        modelLabel: `${VERIFIED_WEBLLM_LOW_MODEL} (~0.94 GB VRAM est.)`,
        contextLength: 2048,
        maxOutputTokens: 512,
        features: {
          chat: true,
          embeddings: true,
          voiceStt: false,
          voiceTts: true,
          ocr: true,
          vision: false,
          imageGen: false,
          heavyRagIndexing: false,
        },
        note: 'Conservative settings for low-memory mobile devices (~4 GB). Avoid running RAG indexing or speech models concurrently with the LLM.',
      };
    }

    return {
      engine: 'webllm',
      model: VERIFIED_WEBLLM_LOW_MODEL,
      modelLabel: `${VERIFIED_WEBLLM_LOW_MODEL} (safe starter; larger models in Phase 2)`,
      contextLength: tier === 'medium' ? 4096 : 8192,
      maxOutputTokens: tier === 'medium' ? 1024 : 2048,
      features: {
        chat: true,
        embeddings: true,
        voiceStt: true,
        voiceTts: true,
        ocr: true,
        vision: false,
        imageGen: false,
        heavyRagIndexing: tier === 'high',
      },
      note: 'Browser memory is an estimate only. Start with a verified small WebLLM model; larger compatible models can be picked in Model Management.',
    };
  }

  // Desktop (Windows / macOS / Linux)
  return {
    engine: 'ollama',
    model: tier === 'low' ? LOW_TIER_OLLAMA_MODEL : DEFAULT_OLLAMA_MODEL,
    modelLabel: tier === 'low' ? `${LOW_TIER_OLLAMA_MODEL} (or smaller)` : DEFAULT_OLLAMA_MODEL,
    contextLength: tier === 'low' ? 4096 : tier === 'medium' ? 8192 : 16384,
    maxOutputTokens: tier === 'low' ? 1024 : tier === 'medium' ? 2048 : 4096,
    features: {
      chat: true,
      embeddings: true,
      voiceStt: true,
      voiceTts: true,
      ocr: true,
      vision: true,
      imageGen: tier !== 'low',
      heavyRagIndexing: true,
    },
    note: 'Ollama runs locally on this computer. Desktop browser memory is capped at 8 GB by privacy rules, so GPU and actual installed RAM should guide larger models.',
  };
}

async function probeMediaDevices() {
  const hasApi = 'mediaDevices' in navigator && Boolean(navigator.mediaDevices?.getUserMedia);
  let audioInputCount = null;
  let videoInputCount = null;

  if (navigator.mediaDevices?.enumerateDevices) {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      audioInputCount = devices.filter((d) => d.kind === 'audioinput').length;
      videoInputCount = devices.filter((d) => d.kind === 'videoinput').length;
    } catch {
      audioInputCount = null;
      videoInputCount = null;
    }
  }

  return {
    microphoneAvailable: hasApi && (audioInputCount === null || audioInputCount > 0),
    cameraAvailable: hasApi && (videoInputCount === null || videoInputCount > 0),
    audioInputCount,
    videoInputCount,
    mediaApiSupported: hasApi,
  };
}

async function probeGpu() {
  const webGPU = Boolean(navigator.gpu);
  if (!webGPU) {
    return { webGPU: false, adapterInfo: null, gpuEstimate: null };
  }

  try {
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) {
      return { webGPU: false, adapterInfo: null, gpuEstimate: null };
    }

    // Modern Chromium exposes adapter.info synchronously; older builds use requestAdapterInfo().
    let rawInfo = adapter.info || null;
    if (!rawInfo && typeof adapter.requestAdapterInfo === 'function') {
      rawInfo = await adapter.requestAdapterInfo();
    }

    const adapterInfo = rawInfo
      ? {
          vendor: rawInfo.vendor || null,
          architecture: rawInfo.architecture || null,
          device: rawInfo.device || null,
          description: rawInfo.description || null,
        }
      : null;

    const limits = adapter.limits
      ? {
          maxBufferSize: adapter.limits.maxBufferSize || null,
          maxStorageBufferBindingSize: adapter.limits.maxStorageBufferBindingSize || null,
        }
      : null;

    const gpuEstimate = estimateVramFromGpu(adapterInfo, limits);
    return { webGPU: true, adapterInfo, gpuEstimate };
  } catch {
    return { webGPU: true, adapterInfo: null, gpuEstimate: null };
  }
}

async function probeStorage() {
  if (!navigator.storage?.estimate) {
    return null;
  }

  try {
    const estimate = await navigator.storage.estimate();
    let persisted = null;
    if (typeof navigator.storage.persisted === 'function') {
      persisted = await navigator.storage.persisted().catch(() => null);
    }
    return {
      quotaBytes: estimate.quota || 0,
      usageBytes: estimate.usage || 0,
      persisted,
    };
  } catch {
    return null;
  }
}

export async function detectDevice() {
  const userAgent = navigator.userAgent || '';
  const platform = detectPlatform(userAgent);
  const browser = detectBrowser(userAgent);
  const secureContext = Boolean(window.isSecureContext);
  const deviceMemoryEstimate = typeof navigator.deviceMemory === 'number' ? navigator.deviceMemory : null;
  const cpuConcurrency = typeof navigator.hardwareConcurrency === 'number' ? navigator.hardwareConcurrency : null;

  const [gpu, storage, media] = await Promise.all([
    probeGpu(),
    probeStorage(),
    probeMediaDevices(),
  ]);

  const compatibility = assessBrowserCompatibility({
    platform,
    browser,
    webGPU: gpu.webGPU,
    secureContext,
  });

  const tier = classifyHardware({
    platform,
    deviceMemory: deviceMemoryEstimate,
    webGPU: gpu.webGPU,
    cpuConcurrency,
    gpuEstimate: gpu.gpuEstimate,
  });

  return {
    platform,
    browser,
    compatibility,
    isAndroid: platform === 'Android',
    isIOS: platform === 'iPhone/iPad',
    isMobile: platform === 'Android' || platform === 'iPhone/iPad',
    secureContext,
    webGPU: gpu.webGPU,
    adapterInfo: gpu.adapterInfo,
    gpuEstimate: gpu.gpuEstimate,
    storage,
    deviceMemoryEstimate,
    deviceMemoryCappedHint: !(platform === 'Android' || platform === 'iPhone/iPad') && deviceMemoryEstimate === 8,
    cpuConcurrency,
    microphoneAvailable: media.microphoneAvailable,
    cameraAvailable: media.cameraAvailable,
    media,
    webCrypto: Boolean(window.crypto?.subtle),
    webAuthn: Boolean(window.PublicKeyCredential),
    tier,
    recommendation: recommendationFor(tier, platform, gpu.webGPU),
  };
}
