const BENCHMARKS_KEY = 'offline-ai-studio:benchmarks';
const IDLE_TIMEOUT_KEY = 'offline-ai-studio:idle-timeout-min';

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return 'Unknown';
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(2)} GB`;
  if (bytes >= 1e6) return `${(bytes / 1e6).toFixed(1)} MB`;
  if (bytes >= 1e3) return `${(bytes / 1e3).toFixed(1)} KB`;
  return `${bytes} B`;
}

export function isOutOfMemoryError(error) {
  const message = String(error?.message || error || '').toLowerCase();
  return /(out of memory|oom|insufficient memory|failed to allocate|buffer allocation|cuda error|shared object initialization failed|0xc0000409|llama-server process has terminated|metal.*memory|requires more system memory|webgpu.*lost|device lost|not enough memory)/.test(
    message,
  );
}

export function isCudaCrashError(error) {
  const message = String(error?.message || error || '').toLowerCase();
  return /(cuda error|shared object initialization failed|0xc0000409|llama-server process has terminated)/.test(
    message,
  );
}

export function loadBenchmarks() {
  try {
    const raw = window.localStorage.getItem(BENCHMARKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveBenchmark(entry) {
  const existing = loadBenchmarks();
  const next = [entry, ...existing].slice(0, 50);
  try {
    window.localStorage.setItem(BENCHMARKS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors gracefully.
  }
  return next;
}

export function clearBenchmarks() {
  try {
    window.localStorage.removeItem(BENCHMARKS_KEY);
  } catch {
    // Ignore storage errors.
  }
  return [];
}

export function getIdleTimeoutMinutes() {
  try {
    const raw = Number(window.localStorage.getItem(IDLE_TIMEOUT_KEY));
    return Number.isFinite(raw) && raw >= 0 ? raw : 15;
  } catch {
    return 15;
  }
}

export function setIdleTimeoutMinutes(minutes) {
  const safe = Math.max(0, Math.min(240, Number(minutes) || 0));
  try {
    window.localStorage.setItem(IDLE_TIMEOUT_KEY, String(safe));
  } catch {
    // Ignore storage errors.
  }
  return safe;
}

export async function listInstalledOllamaModels() {
  const response = await fetch('/api/ollama/models');
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(data?.error || 'Could not list installed Ollama models.');
  }
  const data = await response.json();
  return data.models || [];
}

export async function inspectOllamaModel(modelId) {
  const response = await fetch('/api/ollama/show', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: modelId }),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(data?.error || `Could not inspect "${modelId}".`);
  }
  return response.json();
}

export async function pullOllamaModel(modelId, { onProgress, signal } = {}) {
  const response = await fetch('/api/ollama/pull', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: modelId }),
    signal,
  });

  if (!response.ok || !response.body) {
    const errData = await response.json().catch(() => null);
    throw new Error(errData?.error || `Failed to download "${modelId}".`);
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
      const total = packet.total || 0;
      const completed = packet.completed || 0;
      const progress = total > 0 ? Math.min(1, completed / total) : packet.status === 'success' ? 1 : null;
      onProgress?.({
        status: packet.status || 'Downloading…',
        progress,
        completed,
        total,
      });
    }
  }
}

export async function deleteOllamaModel(modelId) {
  const encoded = encodeURIComponent(modelId);
  const response = await fetch(`/api/ollama/models/${encoded}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    const errData = await response.json().catch(() => null);
    throw new Error(errData?.error || `Failed to delete "${modelId}".`);
  }
  return response.json();
}

export async function checkWebLLMCache(catalogIds = []) {
  try {
    const webllm = await import('@mlc-ai/web-llm');
    if (typeof webllm.hasModelInCache !== 'function') return [];
    const results = await Promise.all(
      catalogIds.map(async (id) => {
        const cached = await webllm.hasModelInCache(id).catch(() => false);
        return cached ? id : null;
      }),
    );
    return results.filter(Boolean);
  } catch {
    return [];
  }
}

export async function deleteWebLLMCache(modelId) {
  const webllm = await import('@mlc-ai/web-llm');
  if (typeof webllm.deleteModelAllInfoInCache !== 'function') {
    throw new Error('This WebLLM version does not support cache deletion.');
  }
  await webllm.deleteModelAllInfoInCache(modelId);
  return { deleted: true, model: modelId };
}

function approxTokenCount(text) {
  if (!text) return 0;
  return Math.max(1, Math.round(text.trim().length / 4));
}

function readJsHeapMB() {
  if (typeof performance !== 'undefined' && performance.memory?.usedJSHeapSize) {
    return Math.round(performance.memory.usedJSHeapSize / (1024 * 1024));
  }
  return null;
}

/**
 * Run a real live benchmark on the provided AIEngine instance.
 * Measures loadTimeMs, ttftMs, totalTimeMs, approxTokens, tokensPerSecond, and memoryMB.
 */
export async function runModelBenchmark(engine, modelId, prompt, options = {}) {
  const loadStart = performance.now();
  await engine.load(modelId, { onProgress: options.onProgress });
  const loadTimeMs = Math.round(performance.now() - loadStart);

  const genStart = performance.now();
  let firstTokenAt = null;
  let output = '';

  for await (const chunk of engine.generateStream(prompt, {
    maxTokens: options.maxTokens ?? 160,
    temperature: options.temperature ?? 0.2,
    signal: options.signal,
  })) {
    if (firstTokenAt === null) {
      firstTokenAt = performance.now();
    }
    output += chunk;
    options.onChunk?.(chunk, output);
  }

  const totalTimeMs = Math.round(performance.now() - genStart);
  const ttftMs = firstTokenAt !== null ? Math.round(firstTokenAt - genStart) : null;
  const approxTokens = approxTokenCount(output);
  const genDurationSec = Math.max(0.05, (totalTimeMs - (ttftMs || 0)) / 1000);
  const tokensPerSecond = approxTokens > 0 ? Number((approxTokens / genDurationSec).toFixed(1)) : 0;

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    engine: engine.capabilities().id,
    modelId,
    loadTimeMs,
    ttftMs,
    totalTimeMs,
    approxTokens,
    tokensPerSecond,
    memoryMB: readJsHeapMB(),
    prompt,
    output,
  };
}
