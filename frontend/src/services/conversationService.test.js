import { describe, expect, it } from 'vitest';
import {
  autoTitleFromMessages,
  formatConversationAsMarkdown,
  formatConversationAsText,
  slugFilename,
} from './conversationService.js';
import {
  decryptJsonWithPassword,
  encryptJsonWithPassword,
  isEncryptedEnvelope,
} from './cryptoService.js';

describe('conversationService helpers', () => {
  it('generates concise auto-titles from the first user message', () => {
    expect(autoTitleFromMessages([])).toBe('New chat');
    expect(
      autoTitleFromMessages([{ role: 'user', content: '  Explain   local RAG  in detail  ' }]),
    ).toBe('Explain local RAG in detail');
    expect(autoTitleFromMessages([{ role: 'user', content: 'a'.repeat(80) }]).endsWith('…')).toBe(
      true,
    );
  });

  it('formats conversations cleanly as TXT and Markdown', () => {
    const conv = {
      id: 'c1',
      title: 'Test Chat',
      modelId: 'qwen3:8b',
      personaId: 'coder',
      folder: 'Work',
      tags: ['ai', 'notes'],
      updatedAt: '2026-12-20T00:00:00Z',
      messages: [
        { role: 'user', content: 'Hi' },
        { role: 'assistant', content: 'Hello!' },
      ],
    };
    expect(formatConversationAsText(conv)).toContain('[USER]\nHi');
    expect(formatConversationAsMarkdown(conv)).toContain('# Test Chat');
    expect(formatConversationAsMarkdown(conv)).toContain('### Assistant');
    expect(slugFilename('My Test: Chat!', 'pdf')).toBe('my-test-chat.pdf');
  });
});

describe('cryptoService backup encryption', () => {
  it('encrypts and decrypts JSON payloads with AES-GCM and rejects wrong passwords', async () => {
    const payload = { version: 1, conversations: [{ id: 'c1', title: 'Secret' }] };
    const envelope = await encryptJsonWithPassword(payload, 'strong-pass-123');
    expect(isEncryptedEnvelope(envelope)).toBe(true);
    expect(JSON.stringify(envelope)).not.toContain('Secret');

    const restored = await decryptJsonWithPassword(envelope, 'strong-pass-123');
    expect(restored).toEqual(payload);

    await expect(decryptJsonWithPassword(envelope, 'wrong-password')).rejects.toThrow(/Incorrect/);
  });
});
