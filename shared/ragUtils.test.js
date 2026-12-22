import { describe, expect, it } from 'vitest';
import {
  buildRagPrompt,
  chunkTextPages,
  cosineSimilarity,
  NOT_FOUND_MESSAGE,
  rankChunks,
  validateRagFile,
} from './ragUtils.js';

describe('ragUtils', () => {
  it('validates allowed file types and size limits', () => {
    expect(validateRagFile({ name: 'report.pdf', size: 1000 }).valid).toBe(true);
    expect(validateRagFile({ name: 'notes.docx', size: 500 }).valid).toBe(true);
    expect(validateRagFile({ name: 'data.csv', size: 500 }).valid).toBe(true);
    expect(validateRagFile({ name: 'malware.exe', size: 500 }).valid).toBe(false);
    expect(validateRagFile({ name: 'huge.pdf', size: 30 * 1024 * 1024 }).valid).toBe(false);
  });

  it('chunks pages with overlap and preserves page numbers', () => {
    const chunks = chunkTextPages(
      [
        { page: 1, text: 'Alpha '.repeat(120) },
        { page: 2, text: 'Beta '.repeat(40) },
      ],
      { chunkSize: 300, chunkOverlap: 60 },
    );
    expect(chunks.length).toBeGreaterThanOrEqual(3);
    expect(chunks[0].page).toBe(1);
    expect(chunks[chunks.length - 1].page).toBe(2);
  });

  it('computes cosine similarity and ranks top-K vector chunks', () => {
    expect(cosineSimilarity([1, 0], [1, 0])).toBeCloseTo(1, 5);
    expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0, 5);

    const ranked = rankChunks(
      [
        { id: 'c1', filename: 'a.pdf', page: 1, content: 'apple pie', embedding: [1, 0] },
        { id: 'c2', filename: 'b.pdf', page: 3, content: 'quantum physics', embedding: [0, 1] },
      ],
      { queryEmbedding: [0.95, 0.05], topK: 1, minScore: 0.3 },
    );
    expect(ranked).toHaveLength(1);
    expect(ranked[0].id).toBe('c1');
    expect(ranked[0].mode).toBe('vector');
  });

  it('builds grounded prompts instructing not-found when no passages match', () => {
    const emptyPrompt = buildRagPrompt('What is the CEO salary?', []);
    expect(emptyPrompt).toContain(NOT_FOUND_MESSAGE);

    const citedPrompt = buildRagPrompt('What port is used?', [
      { filename: 'setup.md', page: 1, content: 'Server runs on port 3001.' },
    ]);
    expect(citedPrompt).toContain('[1] Source: setup.md (Page 1)');
    expect(citedPrompt).toContain(NOT_FOUND_MESSAGE);
  });
});
