import {
  isValidModelName,
  ollamaFetch,
  pipeNdjsonStream,
  sanitizeChatOptions,
  sanitizeEmbedInput,
  sanitizeMessages,
} from '../services/ollamaService.js';

export async function getStatus(_req, res) {
  try {
    const response = await ollamaFetch('/api/version');
    if (!response.ok) {
      return res.status(502).json({ running: false, error: 'Ollama returned an error.' });
    }
    const data = await response.json();
    res.json({ running: true, version: data.version || null });
  } catch (error) {
    res.status(503).json({
      running: false,
      error:
        error.name === 'AbortError'
          ? 'Ollama status check timed out.'
          : 'Ollama is not reachable at the configured host.',
    });
  }
}

export async function listModels(_req, res) {
  try {
    const response = await ollamaFetch('/api/tags');
    if (!response.ok) {
      return res.status(502).json({ error: 'Ollama could not list models.' });
    }
    res.json(await response.json());
  } catch {
    res.status(503).json({ error: 'Ollama is not reachable.' });
  }
}

export async function showModel(req, res) {
  const model = req.body?.model;
  if (!isValidModelName(model)) {
    return res.status(400).json({ error: 'A valid Ollama model name is required.' });
  }
  try {
    const response = await ollamaFetch('/api/show', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model }),
    });
    if (!response.ok) {
      return res.status(response.status === 404 ? 404 : 502).json({
        error: `Model "${model}" could not be inspected.`,
      });
    }
    res.json(await response.json());
  } catch {
    res.status(503).json({ error: 'Ollama is not reachable.' });
  }
}

export async function pullModel(req, res) {
  const model = req.body?.model;
  if (!isValidModelName(model)) {
    return res.status(400).json({ error: 'A valid Ollama model name is required.' });
  }

  const upstreamController = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) upstreamController.abort();
  });

  try {
    const upstream = await ollamaFetch('/api/pull', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, stream: true }),
      noTimeout: true,
      signal: upstreamController.signal,
    });

    if (!upstream.ok || !upstream.body) {
      const errText = await upstream.text().catch(() => '');
      return res.status(upstream.status >= 400 ? upstream.status : 502).json({
        error: errText || `Failed to pull model "${model}".`,
      });
    }

    await pipeNdjsonStream(upstream, res);
  } catch (error) {
    if (error.name === 'AbortError') {
      if (!res.writableEnded) res.end();
      return;
    }
    if (!res.headersSent) {
      res.status(503).json({ error: 'Ollama pull request failed.' });
    } else if (!res.writableEnded) {
      res.write(`${JSON.stringify({ error: 'Ollama pull stream interrupted.' })}\n`);
      res.end();
    }
  }
}

export async function deleteModel(req, res) {
  const rawName = Array.isArray(req.params.name) ? req.params.name.join('/') : req.params.name;
  const model = decodeURIComponent(rawName || '');
  if (!isValidModelName(model)) {
    return res.status(400).json({ error: 'A valid Ollama model name is required.' });
  }

  try {
    const response = await ollamaFetch('/api/delete', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model }),
    });
    if (!response.ok) {
      return res.status(response.status === 404 ? 404 : 502).json({
        error: `Could not delete model "${model}".`,
      });
    }
    res.json({ deleted: true, model });
  } catch {
    res.status(503).json({ error: 'Ollama is not reachable.' });
  }
}

export async function unloadModel(req, res) {
  const model = req.body?.model;
  if (!isValidModelName(model)) {
    return res.status(400).json({ error: 'A valid Ollama model name is required.' });
  }

  try {
    const response = await ollamaFetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, keep_alive: 0, stream: false }),
    });
    if (!response.ok) {
      return res.status(response.status === 404 ? 404 : 502).json({
        error: `Could not unload model "${model}".`,
      });
    }
    res.json({ unloaded: true, model });
  } catch {
    res.status(503).json({ error: 'Ollama is not reachable.' });
  }
}

export async function chat(req, res) {
  const { model, messages, stream = true, options = {}, tools, think } = req.body || {};
  if (!isValidModelName(model)) {
    return res.status(400).json({ error: 'A valid Ollama model name is required.' });
  }

  let cleanMessages;
  try {
    cleanMessages = sanitizeMessages(messages);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }

  const cleanedOptions = sanitizeChatOptions(options);
  const upstreamController = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) upstreamController.abort();
  });

  try {
    const upstream = await ollamaFetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: cleanMessages,
        stream: Boolean(stream),
        ...(typeof think === 'boolean' ? { think } : {}),
        ...(Object.keys(cleanedOptions).length ? { options: cleanedOptions } : {}),
        ...(Array.isArray(tools) && tools.length ? { tools } : {}),
      }),
      noTimeout: true,
      signal: upstreamController.signal,
    });

    if (!upstream.ok || !upstream.body) {
      const errData = await upstream.json().catch(() => null);
      const notFound = upstream.status === 404;
      return res.status(notFound ? 404 : 502).json({
        error:
          errData?.error ||
          (notFound
            ? `Model "${model}" is not installed in Ollama.`
            : `Ollama chat failed (${upstream.status}).`),
      });
    }

    if (!stream) {
      return res.json(await upstream.json());
    }

    await pipeNdjsonStream(upstream, res);
  } catch (error) {
    if (error.name === 'AbortError') {
      if (!res.writableEnded) res.end();
      return;
    }
    if (!res.headersSent) {
      res.status(503).json({ error: 'Ollama is not reachable.' });
    } else if (!res.writableEnded) {
      res.write(`${JSON.stringify({ error: 'Ollama stream interrupted.' })}\n`);
      res.end();
    }
  }
}

export async function embed(req, res) {
  const { model, input } = req.body || {};
  if (!isValidModelName(model)) {
    return res.status(400).json({ error: 'A valid Ollama embedding model name is required.' });
  }

  let cleanInput;
  try {
    cleanInput = sanitizeEmbedInput(input);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }

  try {
    const response = await ollamaFetch('/api/embed', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, input: cleanInput }),
      timeoutMs: 60000,
    });
    if (!response.ok) {
      const errData = await response.json().catch(() => null);
      return res.status(response.status === 404 ? 404 : 502).json({
        error: errData?.error || `Ollama embedding request failed (${response.status}).`,
      });
    }
    res.json(await response.json());
  } catch (error) {
    res.status(503).json({
      error:
        error.name === 'AbortError'
          ? 'Ollama embedding request timed out.'
          : 'Ollama is not reachable.',
    });
  }
}
