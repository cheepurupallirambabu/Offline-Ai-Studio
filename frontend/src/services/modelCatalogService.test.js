import { describe, expect, it } from 'vitest';
import {
  getCatalogForEngine,
  getCompatibilityBadge,
  mergeInstalledModels,
  OLLAMA_CATALOG,
  suggestSmallerModel,
  WEBLLM_CATALOG,
} from './modelCatalogService.js';
import { formatBytes, isCudaCrashError, isOutOfMemoryError } from './modelManagerService.js';

describe('modelCatalogService', () => {
  it('includes all 5 model categories in catalog', () => {
    const categories = new Set(getCatalogForEngine('ollama').map((m) => m.category));
    expect(categories.has('chat')).toBe(true);
    expect(categories.has('embedding')).toBe(true);
    expect(categories.has('vision')).toBe(true);
    expect(categories.has('speech')).toBe(true);
    expect(categories.has('image')).toBe(true);
  });

  it('assigns recommended / may be slow / not recommended badges on low-tier Android', () => {
    const lowAndroid = { platform: 'Android', isMobile: true, tier: 'low', webGPU: true };
    const tiny = WEBLLM_CATALOG.find((m) => m.id === 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC');
    const mid = WEBLLM_CATALOG.find((m) => m.id === 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC');
    const large = WEBLLM_CATALOG.find((m) => m.id === 'Qwen2.5-3B-Instruct-q4f16_1-MLC');

    expect(getCompatibilityBadge(tiny, lowAndroid).badge).toBe('recommended');
    expect(getCompatibilityBadge(mid, lowAndroid).badge).toBe('may be slow');
    expect(getCompatibilityBadge(large, lowAndroid).badge).toBe('not recommended');
  });

  it('marks WebLLM models not recommended when WebGPU is unavailable', () => {
    const noGpu = { platform: 'Android', isMobile: true, tier: 'low', webGPU: false };
    const tiny = WEBLLM_CATALOG.find((m) => m.id === 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC');
    expect(getCompatibilityBadge(tiny, noGpu).badge).toBe('not recommended');
  });

  it('merges live installed Ollama models and surfaces custom models', () => {
    const merged = mergeInstalledModels(
      OLLAMA_CATALOG,
      [
        { name: 'qwen3:8b', size: 5225388164 },
        { name: 'custom-local:latest', size: 1200000000, details: { quantization_level: 'Q4_K_M' } },
      ],
      'ollama',
    );
    const qwen = merged.find((m) => m.id === 'qwen3:8b');
    const custom = merged.find((m) => m.id === 'custom-local:latest');
    expect(qwen.installed).toBe(true);
    expect(qwen.actualSizeBytes).toBe(5225388164);
    expect(custom).toBeDefined();
    expect(custom.custom).toBe(true);
  });

  it('suggests a smaller fallback model without choosing the failed model', () => {
    const merged = mergeInstalledModels(
      OLLAMA_CATALOG,
      [{ name: 'qwen3:4b', size: 2600000000 }],
      'ollama',
    );
    const fallback = suggestSmallerModel('qwen3:8b', merged, 'chat');
    expect(fallback).toBeTruthy();
    expect(fallback.id).toBe('qwen3:4b');
  });
});

describe('modelManagerService helpers', () => {
  it('detects out-of-memory and Windows CUDA crash errors accurately', () => {
    expect(isOutOfMemoryError(new Error('CUDA error: out of memory'))).toBe(true);
    expect(
      isOutOfMemoryError(
        new Error('llama-server process has terminated: exit status 0xc0000409: CUDA error: shared object initialization failed'),
      ),
    ).toBe(true);
    expect(isCudaCrashError(new Error('CUDA error: shared object initialization failed'))).toBe(true);
    expect(isCudaCrashError(new Error('Model not found'))).toBe(false);
    expect(isOutOfMemoryError(new Error('WebGPU device lost during buffer allocation'))).toBe(true);
    expect(isOutOfMemoryError(new Error('Model not found'))).toBe(false);
  });

  it('formats byte sizes cleanly', () => {
    expect(formatBytes(5225388164)).toBe('5.23 GB');
    expect(formatBytes(274000000)).toBe('274.0 MB');
    expect(formatBytes(0)).toBe('Unknown');
  });
});
