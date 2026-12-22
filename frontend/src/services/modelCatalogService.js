/**
 * Curated model catalog across chat, embedding, vision, speech, and image categories.
 *
 * All WebLLM model IDs below were verified against @mlc-ai/web-llm@0.2.89 prebuiltAppConfig.model_list.
 * Ollama model sizes are approximate download sizes (actual sizes vary slightly by tag/update).
 */

export const MODEL_CATEGORIES = [
  { id: 'chat', label: 'Chat LLMs' },
  { id: 'embedding', label: 'Embeddings' },
  { id: 'vision', label: 'Vision' },
  { id: 'speech', label: 'Speech' },
  { id: 'image', label: 'Image Generation' },
];

export const OLLAMA_CATALOG = [
  // Chat
  {
    id: 'qwen3:1.7b',
    engine: 'ollama',
    category: 'chat',
    name: 'Qwen 3 1.7B',
    description: 'Ultra-fast compact assistant ideal for low-memory PCs and quick drafts.',
    sizeBytes: 1.4e9,
    sizeLabel: '~1.4 GB',
    ramRequiredGB: 3,
    quantization: 'Q4_K_M',
    contextLength: 32768,
    supportsTools: true,
    supportsVision: false,
  },
  {
    id: 'qwen3:4b',
    engine: 'ollama',
    category: 'chat',
    name: 'Qwen 3 4B',
    description: 'Balanced speed and reasoning for laptops and 8 GB RAM desktops.',
    sizeBytes: 2.6e9,
    sizeLabel: '~2.6 GB',
    ramRequiredGB: 6,
    quantization: 'Q4_K_M',
    contextLength: 32768,
    supportsTools: true,
    supportsVision: false,
  },
  {
    id: 'qwen3:8b',
    engine: 'ollama',
    category: 'chat',
    name: 'Qwen 3 8B',
    description: 'Default desktop model with strong reasoning, coding, and tool calling.',
    sizeBytes: 5.23e9,
    sizeLabel: '~5.2 GB',
    ramRequiredGB: 10,
    quantization: 'Q4_K_M',
    contextLength: 32768,
    supportsTools: true,
    supportsVision: false,
    isDefault: true,
  },
  {
    id: 'llama3.2:3b',
    engine: 'ollama',
    category: 'chat',
    name: 'Llama 3.2 3B',
    description: 'Fast general-purpose chat model for summaries, rewriting, and Q&A.',
    sizeBytes: 2.0e9,
    sizeLabel: '~2.0 GB',
    ramRequiredGB: 5,
    quantization: 'Q4_K_M',
    contextLength: 131072,
    supportsTools: true,
    supportsVision: false,
  },
  {
    id: 'qwen2.5-coder:7b',
    engine: 'ollama',
    category: 'chat',
    name: 'Qwen 2.5 Coder 7B',
    description: 'Specialized coding assistant for debugging, refactoring, and explanations.',
    sizeBytes: 4.7e9,
    sizeLabel: '~4.7 GB',
    ramRequiredGB: 9,
    quantization: 'Q4_K_M',
    contextLength: 32768,
    supportsTools: true,
    supportsVision: false,
  },
  {
    id: 'qwen3:14b',
    engine: 'ollama',
    category: 'chat',
    name: 'Qwen 3 14B',
    description: 'Higher-capacity reasoning model for high-tier desktops with 16+ GB VRAM/RAM.',
    sizeBytes: 9.3e9,
    sizeLabel: '~9.3 GB',
    ramRequiredGB: 16,
    quantization: 'Q4_K_M',
    contextLength: 32768,
    supportsTools: true,
    supportsVision: false,
  },
  // Embeddings
  {
    id: 'nomic-embed-text',
    engine: 'ollama',
    category: 'embedding',
    name: 'Nomic Embed Text',
    description: 'Compact high-quality embedding model for local RAG and semantic search.',
    sizeBytes: 274e6,
    sizeLabel: '~274 MB',
    ramRequiredGB: 1,
    quantization: 'F16',
    contextLength: 8192,
    isDefault: true,
  },
  {
    id: 'mxbai-embed-large',
    engine: 'ollama',
    category: 'embedding',
    name: 'MxBai Embed Large',
    description: 'Higher-accuracy dense embeddings for larger knowledge bases.',
    sizeBytes: 670e6,
    sizeLabel: '~670 MB',
    ramRequiredGB: 2,
    quantization: 'F16',
    contextLength: 512,
  },
  // Vision
  {
    id: 'llava:7b',
    engine: 'ollama',
    category: 'vision',
    name: 'LLaVA 7B',
    description: 'Multimodal vision-language model for describing and querying images.',
    sizeBytes: 4.7e9,
    sizeLabel: '~4.7 GB',
    ramRequiredGB: 9,
    quantization: 'Q4_0',
    contextLength: 4096,
    supportsVision: true,
  },
  {
    id: 'llama3.2-vision:11b',
    engine: 'ollama',
    category: 'vision',
    name: 'Llama 3.2 Vision 11B',
    description: 'Strong visual reasoning and document image QA for high-memory PCs.',
    sizeBytes: 7.9e9,
    sizeLabel: '~7.9 GB',
    ramRequiredGB: 14,
    quantization: 'Q4_K_M',
    contextLength: 131072,
    supportsVision: true,
  },
];

