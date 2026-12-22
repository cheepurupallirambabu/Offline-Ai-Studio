import { AIEngine, normalizeMessages } from './aiEngine.js';

/**
 * Rough character budget for mobile/WebGPU context safety (~4 chars per token).
 * Always preserves the system message (if present) and the most recent turns.
 */
export function trimMessagesForContext(messages, contextLength = 2048) {
  const maxChars = Math.max(1200, Math.round(contextLength * 3.2));
  if (!Array.isArray(messages) || !messages.length) return [];

  const systemMessages = messages.filter((m) => m.role === 'system');
  const conversation = messages.filter((m) => m.role !== 'system');

  let usedChars = systemMessages.reduce((sum, m) => sum + (m.content?.length || 0), 0);
  const kept = [];

  for (let i = conversation.length - 1; i >= 0; i--) {
    const msg = conversation[i];
    const len = msg.content?.length || 0;
    if (kept.length > 0 && usedChars + len > maxChars) {
      break;
    }
    kept.unshift(msg);
    usedChars += len;
  }

  return [...systemMessages, ...kept];
}

export async function probeWebGPUAvailability() {
  if (typeof navigator === 'undefined' || !navigator.gpu) {
    return {
      available: false,
      reason: 'WebGPU is not supported by this browser. Try an updated Chrome/Edge on Android.',
    };
  }
  try {
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) {
      return {
        available: false,
        reason: 'No usable WebGPU adapter was returned by this device.',
      };
    }
    return { available: true, reason: null };
  } catch (error) {
    return {
      available: false,
      reason: error?.message || 'Unable to initialize WebGPU adapter.',
    };
  }
}

export class WebLLMEngine extends AIEngine {
  constructor() {
    super();
    this.engine = null;
    this._loadPromise = null;
    this._loadingModel = null;
    this._aborted = false;
  }

  async load(modelId, options = {}) {
    const gpuCheck = await probeWebGPUAvailability();
    if (!gpuCheck.available) {
      this.state = 'error';
      this.lastError = gpuCheck.reason;
      throw new Error(gpuCheck.reason);
    }

    if (!modelId || typeof modelId !== 'string') {
      throw new Error('A verified WebLLM model ID is required.');
    }

    // Prevent duplicate concurrent initialization for the same model.
    if (this._loadPromise && this._loadingModel === modelId) {
      return this._loadPromise;
    }

    if (this.state === 'ready' && this.loadedModel === modelId && this.engine) {
      return { ready: true, modelId };
    }

    // Unload a previously active model before initializing a new one to free GPU VRAM.
    if (this.engine && this.loadedModel && this.loadedModel !== modelId) {
      await this.unload();
    }

    this._loadingModel = modelId;
    this.state = 'loading';
    this.lastError = null;

    this._loadPromise = (async () => {
      try {
        const webllm = await import('@mlc-ai/web-llm');
        const registryList = webllm.prebuiltAppConfig?.model_list || [];
        const match = registryList.find((item) => item.model_id === modelId);
        if (!match) {
          throw new Error(
            `Model "${modelId}" was not found in the installed WebLLM registry.`,
          );
        }

        const created = await webllm.CreateMLCEngine(modelId, {
          initProgressCallback: (report) => {
            options.onProgress?.({
              progress: typeof report?.progress === 'number' ? report.progress : null,
              text: report?.text || `Loading ${modelId}…`,
              timeElapsed: report?.timeElapsed,
            });
          },
        });

        this.engine = created;
        this.loadedModel = modelId;
        this.state = 'ready';
        return {
          ready: true,
          modelId,
          vramRequiredMB: match.vram_required_MB || null,
        };
      } catch (error) {
        // Recover cleanly so subsequent retries or smaller fallback models can load.
        try {
          await this.engine?.unload?.();
        } catch {
          // Ignore teardown errors during recovery.
        }
        this.engine = null;
        this.loadedModel = null;
        this.state = 'error';
        this.lastError = error?.message || 'Failed to initialize WebLLM model.';
        throw error;
      } finally {
        this._loadPromise = null;
        this._loadingModel = null;
      }
    })();

    return this._loadPromise;
  }

  async *generateStream(input, options = {}) {
    if (!this.engine || !this.loadedModel) {
      throw new Error('Load a WebLLM model before generating.');
    }

    const normalized = normalizeMessages(input, options);
    const trimmed = trimMessagesForContext(normalized, options.contextLength || 2048);

    this._aborted = false;
    this.state = 'generating';
    this.lastError = null;

    const externalAbortHandler = () => {
      this._aborted = true;
      this.engine?.interruptGenerate();
    };
    if (options.signal) {
      if (options.signal.aborted) {
        this._aborted = true;
        return;
      }
      options.signal.addEventListener('abort', externalAbortHandler, { once: true });
    }

    try {
      const request = {
        messages: trimmed.map(({ role, content }) => ({ role, content })),
        stream: true,
        ...(options.temperature !== undefined ? { temperature: options.temperature } : {}),
        ...(options.topP !== undefined ? { top_p: options.topP } : {}),
        ...(options.maxTokens !== undefined ? { max_tokens: options.maxTokens } : {}),
      };

      const chunks = await this.engine.chat.completions.create(request);
      for await (const chunk of chunks) {
        if (this._aborted) return;
        const text = chunk.choices?.[0]?.delta?.content;
        if (text) yield text;
      }
    } catch (error) {
      if (this._aborted) return;
      this.state = 'error';
      this.lastError = error?.message || 'WebLLM generation failed.';
      throw error;
    } finally {
      if (options.signal) {
        options.signal.removeEventListener('abort', externalAbortHandler);
      }
      if (this.state === 'generating') {
        this.state = this.engine ? 'ready' : 'idle';
      }
    }
  }

  async abort() {
    this._aborted = true;
    await this.engine?.interruptGenerate?.();
    if (this.state === 'generating') {
      this.state = this.engine ? 'ready' : 'idle';
    }
  }

  async unload() {
    await this.abort();
    try {
      await this.engine?.unload?.();
    } catch {
      // Ignore teardown errors.
    }
    this.engine = null;
    this.loadedModel = null;
    this.state = 'idle';
    this.lastError = null;
  }

  async status() {
    const hasWebGPU = typeof navigator !== 'undefined' && Boolean(navigator.gpu);
    return {
      running: hasWebGPU,
      engine: 'webllm',
      state: this.state,
      loadedModel: this.loadedModel,
      lastError: this.lastError,
      error: hasWebGPU ? undefined : 'WebGPU is unavailable in this browser.',
    };
  }

  capabilities() {
    return {
      id: 'webllm',
      label: 'WebLLM (On-Device WebGPU)',
      streaming: true,
      vision: false,
      tools: true,
      embeddings: false,
      onDevice: true,
      executionLocation: 'on-device',
    };
  }
}
