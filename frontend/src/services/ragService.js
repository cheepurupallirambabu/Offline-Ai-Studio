import { localDb } from './localDb.js';
import { chunkTextPages, rankChunks, validateRagFile } from '../../../shared/ragUtils.js';

async function apiJson(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => null);
    throw new Error(err?.error || `Request failed (${res.status}).`);
  }
  return res.json();
}

/**
 * Extract page-tagged text locally from PDF, DOCX, CSV, TXT, or MD files.
 * No files ever leave the device.
 */
export async function extractTextPagesFromFile(file) {
  const check = validateRagFile(file);
  if (!check.valid) throw new Error(check.error);

  const ext = check.ext;
  if (ext === 'txt' || ext === 'md') {
    const text = await file.text();
    return { ext, pages: [{ page: 1, text }] };
  }

  if (ext === 'csv') {
    const Papa = (await import('papaparse')).default;
    const raw = await file.text();
    const parsed = Papa.parse(raw, { header: true, skipEmptyLines: true });
    const lines = (parsed.data || []).map((row) =>
      Object.entries(row)
        .map(([k, v]) => `${k}: ${v}`)
        .join(', '),
    );
    return { ext, pages: [{ page: 1, text: lines.join('\n') }] };
  }

  if (ext === 'docx') {
    const mammoth = await import('mammoth');
    const buffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer: buffer });
    return { ext, pages: [{ page: 1, text: result.value || '' }] };
  }

  if (ext === 'pdf') {
    const pdfjsLib = await import('pdfjs-dist');
    const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

    const buffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
    const pages = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const tc = await page.getTextContent();
      const text = tc.items.map((it) => ('str' in it ? it.str : '')).join(' ');
      if (text.trim()) pages.push({ page: p, text });
    }
    return { ext, pages };
  }

  throw new Error(`Unsupported file extension: ${ext}`);
}

export async function embedTextsWithOllama(texts, modelId, { signal } = {}) {
  const res = await apiJson('/api/ollama/embed', {
    method: 'POST',
    signal,
    body: JSON.stringify({ model: modelId, input: texts }),
  });
  return res.embeddings || [];
}

export async function listCollections({ preferLocal = false } = {}) {
  if (!preferLocal) {
    try {
      const data = await apiJson('/api/rag/collections');
      return { collections: data.collections || [], backend: 'sqlite' };
    } catch {
      // Fall back to Dexie offline store.
    }
  }
  const cols = await localDb.ragCollections.toArray();
  const docs = await localDb.ragDocuments.toArray();
  const chunks = await localDb.ragChunks.toArray();
  return {
    collections: cols
      .map((c) => ({
        ...c,
        docCount: docs.filter((d) => d.collectionId === c.id).length,
        chunkCount: chunks.filter((k) => k.collectionId === c.id).length,
      }))
      .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''))),
    backend: 'indexeddb',
  };
}

export async function createCollection({ name, description = '', embeddingModel = null }, { preferLocal = false } = {}) {
  if (!preferLocal) {
    try {
      const created = await apiJson('/api/rag/collections', {
        method: 'POST',
        body: JSON.stringify({ name, description, embeddingModel }),
      });
      await localDb.ragCollections.put(created).catch(() => undefined);
      return created;
    } catch {
      // Fall back locally.
    }
  }
  const now = new Date().toISOString();
  const col = {
    id: `col-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: String(name).trim().slice(0, 80),
    description: String(description).slice(0, 240),
    embeddingModel,
    createdAt: now,
    updatedAt: now,
    docCount: 0,
    chunkCount: 0,
  };
  await localDb.ragCollections.put(col);
  return col;
}

export async function renameCollection(id, name, { preferLocal = false } = {}) {
  const existing = await localDb.ragCollections.get(id).catch(() => null);
  if (existing) {
    await localDb.ragCollections
      .put({ ...existing, name, updatedAt: new Date().toISOString() })
      .catch(() => undefined);
  }
  if (!preferLocal) {
    try {
      return await apiJson(`/api/rag/collections/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ name }),
      });
    } catch {
      return existing ? { ...existing, name } : null;
    }
  }
  return existing ? { ...existing, name } : null;
}

