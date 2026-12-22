import { AIEngine, normalizeMessages } from './aiEngine.js';

export const PAIRED_HOST_KEY = 'offline-ai-studio:paired-host';

export function readPairedHostConfig() {
  try {
    const raw = window.localStorage.getItem(PAIRED_HOST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.url && parsed?.token) {
      return {
        url: String(parsed.url).replace(/\/$/, ''),
        token: String(parsed.token),
        deviceName: parsed.deviceName || 'Paired Device',
      };
    }
    return null;
  } catch {
    return null;
  }
}

export class LANEngine extends AIEngine {
  constructor(config = null) {
    super();
    this._config = config || readPairedHostConfig();
    this._activeAbortController = null;
  }

  _requireConfig() {
    const cfg = this._config || readPairedHostConfig();
    if (!cfg?.url || !cfg?.token) {
      throw new Error(
        'No paired PC host configured. Open Privacy → Pair This Device With a PC Host first.',
      );
    }
    return cfg;
  }

  _headers(cfg) {
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cfg.token}`,
    };
  }

  async load(modelId, options = {}) {
    const cfg = this._requireConfig();
    if (!modelId) throw new Error('A model name on the paired PC host is required.');

    this.state = 'loading';
    this.lastError = null;
    options.onProgress?.({ progress: 0.2, text: `Checking paired PC (${cfg.url}) for ${modelId}…` });

    try {
      const status = await this.status();
      if (!status.running) {
        throw new Error(status.error || 'Paired PC host or Ollama is not reachable.');
      }
      const models = await this.models();
      if (!models.some((m) => m.name === modelId)) {
        throw new Error(`Model "${modelId}" is not installed on the paired PC.`);
      }
      this.loadedModel = modelId;
      this.state = 'ready';
      options.onProgress?.({ progress: 1, text: `${modelId} ready on paired PC.` });
      return { ready: true, modelId, remoteHost: cfg.url };
    } catch (error) {
      this.state = 'error';
      this.lastError = error.message || 'Unable to load model on paired PC.';
      throw error;
    }
  }

  async *generateStream(input, options = {}) {
    const cfg = this._requireConfig();
    if (!this.loadedModel) throw new Error('Load a model on the paired PC before generating.');

    await this.abort();
    const messages = normalizeMessages(input, options);
    const controller = new AbortController();
    this._activeAbortController = controller;

    const externalAbort = () => controller.abort();
    options.signal?.addEventListener('abort', externalAbort, { once: true });
    this.state = 'generating';
    this.lastError = null;

    try {
      const response = await fetch(`${cfg.url}/api/ollama/chat`, {
        method: 'POST',
        headers: this._headers(cfg),
        signal: controller.signal,
        body: JSON.stringify({
          model: this.loadedModel,
          messages,
          stream: true,
          ...(typeof options.think === 'boolean' ? { think: options.think } : {}),
          options: {
            temperature: options.temperature,
            top_p: options.topP,
            num_predict: options.maxTokens,
            num_ctx: options.contextLength,
          },
        }),
      });

      if (!response.ok || !response.body) {
        const err = await response.json().catch(() => null);
        throw new Error(err?.error || `Paired PC streaming failed (${response.status}).`);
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
          if (packet.error) throw new Error(packet.error);
          if (packet.message?.thinking) options.onThinking?.(packet.message.thinking);
          if (packet.message?.content) yield packet.message.content;
          if (packet.done) return;
        }
      }
    } catch (error) {
      if (error.name === 'AbortError') return;
      this.state = 'error';
      this.lastError = error.message || 'Paired PC generation failed.';
      throw error;
    } finally {
      options.signal?.removeEventListener('abort', externalAbort);
      if (this._activeAbortController === controller) this._activeAbortController = null;
      if (this.state === 'generating') this.state = this.loadedModel ? 'ready' : 'idle';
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
    const cfg = this._config || readPairedHostConfig();
    if (modelId && cfg?.url && cfg?.token) {
      await fetch(`${cfg.url}/api/ollama/unload`, {
        method: 'POST',
        headers: this._headers(cfg),
        body: JSON.stringify({ model: modelId }),
      }).catch(() => undefined);
    }
  }

  async status() {
    const cfg = this._config || readPairedHostConfig();
    if (!cfg?.url || !cfg?.token) {
      return {
        running: false,
        engine: 'lan',
        state: 'idle',
        loadedModel: null,
        error: 'No paired PC host configured. Pair on Privacy → LAN Host Mode.',
      };
    }

    try {
      const response = await fetch(`${cfg.url}/api/ollama/status`, {
        headers: { Authorization: `Bearer ${cfg.token}` },
      });
      if (response.status === 401) {
        return {
          running: false,
          engine: 'lan',
          state: 'error',
          loadedModel: null,
          error: 'Paired device token was rejected or revoked. Re-pair with the PC host.',
        };
      }
      const data = await response.json();
      return {
        ...data,
        engine: 'lan',
        remoteHost: cfg.url,
        state: this.state,
        loadedModel: this.loadedModel,
      };
    } catch {
      return {
        running: false,
        engine: 'lan',
        state: this.state,
        loadedModel: this.loadedModel,
        error: `Unable to reach paired PC at ${cfg.url}.`,
      };
    }
  }

  async models() {
    const cfg = this._requireConfig();
    const response = await fetch(`${cfg.url}/api/ollama/models`, {
      headers: { Authorization: `Bearer ${cfg.token}` },
    });
    if (!response.ok) {
      const err = await response.json().catch(() => null);
      throw new Error(err?.error || 'Unable to list models on paired PC.');
    }
    const data = await response.json();
    return data.models || [];
  }

  capabilities() {
    return {
      id: 'lan',
      label: 'LAN Host (Paired PC)',
      streaming: true,
      vision: true,
      tools: true,
      embeddings: true,
      onDevice: false,
      executionLocation: 'lan-host',
    };
  }
}
