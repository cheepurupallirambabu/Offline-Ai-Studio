import { describe, expect, it } from 'vitest';
import { isLocalRequestUrl } from './strictOffline.js';

describe('strictOffline URL check', () => {
  it('allows relative, data, blob, localhost, and loopback URLs', () => {
    expect(isLocalRequestUrl('/api/ollama/status', 'http://localhost:5173')).toBe(true);
    expect(isLocalRequestUrl('http://127.0.0.1:11434/api/version')).toBe(true);
    expect(isLocalRequestUrl('http://localhost:3001/api/health')).toBe(true);
    expect(isLocalRequestUrl('data:image/png;base64,AAAA')).toBe(true);
    expect(isLocalRequestUrl('blob:http://localhost:5173/abc')).toBe(true);
  });

  it('blocks external remote URLs', () => {
    expect(isLocalRequestUrl('https://api.openai.com/v1/chat/completions')).toBe(false);
    expect(isLocalRequestUrl('https://example.com/telemetry')).toBe(false);
  });
});
