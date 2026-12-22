import { describe, expect, it } from 'vitest';
import { checkStorageHealth, getMemoryPolicy } from './memoryPolicy.js';

describe('memoryPolicy', () => {
  it('enforces conservative guardrails on 4 GB Android', () => {
    const policy = getMemoryPolicy({
      platform: 'Android',
      isMobile: true,
      tier: 'low',
      deviceMemoryEstimate: 4,
    });
    expect(policy.lowMemoryMode).toBe(true);
    expect(policy.allowImageGenAlongsideLLM).toBe(false);
    expect(policy.allowConcurrentRagIndexing).toBe(false);
    expect(policy.maxContextLength).toBe(2048);
    expect(policy.maxOutputTokens).toBe(512);
    expect(policy.ragBatchSize).toBe(2);
    expect(policy.warnings.length).toBeGreaterThan(0);
  });

  it('allows manual low-memory mode toggle on desktop', () => {
    const desktop = { platform: 'Windows', isMobile: false, tier: 'high' };
    expect(getMemoryPolicy(desktop, false).allowImageGenAlongsideLLM).toBe(true);
    expect(getMemoryPolicy(desktop, true).allowImageGenAlongsideLLM).toBe(false);
    expect(getMemoryPolicy(desktop, true).maxContextLength).toBe(2048);
  });

  it('flags best-effort storage and insufficient quota warnings', () => {
    const health = checkStorageHealth(
      { usageBytes: 900 * 1024 * 1024, quotaBytes: 1000 * 1024 * 1024, persisted: false },
      200 * 1024 * 1024,
    );
    expect(health.status).toBe('warning');
    expect(health.warnings.some((w) => /evicted/i.test(w))).toBe(true);
    expect(health.warnings.some((w) => /below the required/i.test(w))).toBe(true);

    const ollamaHealth = checkStorageHealth(
      { usageBytes: 100 * 1024 * 1024, quotaBytes: 1000 * 1024 * 1024, persisted: false },
      0,
      { engineType: 'ollama' },
    );
    expect(ollamaHealth.status).toBe('healthy');
    expect(ollamaHealth.warnings).toHaveLength(0);
    expect(ollamaHealth.note).toMatch(/disk/i);
  });
});
