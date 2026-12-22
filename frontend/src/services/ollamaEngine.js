import { AIEngine, normalizeMessages } from './aiEngine.js';

const OLLAMA_MODEL_NAME_RE = /^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,127}$/;

export function isValidOllamaModelName(modelId) {
  return typeof modelId === 'string' && OLLAMA_MODEL_NAME_RE.test(modelId);
}

export class OllamaEngine extends AIEngine {
  constructor(baseUrl = '/api/ollama') {
    super();
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this._activeAbortController = null;
    this._loadPromise = null;
    this._loadingModel = null;
  }

  async load(modelId, options = {}) {
    if (!isValidOllamaModelName(modelId)) {
      throw new Error('A valid Ollama model name is required.');
    }

    // Prevent duplicate concurrent initialization for the same model.
    if (this._loadPromise && this._loadingModel === modelId) {
      return this._loadPromise;
    }

    if (this.state === 'ready' && this.loadedModel === modelId) {
      return { ready: true, modelId };
    }

    this._loadingModel = modelId;
    this.state = 'loading';
    this.lastError = null;
    options.onProgress?.({ progress: 0.1, text: `Checking Ollama for ${modelId}…` });

    this._loadPromise = (async () => {
      try {
        const status = await this.status();
        if (!status.running) {
          throw new Error(status.error || 'Ollama is not reachable.');
        }

        const models = await this.models();
        const found = models.some((model) => model.name === modelId);
        if (!found) {
          throw new Error(`Model "${modelId}" is not installed in Ollama.`);
        }

        options.onProgress?.({ progress: 1, text: `${modelId} is ready.` });
        this.loadedModel = modelId;
        this.state = 'ready';
        return { ready: true, modelId };
      } catch (error) {
        this.state = 'error';
        this.lastError = error.message || 'Failed to load Ollama model.';
        throw error;
      } finally {
        this._loadPromise = null;
        this._loadingModel = null;
      }
    })();

    return this._loadPromise;
  }

  async *generateStream(input, options = {}) {
    if (!this.loadedModel) {
      throw new Error('Load an Ollama model before generating.');
    }

    // Cancel any previous in-flight generation before starting a new one.
    await this.abort();

    const messages = normalizeMessages(input, options);
    const controller = new AbortController();
    this._activeAbortController = controller;

    const externalAbortHandler = () => controller.abort();
    if (options.signal) {
      if (options.signal.aborted) {
        controller.abort();
      } else {
        options.signal.addEventListener('abort', externalAbortHandler, { once: true });
      }
    }

    this.state = 'generating';
    this.lastError = null;

    try {
      const response = await fetch(`${this.baseUrl}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          model: this.loadedModel,
          messages,
          stream: true,
          ...(typeof options.think === 'boolean' ? { think: options.think } : {}),
          ...(options.tools ? { tools: options.tools } : {}),
          options: {
            temperature: options.temperature,
            top_p: options.topP,
            num_predict: options.maxTokens,
            num_ctx: options.contextLength,
            ...(typeof options.numGpu === 'number' ? { num_gpu: options.numGpu } : {}),
          },
        }),
      });

      if (!response.ok || !response.body) {
        const errData = await response.json().catch(() => null);
        throw new Error(errData?.error || `Ollama streaming request failed (${response.status}).`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          const packet = JSON.parse(trimmed);
          if (packet.error) {
            throw new Error(packet.error);
          }
          if (packet.message?.thinking) {
            options.onThinking?.(packet.message.thinking);
          }
          if (Array.isArray(packet.message?.tool_calls) && packet.message.tool_calls.length) {
            options.onToolCall?.(packet.message.tool_calls);
          }
          if (packet.message?.content) {
            yield packet.message.content;
          }
          if (packet.done) {
            return;
          }
        }
      }
    } catch (error) {
      if (error.name === 'AbortError') {
        return;
      }
      this.state = 'error';
      this.lastError = error.message || 'Ollama generation failed.';
      throw error;
    } finally {
      if (options.signal) {
        options.signal.removeEventListener('abort', externalAbortHandler);
      }
      if (this._activeAbortController === controller) {
        this._activeAbortController = null;
      }
      if (this.state === 'generating') {
        this.state = this.loadedModel ? 'ready' : 'idle';
      }
    }
  }

  async abort() {
    if (this._activeAbortController) {
      this._activeAbortController.abort();
      this._activeAbortController = null;
    }
    if (this.state === 'generating') {
      this.state = this.loadedModel ? 'ready' : 'idle';
    }
  }

  async unload() {
    await this.abort();
    const modelId = this.loadedModel;
    this.loadedModel = null;
    this.state = 'idle';
    this.lastError = null;
    if (modelId) {
      await fetch(`${this.baseUrl}/unload`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: modelId }),
      }).catch(() => undefined);
    }
  }

  async status() {
    try {
      const response = await fetch(`${this.baseUrl}/status`);
      const data = await response.json();
      return {
        ...data,
        engine: 'ollama',
        state: this.state,
        loadedModel: this.loadedModel,
        lastError: this.lastError,
      };
    } catch {
      return {
        running: false,
        engine: 'ollama',
        state: this.state,
        loadedModel: this.loadedModel,
        error: 'Unable to reach the local backend server.',
      };
    }
  }

  async models() {
    const response = await fetch(`${this.baseUrl}/models`);
    if (!response.ok) {
      const errData = await response.json().catch(() => null);
      throw new Error(errData?.error || 'Unable to list Ollama models.');
    }
    const data = await response.json();
    return data.models || [];
  }

  async embed(input, options = {}) {
    const model = options.model || this.loadedModel;
    if (!isValidOllamaModelName(model)) {
      throw new Error('A valid Ollama embedding model name is required.');
    }
    const response = await fetch(`${this.baseUrl}/embed`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: options.signal,
      body: JSON.stringify({ model, input }),
    });
    if (!response.ok) {
      const errData = await response.json().catch(() => null);
      throw new Error(errData?.error || 'Ollama embedding request failed.');
    }
    return response.json();
  }

  capabilities() {
    return {
      id: 'ollama',
      label: 'Ollama (Local Computer)',
      streaming: true,
      vision: true,
      tools: true,
      embeddings: true,
      onDevice: true,
      executionLocation: 'local-host',
    };
  }
}
