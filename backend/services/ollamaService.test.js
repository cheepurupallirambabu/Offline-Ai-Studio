import { describe, expect, it } from 'vitest';
import {
  isValidModelName,
  sanitizeChatOptions,
  sanitizeEmbedInput,
  sanitizeMessages,
} from './ollamaService.js';

describe('ollamaService validation', () => {
  it('validates model names strictly', () => {
    expect(isValidModelName('qwen3:8b')).toBe(true);
    expect(isValidModelName('nomic-embed-text')).toBe(true);
    expect(isValidModelName('../secret')).toBe(false);
    expect(isValidModelName('')).toBe(false);
  });

  it('sanitizes chat messages and strips data URL prefixes from images', () => {
    const cleaned = sanitizeMessages([
      {
        role: 'user',
        content: 'Describe this image',
        images: ['data:image/png;base64,aGVsbG8='],
      },
    ]);
    expect(cleaned[0].images).toEqual(['aGVsbG8=']);
    expect(() => sanitizeMessages([])).toThrow();
    expect(() =>
      sanitizeMessages([{ role: 'user', content: 'hi', images: ['1', '2', '3', '4', '5'] }]),
    ).toThrow(/Maximum 4/);
  });

  it('clamps generation options safely', () => {
    expect(
      sanitizeChatOptions({ temperature: 9, top_p: -1, num_predict: 999999, num_ctx: 10 }),
    ).toEqual({ temperature: 2, top_p: 0.01, num_predict: 32768, num_ctx: 256 });
  });

  it('validates embedding inputs', () => {
    expect(sanitizeEmbedInput('hello')).toBe('hello');
    expect(sanitizeEmbedInput(['a', 'b'])).toEqual(['a', 'b']);
    expect(() => sanitizeEmbedInput('   ')).toThrow();
    expect(() => sanitizeEmbedInput([])).toThrow();
  });
});