export const WEBLLM_CATALOG = [
  // Chat (IDs verified against @mlc-ai/web-llm@0.2.89)
  {
    id: 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC',
    engine: 'webllm',
    category: 'chat',
    name: 'Qwen 2.5 0.5B Instruct',
    description: 'Smallest verified starter model for Android WebGPU and 4 GB devices.',
    sizeBytes: 945 * 1024 * 1024,
    sizeLabel: '~945 MB VRAM est.',
    ramRequiredGB: 3,
    vramRequiredMB: 945,
    lowResource: true,
    quantization: 'q4f16_1',
    contextLength: 4096,
    supportsTools: true,
    supportsVision: false,
    isDefault: true,
  },
  {
    id: 'Llama-3.2-1B-Instruct-q4f16_1-MLC',
    engine: 'webllm',
    category: 'chat',
    name: 'Llama 3.2 1B Instruct',
    description: 'Compact Llama model tuned for fast on-device mobile chat.',
    sizeBytes: 879 * 1024 * 1024,
    sizeLabel: '~879 MB VRAM est.',
    ramRequiredGB: 3,
    vramRequiredMB: 879,
    lowResource: true,
    quantization: 'q4f16_1',
    contextLength: 4096,
    supportsTools: true,
    supportsVision: false,
  },
  {
    id: 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC',
    engine: 'webllm',
    category: 'chat',
    name: 'Qwen 2.5 1.5B Instruct',
    description: 'Noticeably stronger reasoning than 0.5B for mid-tier Android phones.',
    sizeBytes: 1630 * 1024 * 1024,
    sizeLabel: '~1.6 GB VRAM est.',
    ramRequiredGB: 5,
    vramRequiredMB: 1630,
    lowResource: true,
    quantization: 'q4f16_1',
    contextLength: 4096,
    supportsTools: true,
    supportsVision: false,
  },
  {
    id: 'gemma-2-2b-it-q4f16_1-MLC-1k',
    engine: 'webllm',
    category: 'chat',
    name: 'Gemma 2 2B Instruct (1k)',
    description: 'Compact-context Gemma 2 model for phones with limited GPU memory.',
    sizeBytes: 1583 * 1024 * 1024,
    sizeLabel: '~1.6 GB VRAM est.',
    ramRequiredGB: 5,
    vramRequiredMB: 1583,
    lowResource: true,
    quantization: 'q4f16_1',
    contextLength: 1024,
    supportsTools: false,
    supportsVision: false,
  },
  {
    id: 'Llama-3.2-3B-Instruct-q4f16_1-MLC',
    engine: 'webllm',
    category: 'chat',
    name: 'Llama 3.2 3B Instruct',
    description: 'Capable 3B on-device model suited for high-RAM phones or desktop WebGPU.',
    sizeBytes: 2264 * 1024 * 1024,
    sizeLabel: '~2.3 GB VRAM est.',
    ramRequiredGB: 7,
    vramRequiredMB: 2264,
    lowResource: true,
    quantization: 'q4f16_1',
    contextLength: 4096,
    supportsTools: true,
    supportsVision: false,
  },
  {
    id: 'Qwen2.5-3B-Instruct-q4f16_1-MLC',
    engine: 'webllm',
    category: 'chat',
    name: 'Qwen 2.5 3B Instruct',
    description: 'Strong multilingual & coding model for high-tier WebGPU devices.',
    sizeBytes: 2505 * 1024 * 1024,
    sizeLabel: '~2.5 GB VRAM est.',
    ramRequiredGB: 8,
    vramRequiredMB: 2505,
    lowResource: true,
    quantization: 'q4f16_1',
    contextLength: 4096,
    supportsTools: true,
    supportsVision: false,
  },
  {
    id: 'Phi-3.5-mini-instruct-q4f16_1-MLC-1k',
    engine: 'webllm',
    category: 'chat',
    name: 'Phi 3.5 Mini Instruct (1k)',
    description: 'Compact-context Phi 3.5 reasoning model for capable WebGPU hardware.',
    sizeBytes: 2520 * 1024 * 1024,
    sizeLabel: '~2.5 GB VRAM est.',
    ramRequiredGB: 8,
    vramRequiredMB: 2520,
    lowResource: true,
    quantization: 'q4f16_1',
    contextLength: 1024,
    supportsTools: false,
    supportsVision: false,
  },
  // Embeddings (verified in @mlc-ai/web-llm@0.2.89)
  {
    id: 'snowflake-arctic-embed-s-q0f32-MLC-b4',
    engine: 'webllm',
    category: 'embedding',
    name: 'Snowflake Arctic Embed S',
    description: 'Lightweight WebGPU embedding model for mobile RAG indexing.',
    sizeBytes: 239 * 1024 * 1024,
    sizeLabel: '~239 MB VRAM est.',
    ramRequiredGB: 2,
    vramRequiredMB: 239,
    lowResource: true,
    quantization: 'q0f32',
    contextLength: 512,
    isDefault: true,
  },
  {
    id: 'snowflake-arctic-embed-m-q0f32-MLC-b4',
    engine: 'webllm',
    category: 'embedding',
    name: 'Snowflake Arctic Embed M',
    description: 'Medium WebGPU embedding model with better retrieval accuracy.',
    sizeBytes: 539 * 1024 * 1024,
    sizeLabel: '~539 MB VRAM est.',
    ramRequiredGB: 3,
    vramRequiredMB: 539,
    lowResource: true,
    quantization: 'q0f32',
    contextLength: 512,
  },
  // Vision (verified in @mlc-ai/web-llm@0.2.89)
  {
    id: 'Phi-3.5-vision-instruct-q4f16_1-MLC',
    engine: 'webllm',
    category: 'vision',
    name: 'Phi 3.5 Vision Instruct',
    description: 'On-device multimodal model. Requires substantial GPU memory; not suited for 4 GB phones.',
    sizeBytes: 4522 * 1024 * 1024,
    sizeLabel: '~4.5 GB VRAM est.',
    ramRequiredGB: 10,
    vramRequiredMB: 4522,
    lowResource: false,
    quantization: 'q4f16_1',
    contextLength: 4096,
    supportsVision: true,
  },
];

