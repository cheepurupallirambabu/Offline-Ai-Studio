import { describe, expect, it } from 'vitest';
import { AIEngine, normalizeMessages } from './aiEngine.js';
import { createEngine } from './engineFactory.js';
import { isValidOllamaModelName, OllamaEngine } from './ollamaEngine.js';
import { WebLLMEngine } from './webLLMEngine.js';

describe('AIEngine abstraction', () => {
  it('prevents direct instantiation of AIEngine', () => {
    expect(() => new AIEngine()).toThrow(TypeError);
  });

  it('normalizes string prompts and message arrays', () => {
    expect(normalizeMessages('Hello', { systemPrompt: 'Be brief.' })).toEqual([
      { role: 'system', content: 'Be brief.' },
      { role: 'user', content: 'Hello' },
    ]);
    expect(
      normalizeMessages([{ role: 'user', content: 'Hi' }, { role: 'assistant', content: 'Hello!' }]),
    ).toEqual([
      { role: 'user', content: 'Hi' },
      { role: 'assistant', content: 'Hello!' },
    ]);
  });

  it('creates Ollama and WebLLM instances through the factory', () => {
    const ollama = createEngine('ollama');
    const webllm = createEngine('webllm');
    expect(ollama).toBeInstanceOf(OllamaEngine);
    expect(ollama).toBeInstanceOf(AIEngine);
    expect(webllm).toBeInstanceOf(WebLLMEngine);
    expect(webllm).toBeInstanceOf(AIEngine);
    expect(() => createEngine('cloud')).toThrow();
  });

  it('validates Ollama model names safely', () => {
    expect(isValidOllamaModelName('qwen3:8b')).toBe(true);
    expect(isValidOllamaModelName('nomic-embed-text:latest')).toBe(true);
    expect(isValidOllamaModelName('../etc/passwd')).toBe(false);
    expect(isValidOllamaModelName('model; rm -rf /')).toBe(false);
    expect(isValidOllamaModelName('')).toBe(false);
  });

  it('exposes structured capability objects on both engines', () => {
    const ollamaCaps = createEngine('ollama').capabilities();
    const webllmCaps = createEngine('webllm').capabilities();
    expect(ollamaCaps.streaming).toBe(true);
    expect(ollamaCaps.id).toBe('ollama');
    expect(webllmCaps.streaming).toBe(true);
    expect(webllmCaps.id).toBe('webllm');
    expect(webllmCaps.onDevice).toBe(true);
  });
});
