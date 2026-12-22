import { describe, expect, it } from 'vitest';
import {
  assessBrowserCompatibility,
  classifyHardware,
  detectBrowser,
  detectPlatform,
  recommendationFor,
  VERIFIED_WEBLLM_LOW_MODEL,
} from './deviceDetection.js';

describe('device detection', () => {
  it('detects Android, iOS, Windows, macOS, and Linux platforms', () => {
    expect(detectPlatform('Mozilla/5.0 (Linux; Android 14)')).toBe('Android');
    expect(detectPlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)')).toBe('iPhone/iPad');
    expect(detectPlatform('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe('Windows');
    expect(detectPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)')).toBe('macOS');
    expect(detectPlatform('Mozilla/5.0 (X11; Linux x86_64)')).toBe('Linux');
  });

  it('detects common browsers', () => {
    expect(detectBrowser('Chrome/131.0.0.0 Safari/537.36').name).toBe('Chrome');
    expect(detectBrowser('EdgA/130.0.0.0 Chrome/130.0.0.0').name).toBe('Edge');
    expect(detectBrowser('Firefox/132.0').name).toBe('Firefox');
    expect(detectBrowser('SamsungBrowser/27.0 Chrome/125.0').name).toBe('Samsung Internet');
  });

  it('flags missing WebGPU on Android as a compatibility issue', () => {
    const compat = assessBrowserCompatibility({
      platform: 'Android',
      browser: { name: 'Chrome', version: '131.0' },
      webGPU: false,
      secureContext: true,
    });
    expect(compat.compatible).toBe(false);
    expect(compat.onDeviceReady).toBe(false);
    expect(compat.issues.length).toBeGreaterThan(0);
  });

  it('classifies Android with 4 GB as low tier', () => {
    expect(classifyHardware({ platform: 'Android', deviceMemory: 4, webGPU: true })).toBe('low');
  });

  it('classifies Android without WebGPU as low tier', () => {
    expect(classifyHardware({ platform: 'Android', deviceMemory: 8, webGPU: false })).toBe('low');
  });

  it('does not misclassify a desktop reporting browser-capped 8 GB RAM as low tier', () => {
    expect(
      classifyHardware({
        platform: 'Windows',
        deviceMemory: 8,
        webGPU: true,
        cpuConcurrency: 12,
      }),
    ).toBe('high');
    expect(
      classifyHardware({
        platform: 'Windows',
        deviceMemory: 8,
        webGPU: true,
        cpuConcurrency: 8,
      }),
    ).toBe('medium');
  });

  it('uses GPU VRAM estimate when available on desktop', () => {
    expect(
      classifyHardware({
        platform: 'Windows',
        deviceMemory: 8,
        webGPU: true,
        gpuEstimate: { estimatedVramGB: 16 },
      }),
    ).toBe('high');
    expect(
      classifyHardware({
        platform: 'Windows',
        deviceMemory: 8,
        webGPU: true,
        gpuEstimate: { estimatedVramGB: 4 },
      }),
    ).toBe('low');
  });

  it('recommends verified WebLLM starter model on low-tier Android with conservative limits', () => {
    const rec = recommendationFor('low', 'Android', true);
    expect(rec.engine).toBe('webllm');
    expect(rec.model).toBe(VERIFIED_WEBLLM_LOW_MODEL);
    expect(rec.contextLength).toBe(2048);
    expect(rec.maxOutputTokens).toBe(512);
    expect(rec.features.imageGen).toBe(false);
    expect(rec.features.heavyRagIndexing).toBe(false);
  });

  it('recommends Ollama for Windows', () => {
    const rec = recommendationFor('medium', 'Windows', true);
    expect(rec.engine).toBe('ollama');
    expect(rec.model).toBe('qwen3:8b');
    expect(rec.features.vision).toBe(true);
  });

  it('requires explicit LAN approval on Android without WebGPU', () => {
    const rec = recommendationFor('low', 'Android', false);
    expect(rec.engine).toBe('lan');
    expect(rec.model).toBeNull();
    expect(rec.features.chat).toBe(false);
  });
});