// External / runtime-managed entries shown in Speech & Image sections so every section
// gives clear, honest status until Phases 10–11 wire them up.
export const EXTERNAL_MODELS_CATALOG = [
  {
    id: 'whisper-small',
    engine: 'external',
    category: 'speech',
    name: 'Whisper Small (STT)',
    description: 'Offline speech-to-text via whisper.cpp (desktop) or Transformers.js Web Worker (mobile). Configured in Phase 10.',
    sizeBytes: 466e6,
    sizeLabel: '~466 MB',
    ramRequiredGB: 2,
    quantization: 'INT8 / FP16',
    contextLength: null,
    externalStatus: 'phase-10',
  },
  {
    id: 'whisper-tiny',
    engine: 'external',
    category: 'speech',
    name: 'Whisper Tiny (STT)',
    description: 'Fastest speech recognition model for low-memory Android devices. Configured in Phase 10.',
    sizeBytes: 75e6,
    sizeLabel: '~75 MB',
    ramRequiredGB: 1,
    quantization: 'INT8',
    contextLength: null,
    externalStatus: 'phase-10',
  },
  {
    id: 'piper-tts',
    engine: 'external',
    category: 'speech',
    name: 'Piper Offline TTS',
    description: 'Optional local neural text-to-speech engine on Windows (SpeechSynthesis fallback always available). Configured in Phase 10.',
    sizeBytes: 63e6,
    sizeLabel: '~63 MB',
    ramRequiredGB: 1,
    quantization: 'ONNX',
    contextLength: null,
    externalStatus: 'phase-10',
  },
  {
    id: 'comfyui-sdxl',
    engine: 'external',
    category: 'image',
    name: 'ComfyUI + Stable Diffusion',
    description: 'Desktop local image generation via ComfyUI. Use the installer panel above to download ComfyUI & Stable Diffusion checkpoints. Disabled alongside LLMs on low-memory devices.',
    sizeBytes: 4.2e9,
    sizeLabel: '2.0–6.9 GB (checkpoint)',
    ramRequiredGB: 12,
    quantization: 'FP16 / GGUF',
    contextLength: null,
    externalStatus: 'phase-11',
  },
];

