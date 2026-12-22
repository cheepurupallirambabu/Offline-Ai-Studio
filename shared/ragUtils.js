export const ALLOWED_RAG_EXTENSIONS = ['.pdf', '.docx', '.txt', '.md', '.csv'];
export const MAX_RAG_FILE_BYTES = 20 * 1024 * 1024; // 20 MB

export function validateRagFile(file) {
  if (!file || typeof file.name !== 'string') {
    return { valid: false, error: 'Invalid file object.' };
  }
  const lower = file.name.toLowerCase();
  const ext = ALLOWED_RAG_EXTENSIONS.find((e) => lower.endsWith(e));
  if (!ext) {
    return {
      valid: false,
      error: `Unsupported file type. Allowed: ${ALLOWED_RAG_EXTENSIONS.join(', ')}.`,
    };
  }
  if (typeof file.size === 'number' && file.size > MAX_RAG_FILE_BYTES) {
    return {
      valid: false,
      error: `File "${file.name}" exceeds the 20 MB limit.`,
    };
  }
  if (file.size === 0) {
    return { valid: false, error: `File "${file.name}" is empty.` };
  }
  return { valid: true, ext: ext.slice(1) };
}

/**
 * Split extracted pages ([{ page, text }]) into overlapping text chunks while preserving page numbers.
 */
export function chunkTextPages(pages = [], { chunkSize = 800, chunkOverlap = 150 } = {}) {
  const safeSize = Math.max(150, Math.min(4000, Number(chunkSize) || 800));
  const safeOverlap = Math.max(0, Math.min(Math.floor(safeSize / 2), Number(chunkOverlap) || 150));
  const step = Math.max(50, safeSize - safeOverlap);

  const chunks = [];
  let index = 0;

  for (const pageObj of pages) {
    const pageNum = pageObj?.page ?? 1;
    const text = String(pageObj?.text || '').replace(/\s+/g, ' ').trim();
    if (!text) continue;

    for (let start = 0; start < text.length; start += step) {
      const slice = text.slice(start, start + safeSize).trim();
      if (slice.length >= 20 || text.length < 20) {
        chunks.push({
          chunkIndex: index++,
          page: pageNum,
          content: slice,
        });
      }
      if (start + safeSize >= text.length) break;
    }
  }

  return chunks;
}

export function cosineSimilarity(a, b) {
  if (!a || !b || !a.length || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    const va = a[i];
    const vb = b[i];
    dot += va * vb;
    normA += va * va;
    normB += vb * vb;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function lexicalMatchScore(query, text) {
  const terms = String(query || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2);
  if (!terms.length) return 0;
  const hay = String(text || '').toLowerCase();
  let hits = 0;
  for (const term of terms) {
    if (hay.includes(term)) hits++;
  }
  return hits / terms.length;
}

export function rankChunks(chunks = [], { queryEmbedding = null, queryText = '', topK = 4, minScore = 0.2 } = {}) {
  const scored = chunks
    .map((chunk) => {
      const hasVec = Array.isArray(queryEmbedding) && chunk.embedding?.length === queryEmbedding.length;
      const score = hasVec
        ? cosineSimilarity(queryEmbedding, chunk.embedding)
        : lexicalMatchScore(queryText, chunk.content);
      return {
        ...chunk,
        score: Number(score.toFixed(4)),
        mode: hasVec ? 'vector' : 'keyword',
      };
    })
    .filter((item) => item.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  return scored.map((item) => {
    const rest = { ...item };
    delete rest.embedding;
    return {
      ...rest,
      snippet: rest.content.length > 220 ? `${rest.content.slice(0, 220)}…` : rest.content,
    };
  });
}

export const NOT_FOUND_MESSAGE =
  'I could not find this information in the attached documents.';

export function buildRagPrompt(question, citations = []) {
  if (!citations.length) {
    return [
      'A Knowledge Base collection is attached to this conversation, but NO relevant passages were found for the question below.',
      `Respond clearly with: "${NOT_FOUND_MESSAGE}"`,
      'Do not fabricate or guess facts.',
      '',
      `Question: ${question}`,
    ].join('\n');
  }

  const contextBlock = citations
    .map(
      (c, idx) =>
        `[${idx + 1}] Source: ${c.filename} (Page ${c.page})\n${c.content}`,
    )
    .join('\n\n');

  return [
    'Use ONLY the retrieved document passages below to answer the user question.',
    `Cite sources inline like [1], [2]. If the answer is not explicitly supported by the passages, say: "${NOT_FOUND_MESSAGE}" and do not invent information.`,
    '',
    'RETRIEVED PASSAGES:',
    contextBlock,
    '',
    `QUESTION: ${question}`,
  ].join('\n');
}
