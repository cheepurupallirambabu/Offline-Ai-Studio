import { describe, expect, it } from 'vitest';
import {
  classifyBrowserVoice,
  stripMarkdownForSpeech,
  translateMicError,
  WHISPER_MODEL_OPTIONS,
} from './voiceService.js';

describe('voiceService', () => {
  it('flags browser voices accurately as local offline vs potentially online', () => {
    expect(classifyBrowserVoice({ localService: true }).local).toBe(true);
    expect(classifyBrowserVoice({ localService: false }).label).toMatch(/online/i);
  });

  it('translates microphone permission and device errors clearly', () => {
    expect(translateMicError({ name: 'NotAllowedError' })).toMatch(/permission was denied/i);
    expect(translateMicError({ name: 'NotFoundError' })).toMatch(/No microphone/i);
    expect(translateMicError({ name: 'SecurityError' })).toMatch(/secure context/i);
  });

  it('cleans Markdown and code blocks before reading aloud', () => {
    const cleaned = stripMarkdownForSpeech('### Hello\nUse `npm test`.\n```js\nconst x = 1;\n```');
    expect(cleaned).not.toContain('###');
    expect(cleaned).toContain('npm test');
    expect(cleaned).toContain('code block omitted');
  });

  it('exposes Whisper tiny, base, and small size options', () => {
    expect(WHISPER_MODEL_OPTIONS.map((o) => o.id)).toEqual(['tiny', 'base', 'small']);
  });
});