export function getCatalogForEngine(engineType) {
  const base = engineType === 'webllm' ? WEBLLM_CATALOG : OLLAMA_CATALOG;
  return [...base, ...EXTERNAL_MODELS_CATALOG];
}

/**
 * Evaluate hardware compatibility for a model on the detected device.
 * Returns { badge: 'recommended' | 'may be slow' | 'not recommended', reason: string }.
 */
export function getCompatibilityBadge(model, device) {
  if (!device) {
    return { badge: 'may be slow', reason: 'Device detection pending.' };
  }

  if (model.engine === 'external') {
    if (model.category === 'image' && device.isMobile) {
      return {
        badge: 'not recommended',
        reason: 'On-device image generation is not supported on mobile browsers.',
      };
    }
    if (model.category === 'image' && device.tier === 'low') {
      return {
        badge: 'not recommended',
        reason: 'Low-memory systems should avoid local diffusion alongside LLMs.',
      };
    }
    return {
      badge: model.ramRequiredGB <= 2 ? 'recommended' : 'may be slow',
      reason: 'Scheduled for integration in a later phase.',
    };
  }

  if (model.engine === 'webllm' && !device.webGPU) {
    return {
      badge: 'not recommended',
      reason: 'WebGPU is unavailable in this browser.',
    };
  }

  const tier = device.tier || 'low';
  const vramGB = device.gpuEstimate?.estimatedVramGB || null;
  const mem = device.deviceMemoryEstimate || null;

  if (model.category === 'embedding') {
    if (model.sizeBytes < 600e6) {
      return { badge: 'recommended', reason: 'Lightweight embedding model fits comfortably.' };
    }
    return tier === 'low'
      ? { badge: 'may be slow', reason: 'Larger embedding model on a low-tier device.' }
      : { badge: 'recommended', reason: 'Fits well in memory.' };
  }

  if (model.engine === 'webllm') {
    const vramMB = model.vramRequiredMB || 0;
    if (tier === 'low') {
      if (vramMB <= 1050) {
        return { badge: 'recommended', reason: 'Compact model sized for low-memory WebGPU devices.' };
      }
      if (vramMB <= 1700) {
        return { badge: 'may be slow', reason: 'May run slowly or trigger memory limits on 4 GB devices.' };
      }
      return { badge: 'not recommended', reason: 'Too large for typical low-memory mobile GPUs.' };
    }
    if (tier === 'medium') {
      if (vramMB <= 1700) return { badge: 'recommended', reason: 'Good fit for mid-tier WebGPU devices.' };
      if (vramMB <= 2600) return { badge: 'may be slow', reason: 'Close to mid-tier mobile memory limits.' };
      return { badge: 'not recommended', reason: 'Exceeds typical mid-tier GPU memory.' };
    }
    return vramMB <= 2600
      ? { badge: 'recommended', reason: 'Well within high-tier WebGPU capacity.' }
      : { badge: 'may be slow', reason: 'Large WebGPU model; verify available GPU memory.' };
  }

  // Ollama (desktop)
  if (vramGB !== null) {
    const req = model.ramRequiredGB || 4;
    if (req <= vramGB + 2) {
      return { badge: 'recommended', reason: `Good match for ~${vramGB} GB VRAM estimate.` };
    }
    if (req <= vramGB + 6) {
      return { badge: 'may be slow', reason: 'Partial CPU offload likely; generation may be slower.' };
    }
    return { badge: 'not recommended', reason: `Requires ~${req} GB memory; exceeds estimated VRAM.` };
  }

  if (tier === 'low') {
    if (model.ramRequiredGB <= 3) return { badge: 'recommended', reason: 'Small footprint for low-tier PCs.' };
    if (model.ramRequiredGB <= 6) return { badge: 'may be slow', reason: 'May run slowly on low-memory systems.' };
    return { badge: 'not recommended', reason: 'Too heavy for low-tier hardware.' };
  }

  if (tier === 'medium') {
    if (model.ramRequiredGB <= 6) return { badge: 'recommended', reason: 'Runs smoothly on mid-tier hardware.' };
    if (model.ramRequiredGB <= 10) return { badge: 'may be slow', reason: 'Usable, though memory-intensive alongside other apps.' };
    return { badge: 'not recommended', reason: 'Recommended for high-tier systems (16+ GB VRAM/RAM).' };
  }

  if (mem !== null && mem <= 4 && model.ramRequiredGB > 4) {
    return { badge: 'not recommended', reason: 'Reported memory is too low for this model.' };
  }

  return { badge: 'recommended', reason: 'Good fit for high-tier desktop hardware.' };
}

