const MODEL_NAME_RE = /^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,127}$/;
const ALLOWED_ROLES = new Set(['system', 'user', 'assistant', 'tool']);
const MAX_IMAGES_PER_MESSAGE = 4;
const MAX_IMAGE_BASE64_LEN = 12 * 1024 * 1024; // ~9 MB decoded

export function getOllamaHost() {
  return (process.env.OLLAMA_HOST || 'http://127.0.0.1:11434').replace(/\/$/, '');
}

export function isValidModelName(name) {
  return typeof name === 'string' && MODEL_NAME_RE.test(name);
}

export function sanitizeMessages(messages) {
  if (!Array.isArray(messages) || messages.length === 0) {
    throw new Error('At least one chat message is required.');
  }
  if (messages.length > 200) {
    throw new Error('Too many messages in a single request (max 200).');
  }

  return messages.map((msg, idx) => {
    if (!msg || typeof msg !== 'object') {
      throw new Error(`Invalid message at index ${idx}.`);
    }
    const role = ALLOWED_ROLES.has(msg.role) ? msg.role : 'user';
    const content = typeof msg.content === 'string' ? msg.content : '';
    const cleaned = { role, content };

    if (Array.isArray(msg.images) && msg.images.length > 0) {
      if (msg.images.length > MAX_IMAGES_PER_MESSAGE) {
        throw new Error(`Maximum ${MAX_IMAGES_PER_MESSAGE} images allowed per message.`);
      }
      cleaned.images = msg.images.map((img) => {
        if (typeof img !== 'string' || !img.length || img.length > MAX_IMAGE_BASE64_LEN) {
          throw new Error('Invalid or oversized image payload.');
        }
        // Strip data URL prefix if client sends one; Ollama expects raw base64.
        return img.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
      });
    }

    if (Array.isArray(msg.tool_calls) && msg.tool_calls.length > 0) {
      cleaned.tool_calls = msg.tool_calls;
    }

    return cleaned;
  });
}

export function sanitizeChatOptions(options = {}) {
  const cleaned = {};
  if (typeof options.temperature === 'number' && Number.isFinite(options.temperature)) {
    cleaned.temperature = Math.max(0, Math.min(2, options.temperature));
  }
  if (typeof options.top_p === 'number' && Number.isFinite(options.top_p)) {
    cleaned.top_p = Math.max(0.01, Math.min(1, options.top_p));
  }
  if (typeof options.num_predict === 'number' && Number.isFinite(options.num_predict)) {
    cleaned.num_predict = Math.max(1, Math.min(32768, Math.round(options.num_predict)));
  }
  if (typeof options.num_ctx === 'number' && Number.isFinite(options.num_ctx)) {
    cleaned.num_ctx = Math.max(256, Math.min(131072, Math.round(options.num_ctx)));
  }
  if (typeof options.num_gpu === 'number' && Number.isFinite(options.num_gpu)) {
    cleaned.num_gpu = Math.max(0, Math.min(999, Math.round(options.num_gpu)));
  }
  return cleaned;
}

export function sanitizeEmbedInput(input) {
  if (typeof input === 'string') {
    if (!input.trim()) throw new Error('Embedding input cannot be empty.');
    return input;
  }
  if (Array.isArray(input)) {
    if (!input.length || input.length > 128) {
      throw new Error('Embedding input array must contain 1 to 128 items.');
    }
    return input.map((item) => {
      if (typeof item !== 'string' || !item.trim()) {
        throw new Error('All embedding input items must be non-empty strings.');
      }
      return item;
    });
  }
  throw new Error('Embedding input must be a string or an array of strings.');
}

export async function ollamaFetch(pathname, options = {}) {
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs || 15000;
  const timeout = options.noTimeout ? null : setTimeout(() => controller.abort(), timeoutMs);

  const forwardAbort = () => controller.abort();
  if (options.signal) {
    if (options.signal.aborted) {
      controller.abort();
    } else {
      options.signal.addEventListener('abort', forwardAbort, { once: true });
    }
  }

  try {
    const fetchOptions = { ...options };
    delete fetchOptions.timeoutMs;
    delete fetchOptions.noTimeout;
    return await fetch(`${getOllamaHost()}${pathname}`, {
      ...fetchOptions,
      signal: controller.signal,
    });
  } finally {
    if (timeout) clearTimeout(timeout);
    if (options.signal) {
      options.signal.removeEventListener('abort', forwardAbort);
    }
  }
}

export async function pipeNdjsonStream(upstream, res) {
  res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const reader = upstream.body.getReader();
  while (true) {
    const { value, done } = await reader.read();
    if (done || res.writableEnded) break;
    res.write(Buffer.from(value));
  }
  if (!res.writableEnded) res.end();
}
