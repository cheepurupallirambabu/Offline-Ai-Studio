import { getDb } from './db.js';
import { rankChunks } from '../../shared/ragUtils.js';

let initialized = false;

function ensureRagSchema() {
  const db = getDb();
  if (initialized) return db;
  db.exec(`
    CREATE TABLE IF NOT EXISTS rag_collections (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      embedding_model TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS rag_documents (
      id TEXT PRIMARY KEY,
      collection_id TEXT NOT NULL,
      filename TEXT NOT NULL,
      file_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL DEFAULT 0,
      chunk_count INTEGER NOT NULL DEFAULT 0,
      embedding_model TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (collection_id) REFERENCES rag_collections(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS rag_chunks (
      id TEXT PRIMARY KEY,
      doc_id TEXT NOT NULL,
      collection_id TEXT NOT NULL,
      filename TEXT NOT NULL,
      page INTEGER NOT NULL DEFAULT 1,
      chunk_index INTEGER NOT NULL DEFAULT 0,
      content TEXT NOT NULL,
      embedding_blob BLOB,
      FOREIGN KEY (doc_id) REFERENCES rag_documents(id) ON DELETE CASCADE,
      FOREIGN KEY (collection_id) REFERENCES rag_collections(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_rag_chunks_collection ON rag_chunks(collection_id);
  `);
  initialized = true;
  return db;
}

function toBlob(vec) {
  if (!Array.isArray(vec) || !vec.length) return null;
  const f32 = new Float32Array(vec);
  return Buffer.from(f32.buffer, f32.byteOffset, f32.byteLength);
}

function fromBlob(blob) {
  if (!blob) return null;
  const buf = Buffer.from(blob);
  const view = new Float32Array(buf.buffer, buf.byteOffset, Math.floor(buf.byteLength / 4));
  return Array.from(view);
}

export function listRagCollections() {
  const db = ensureRagSchema();
  return db
    .prepare(
      `SELECT c.*,
        (SELECT COUNT(*) FROM rag_documents d WHERE d.collection_id = c.id) AS doc_count,
        (SELECT COUNT(*) FROM rag_chunks k WHERE k.collection_id = c.id) AS chunk_count
       FROM rag_collections c
       ORDER BY c.updated_at DESC`,
    )
    .all()
    .map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      embeddingModel: r.embedding_model || null,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      docCount: Number(r.doc_count || 0),
      chunkCount: Number(r.chunk_count || 0),
    }));
}

export function createRagCollection({ id, name, description = '', embeddingModel = null }) {
  const db = ensureRagSchema();
  const now = new Date().toISOString();
  const colId = id || `col-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  db.prepare(
    `INSERT INTO rag_collections (id, name, description, embedding_model, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(colId, String(name).trim().slice(0, 80), String(description || '').slice(0, 240), embeddingModel, now, now);
  return listRagCollections().find((c) => c.id === colId);
}

export function updateRagCollection(id, { name, description }) {
  const db = ensureRagSchema();
  const existing = db.prepare('SELECT * FROM rag_collections WHERE id = ?').get(id);
  if (!existing) return null;
  const now = new Date().toISOString();
  db.prepare(
    'UPDATE rag_collections SET name = ?, description = ?, updated_at = ? WHERE id = ?',
  ).run(
    name !== undefined ? String(name).trim().slice(0, 80) || existing.name : existing.name,
    description !== undefined ? String(description).slice(0, 240) : existing.description,
    now,
    id,
  );
  return listRagCollections().find((c) => c.id === id);
}

export function deleteRagCollection(id) {
  const db = ensureRagSchema();
  const res = db.prepare('DELETE FROM rag_collections WHERE id = ?').run(id);
  return { deleted: res.changes > 0, id };
}

export function listRagDocuments(collectionId) {
  const db = ensureRagSchema();
  return db
    .prepare('SELECT * FROM rag_documents WHERE collection_id = ? ORDER BY created_at DESC')
    .all(collectionId)
    .map((r) => ({
      id: r.id,
      collectionId: r.collection_id,
      filename: r.filename,
      fileType: r.file_type,
      sizeBytes: Number(r.size_bytes || 0),
      chunkCount: Number(r.chunk_count || 0),
      embeddingModel: r.embedding_model || null,
      createdAt: r.created_at,
    }));
}

export function addRagDocument({
  collectionId,
  filename,
  fileType,
  sizeBytes = 0,
  embeddingModel = null,
  chunks = [],
}) {
  const db = ensureRagSchema();
  const col = db.prepare('SELECT id FROM rag_collections WHERE id = ?').get(collectionId);
  if (!col) throw new Error('Collection not found.');

  const docId = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const now = new Date().toISOString();

  db.exec('BEGIN');
  try {
    db.prepare(
      `INSERT INTO rag_documents (id, collection_id, filename, file_type, size_bytes, chunk_count, embedding_model, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(docId, collectionId, String(filename).slice(0, 160), String(fileType).slice(0, 20), sizeBytes, chunks.length, embeddingModel, now);

    const insertChunk = db.prepare(
      `INSERT INTO rag_chunks (id, doc_id, collection_id, filename, page, chunk_index, content, embedding_blob)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    chunks.forEach((chunk, i) => {
      const chunkId = `${docId}-c${i}`;
      insertChunk.run(
        chunkId,
        docId,
        collectionId,
        String(filename).slice(0, 160),
        Number(chunk.page || 1),
        Number(chunk.chunkIndex ?? i),
        String(chunk.content || ''),
        toBlob(chunk.embedding),
      );
    });

    db.prepare('UPDATE rag_collections SET updated_at = ?, embedding_model = COALESCE(?, embedding_model) WHERE id = ?').run(
      now,
      embeddingModel,
      collectionId,
    );
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return { id: docId, collectionId, filename, fileType, sizeBytes, chunkCount: chunks.length, embeddingModel, createdAt: now };
}

export function deleteRagDocument(docId) {
  const db = ensureRagSchema();
  const res = db.prepare('DELETE FROM rag_documents WHERE id = ?').run(docId);
  return { deleted: res.changes > 0, id: docId };
}

export function queryRagChunks({ collectionIds = [], queryEmbedding = null, queryText = '', topK = 4, minScore = 0.2 }) {
  const db = ensureRagSchema();
  if (!Array.isArray(collectionIds) || collectionIds.length === 0) return [];

  const placeholders = collectionIds.map(() => '?').join(',');
  const rows = db
    .prepare(`SELECT * FROM rag_chunks WHERE collection_id IN (${placeholders})`)
    .all(...collectionIds);

  const chunks = rows.map((r) => ({
    chunkId: r.id,
    docId: r.doc_id,
    collectionId: r.collection_id,
    filename: r.filename,
    page: r.page,
    chunkIndex: r.chunk_index,
    content: r.content,
    embedding: fromBlob(r.embedding_blob),
  }));

  const effectiveMin = Array.isArray(queryEmbedding) && queryEmbedding.length ? minScore : 0.25;
  return rankChunks(chunks, { queryEmbedding, queryText, topK, minScore: effectiveMin });
}
