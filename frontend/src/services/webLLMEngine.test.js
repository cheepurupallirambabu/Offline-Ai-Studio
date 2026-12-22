import { describe, expect, it } from 'vitest';
import {
  probeWebGPUAvailability,
  trimMessagesForContext,
  WebLLMEngine,
} from './webLLMEngine.js';

describe('WebLLMEngine mobile helpers', () => {
  it('trims older messages while preserving system prompt and latest turn', () => {
    const msgs = [
      { role: 'system', content: 'System instruction.' },
      { role: 'user', content: 'old-1 '.repeat(300) },
      { role: 'assistant', content: 'old-2 '.repeat(300) },
      { role: 'user', content: 'latest question' },
    ];
    const trimmed = trimMessagesForContext(msgs, 512);
    expect(trimmed[0].role).toBe('system');
    expect(trimmed[trimmed.length - 1].content).toBe('latest question');
    expect(trimmed.length).toBeLessThan(msgs.length);
  });

  it('reports unavailable WebGPU cleanly in non-WebGPU environments', async () => {
    const result = await probeWebGPUAvailability();
    expect(result.available).toBe(false);
    expect(result.reason).toBeTruthy();

    const engine = new WebLLMEngine();
    await expect(engine.load('Qwen2.5-0.5B-Instruct-q4f16_1-MLC')).rejects.toThrow(/WebGPU/);
    expect(engine.state).toBe('error');
  });
});