export async function deleteCollection(id, { preferLocal = false } = {}) {
  await localDb.ragCollections.delete(id).catch(() => undefined);
  const docs = await localDb.ragDocuments.where('collectionId').equals(id).toArray();
  for (const d of docs) await localDb.ragDocuments.delete(d.id).catch(() => undefined);
  const chunks = await localDb.ragChunks.where('collectionId').equals(id).toArray();
  for (const k of chunks) await localDb.ragChunks.delete(k.chunkId).catch(() => undefined);

  if (!preferLocal) {
    await apiJson(`/api/rag/collections/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => undefined);
  }
}

export async function listDocuments(collectionId, { preferLocal = false } = {}) {
  if (!preferLocal) {
    try {
      const data = await apiJson(`/api/rag/collections/${encodeURIComponent(collectionId)}/documents`);
      return data.documents || [];
    } catch {
      // Fall back locally.
    }
  }
  return localDb.ragDocuments.where('collectionId').equals(collectionId).toArray();
}

export async function deleteDocument(docId, { preferLocal = false } = {}) {
  await localDb.ragDocuments.delete(docId).catch(() => undefined);
  const chunks = await localDb.ragChunks.where('docId').equals(docId).toArray();
  for (const k of chunks) await localDb.ragChunks.delete(k.chunkId).catch(() => undefined);
  if (!preferLocal) {
    await apiJson(`/api/rag/documents/${encodeURIComponent(docId)}`, { method: 'DELETE' }).catch(() => undefined);
  }
}

/**
 * Extract, chunk, optionally embed (respecting batch size & cancellation), and store a file into a collection.
 */
export async function indexFileIntoCollection({
  file,
  collectionId,
  chunkSize = 800,
  chunkOverlap = 150,
  embeddingModel = null,
  batchSize = 8,
  preferLocal = false,
  signal,
  onProgress,
}) {
  onProgress?.({ stage: 'extracting', progress: 0.1, text: `Extracting text from ${file.name}…` });
  const { ext, pages } = await extractTextPagesFromFile(file);
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');

  const chunks = chunkTextPages(pages, { chunkSize, chunkOverlap });
  if (!chunks.length) {
    throw new Error(
      `No selectable text found in "${file.name}". If it is a scanned PDF, OCR support arrives in Phase 11.`,
    );
  }

  let effectiveEmbeddingModel = null;
  const embeddedChunks = chunks.map((c) => ({ ...c, embedding: null }));

  if (embeddingModel && !preferLocal) {
    const safeBatch = Math.max(1, Math.min(32, Number(batchSize) || 8));
    for (let i = 0; i < chunks.length; i += safeBatch) {
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      const slice = chunks.slice(i, i + safeBatch);
      onProgress?.({
        stage: 'embedding',
        progress: 0.2 + 0.65 * (i / chunks.length),
        text: `Embedding chunks ${i + 1}–${Math.min(i + safeBatch, chunks.length)} of ${chunks.length}…`,
      });
      const vectors = await embedTextsWithOllama(
        slice.map((c) => c.content),
        embeddingModel,
        { signal },
      );
      vectors.forEach((vec, idx) => {
        embeddedChunks[i + idx].embedding = vec;
      });
    }
    effectiveEmbeddingModel = embeddingModel;
  }

  onProgress?.({ stage: 'saving', progress: 0.9, text: 'Saving indexed chunks locally…' });

  const localDoc = {
    id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    collectionId,
    filename: file.name,
    fileType: ext,
    sizeBytes: file.size || 0,
    chunkCount: embeddedChunks.length,
    embeddingModel: effectiveEmbeddingModel,
    createdAt: new Date().toISOString(),
  };

  if (!preferLocal) {
    try {
      const saved = await apiJson(`/api/rag/collections/${encodeURIComponent(collectionId)}/documents`, {
        method: 'POST',
        body: JSON.stringify({
          filename: file.name,
          fileType: ext,
          sizeBytes: file.size || 0,
          embeddingModel: effectiveEmbeddingModel,
          chunks: embeddedChunks,
        }),
      });
      onProgress?.({ stage: 'done', progress: 1, text: `Indexed ${embeddedChunks.length} chunks.` });
      return saved;
    } catch {
      // Fall through to IndexedDB storage.
    }
  }

  await localDb.ragDocuments.put(localDoc);
  await localDb.ragChunks.bulkPut(
    embeddedChunks.map((c, idx) => ({
      chunkId: `${localDoc.id}-c${idx}`,
      docId: localDoc.id,
      collectionId,
      filename: file.name,
      page: c.page,
      chunkIndex: c.chunkIndex,
      content: c.content,
      embedding: c.embedding,
    })),
  );

  onProgress?.({ stage: 'done', progress: 1, text: `Indexed ${embeddedChunks.length} chunks (IndexedDB).` });
  return localDoc;
}

export async function queryCollections({
  collectionIds = [],
  queryText = '',
  embeddingModel = null,
  topK = 4,
  preferLocal = false,
  signal,
}) {
  if (!collectionIds.length || !queryText.trim()) return [];

  let queryEmbedding = null;
  if (embeddingModel && !preferLocal) {
    try {
      const vecs = await embedTextsWithOllama([queryText], embeddingModel, { signal });
      queryEmbedding = vecs?.[0] || null;
    } catch {
      // If embedding model is unreachable, fall back explicitly to keyword scoring.
      queryEmbedding = null;
    }
  }

  if (!preferLocal) {
    try {
      const data = await apiJson('/api/rag/query', {
        method: 'POST',
        signal,
        body: JSON.stringify({
          collectionIds,
          queryEmbedding,
          queryText,
          topK,
          minScore: queryEmbedding ? 0.25 : 0.25,
        }),
      });
      return data.citations || [];
    } catch {
      // Fall back to Dexie IndexedDB.
    }
  }

  const allChunks = await localDb.ragChunks.where('collectionId').anyOf(collectionIds).toArray();
  return rankChunks(allChunks, {
    queryEmbedding,
    queryText,
    topK,
    minScore: 0.25,
  });
}
