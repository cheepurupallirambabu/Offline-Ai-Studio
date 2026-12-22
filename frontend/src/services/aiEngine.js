/**
 * Common interface for every AI engine (Ollama, WebLLM, and future LAN host).
 *
 * UI code must depend only on this contract — never on a concrete engine class.
 *
 * Lifecycle states: 'idle' | 'loading' | 'ready' | 'generating' | 'error'
 *
 * Required methods:
 * - load(modelId, options)         -> Promise<{ ready: boolean, modelId: string }>
 * - generateStream(input, options) -> AsyncGenerator<string>
 *     `input` may be a prompt string or an array of `{ role, content, images? }` messages.
 *     `options` may include `{ signal, temperature, topP, maxTokens, contextLength, images, tools, onProgress }`.
 * - abort()                        -> Promise<void>
 * - unload()                       -> Promise<void>
 * - status()                       -> Promise<{ running: boolean, state: string, loadedModel: string | null, error?: string }>
 * - capabilities()                 -> { id, label, streaming, vision, tools, embeddings, onDevice, executionLocation }
 */
export class AIEngine {
  constructor() {
    if (new.target === AIEngine) {
      throw new TypeError('AIEngine is an interface base class.');
    }
    this.state = 'idle';
    this.loadedModel = null;
    this.lastError = null;
  }

  async load() {
    throw new Error('load() must be implemented.');
  }

  async *generateStream() {
    throw new Error('generateStream() must be implemented.');
    // eslint-disable-next-line no-unreachable
    yield '';
  }

  async abort() {
    throw new Error('abort() must be implemented.');
  }

  async unload() {
    throw new Error('unload() must be implemented.');
  }

  async status() {
    throw new Error('status() must be implemented.');
  }

  capabilities() {
    throw new Error('capabilities() must be implemented.');
  }
}

/**
 * Normalize either a plain prompt string or a messages array into standard chat messages.
 */
export function normalizeMessages(input, options = {}) {
  const messages = [];
  if (options.systemPrompt) {
    messages.push({ role: 'system', content: options.systemPrompt });
  }

  if (Array.isArray(input)) {
    for (const msg of input) {
      if (!msg || typeof msg.content !== 'string') continue;
      messages.push({
        role: msg.role || 'user',
        content: msg.content,
        ...(Array.isArray(msg.images) && msg.images.length ? { images: msg.images } : {}),
      });
    }
  } else if (typeof input === 'string') {
    messages.push({
      role: 'user',
      content: input,
      ...(Array.isArray(options.images) && options.images.length ? { images: options.images } : {}),
    });
  } else {
    throw new TypeError('Input must be a prompt string or a messages array.');
  }

  if (!messages.length) {
    throw new Error('Cannot generate with an empty prompt.');
  }

  return messages;
}
