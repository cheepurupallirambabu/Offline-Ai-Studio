import { describe, expect, it } from 'vitest';
import { AIEngine } from './aiEngine.js';
import { createEngine } from './engineFactory.js';
import { LANEngine } from './lanEngine.js';

describe('LANEngine', () => {
  it('implements AIEngine and marks execution location as remote lan-host', () => {
    const engine = createEngine('lan', { hostUrl: 'http://192.168.1.5:3001', token: 'tok' });
    expect(engine).toBeInstanceOf(LANEngine);
    expect(engine).toBeInstanceOf(AIEngine);
    const caps = engine.capabilities();
    expect(caps.id).toBe('lan');
    expect(caps.onDevice).toBe(false);
    expect(caps.executionLocation).toBe('lan-host');
  });

  it('reports an honest error when no paired PC host is configured', async () => {
    const engine = new LANEngine(null);
    const st = await engine.status();
    expect(st.running).toBe(false);
    expect(st.error).toMatch(/No paired PC host/i);
    await expect(engine.load('qwen3:8b')).rejects.toThrow(/No paired PC host/i);
  });
});