/**
 * Merge curated catalog entries with live installed models returned by Ollama or WebLLM cache.
 */
export function mergeInstalledModels(catalog, installedList = [], engineType) {
  const installedMap = new Map();
  for (const item of installedList) {
    const key = typeof item === 'string' ? item : item.name || item.id || item.model_id;
    if (key) installedMap.set(key, item);
  }

  const merged = catalog.map((model) => {
    const live = installedMap.get(model.id);
    if (live) {
      installedMap.delete(model.id);
      return {
        ...model,
        installed: true,
        actualSizeBytes: typeof live === 'object' && live.size ? live.size : model.sizeBytes,
        modifiedAt: typeof live === 'object' ? live.modified_at || null : null,
        digest: typeof live === 'object' ? live.digest || null : null,
        details: typeof live === 'object' ? live.details || null : null,
      };
    }
    return { ...model, installed: false };
  });

  // Include any user-installed models not present in the curated catalog.
  if (engineType === 'ollama') {
    for (const [name, live] of installedMap.entries()) {
      const lower = name.toLowerCase();
      const category = /embed|bge|minilm|arctic-embed/.test(lower)
        ? 'embedding'
        : /llava|vision|vl\b|moondream/.test(lower)
          ? 'vision'
          : 'chat';
      merged.push({
        id: name,
        engine: 'ollama',
        category,
        name,
        description: 'Locally installed Ollama model.',
        sizeBytes: live.size || 0,
        actualSizeBytes: live.size || 0,
        sizeLabel: live.size ? `${(live.size / 1e9).toFixed(1)} GB` : 'Unknown size',
        ramRequiredGB: live.size ? Math.max(2, Math.ceil((live.size / 1e9) * 1.4)) : 6,
        quantization: live.details?.quantization_level || 'Unknown',
        contextLength: null,
        modifiedAt: live.modified_at || null,
        digest: live.digest || null,
        details: live.details || null,
        installed: true,
        custom: true,
      });
    }
  }

  return merged;
}

/**
 * Find a smaller compatible fallback model when loading or generation fails due to low memory.
 * Never auto-switches — caller must present this option to the user for explicit approval.
 */
export function suggestSmallerModel(failedModelId, models = [], category = 'chat') {
  const candidates = models.filter(
    (m) => m.engine !== 'external' && m.category === category && m.id !== failedModelId,
  );
  if (!candidates.length) return null;

  const current = models.find((m) => m.id === failedModelId);
  const currentSize = current?.actualSizeBytes || current?.sizeBytes || Infinity;

  const smaller = candidates
    .filter((m) => (m.actualSizeBytes || m.sizeBytes || Infinity) < currentSize)
    .sort((a, b) => (a.actualSizeBytes || a.sizeBytes || 0) - (b.actualSizeBytes || b.sizeBytes || 0));

  if (!smaller.length) return null;

  // Prefer an already-installed smaller model first, otherwise the smallest catalog entry.
  return smaller.find((m) => m.installed) || smaller[0];
}
