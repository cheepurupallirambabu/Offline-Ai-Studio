import { MongoClient } from 'mongodb';
import { rankChunks } from '../../shared/ragUtils.js';

let clientInstance = null;
let dbInstance = null;
let indexesReady = false;

export function redactMongoUri(uri = '') {
  return String(uri || '').replace(/(\/\/[^:/?#]+:)[^@/?#]*(@)/, '$1***$2');
}

function escapeRegExp(text = '') {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getDbName() {
  return (process.env.MONGODB_DB_NAME || 'offline_ai_studio').trim() || 'offline_ai_studio';
}

function stripMongoId(doc) {
  if (!doc) return null;
  const copy = { ...doc };
  delete copy._id;
  return copy;
}

function toConversationSummary(doc) {
  const messages = Array.isArray(doc.messages) ? doc.messages : [];
  return {
    id: doc.id,
    title: doc.title,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    modelId: doc.modelId || null,
    deviceType: doc.deviceType || null,
    personaId: doc.personaId || 'general',
    tags: Array.isArray(doc.tags) ? doc.tags : [],
    folder: doc.folder || '',
    pinned: Boolean(doc.pinned),
    favorite: Boolean(doc.favorite),
    messageCount: messages.length,
  };
}

export async function connectMongoDb() {
  if (dbInstance) return dbInstance;
  const uri = (process.env.MONGODB_URI || '').trim();
  if (!uri) {
    throw new Error('MONGODB_URI is not configured.');
  }

  const client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 5000,
    connectTimeoutMS: 5000,
  });

  try {
    await client.connect();
    const db = client.db(getDbName());
    await db.command({ ping: 1 });
    clientInstance = client;
    dbInstance = db;

    if (!indexesReady) {
      await Promise.all([
        db.collection('conversations').createIndex({ id: 1 }, { unique: true }),
        db.collection('conversations').createIndex({ pinned: -1, updatedAt: -1 }),
        db.collection('rag_collections').createIndex({ id: 1 }, { unique: true }),
        db.collection('rag_collections').createIndex({ updatedAt: -1 }),
        db.collection('rag_documents').createIndex({ id: 1 }, { unique: true }),
        db.collection('rag_documents').createIndex({ collectionId: 1, createdAt: -1 }),
        db.collection('rag_chunks').createIndex({ id: 1 }, { unique: true }),
        db.collection('rag_chunks').createIndex({ collectionId: 1 }),
        db.collection('rag_chunks').createIndex({ docId: 1 }),
        db.collection('settings').createIndex({ key: 1 }, { unique: true }),
      ]);
      indexesReady = true;
    }

    return db;
  } catch (err) {
    await client.close().catch(() => undefined);
    clientInstance = null;
    dbInstance = null;
    throw err;
  }
}

export function isMongoConnected() {
  return Boolean(dbInstance);
}

export function getMongoMeta() {
  return {
    dbName: getDbName(),
    hostHint: redactMongoUri(process.env.MONGODB_URI || '').split('?')[0],
  };
}

export async function closeMongoDb() {
  if (clientInstance) {
    await clientInstance.close().catch(() => undefined);
    clientInstance = null;
    dbInstance = null;
    indexesReady = false;
  }
}

function requireDb() {
  if (!dbInstance) throw new Error('MongoDB is not connected.');
  return dbInstance;
}

// ---------------------------------------------------------------------------
// Conversations
// ---------------------------------------------------------------------------

export async function listConversations({
  q = '',
  folder = '',
  tag = '',
  pinned = false,
  favorite = false,
} = {}) {
  const db = requireDb();
  const filter = {};
  if (folder) filter.folder = folder;
  if (tag) filter.tags = tag;
  if (pinned) filter.pinned = true;
  if (favorite) filter.favorite = true;

  const trimmed = String(q || '').trim();
  if (trimmed) {
    const tokens = trimmed.split(/\s+/).filter(Boolean).slice(0, 8);
    if (tokens.length) {
      filter.$and = tokens.map((tok) => {
        const re = new RegExp(escapeRegExp(tok), 'i');
        return { $or: [{ title: re }, { tags: re }, { 'messages.content': re }] };
      });
    }
  }

  const docs = await db
    .collection('conversations')
    .find(filter)
    .sort({ pinned: -1, updatedAt: -1 })
    .toArray();

  return docs.map(toConversationSummary);
}

export async function getConversation(id) {
  const db = requireDb();
  const doc = await db.collection('conversations').findOne({ id });
  if (!doc) return null;
  const clean = stripMongoId(doc);
  return {
    ...toConversationSummary(clean),
    messages: Array.isArray(clean.messages) ? clean.messages : [],
  };
}

export async function upsertConversation(conv) {
  const db = requireDb();
  const now = new Date().toISOString();
  const tags = Array.isArray(conv.tags)
    ? [...new Set(conv.tags.map((t) => String(t).trim()).filter(Boolean))].slice(0, 20)
    : [];
  const rawMessages = Array.isArray(conv.messages) ? conv.messages : [];
  const messages = rawMessages
    .filter((msg) => msg && typeof msg.id === 'string' && typeof msg.content === 'string')
    .map((msg) => ({
      id: msg.id,
      role: msg.role === 'assistant' || msg.role === 'system' ? msg.role : 'user',
      content: msg.content,
      ...(msg.modelId ? { modelId: msg.modelId } : {}),
      ...(msg.personaId ? { personaId: msg.personaId } : {}),
      createdAt: msg.createdAt || now,
      edited: Boolean(msg.edited),
      stopped: Boolean(msg.stopped),
      ...(typeof msg.durationMs === 'number' ? { durationMs: Math.round(msg.durationMs) } : {}),
      ...(msg.error ? { error: String(msg.error) } : {}),
    }));

  const doc = {
    id: conv.id,
    title: String(conv.title || 'New chat').slice(0, 140),
    createdAt: conv.createdAt || now,
    updatedAt: conv.updatedAt || now,
    modelId: conv.modelId || null,
    deviceType: conv.deviceType || null,
    personaId: conv.personaId || 'general',
    tags,
    folder: String(conv.folder || '').trim().slice(0, 60),
    pinned: Boolean(conv.pinned),
    favorite: Boolean(conv.favorite),
    messages,
  };

  await db.collection('conversations').replaceOne({ id: doc.id }, doc, { upsert: true });
  return {
    ...toConversationSummary(doc),
    messages: doc.messages,
  };
}

export async function updateConversationMeta(id, patch = {}) {
  const existing = await getConversation(id);
  if (!existing) return null;

  return upsertConversation({
    ...existing,
    ...(patch.title !== undefined ? { title: String(patch.title).trim().slice(0, 140) || existing.title } : {}),
    ...(patch.folder !== undefined ? { folder: String(patch.folder).trim().slice(0, 60) } : {}),
    ...(patch.tags !== undefined ? { tags: Array.isArray(patch.tags) ? patch.tags : existing.tags } : {}),
    ...(patch.pinned !== undefined ? { pinned: Boolean(patch.pinned) } : {}),
    ...(patch.favorite !== undefined ? { favorite: Boolean(patch.favorite) } : {}),
    ...(patch.personaId !== undefined ? { personaId: String(patch.personaId) } : {}),
    ...(patch.modelId !== undefined ? { modelId: patch.modelId } : {}),
    updatedAt: new Date().toISOString(),
  });
}

export async function deleteConversation(id) {
  const db = requireDb();
  const res = await db.collection('conversations').deleteOne({ id });
  return { deleted: res.deletedCount > 0, id };
}

export async function purgeOlderThanDays(maxAgeDays) {
  const days = Number(maxAgeDays);
  if (!Number.isFinite(days) || days <= 0) return { deletedCount: 0 };
  const cutoffIso = new Date(Date.now() - days * 86400000).toISOString();
  const db = requireDb();
  const res = await db.collection('conversations').deleteMany({
    pinned: { $ne: true },
    updatedAt: { $lt: cutoffIso },
  });
  return { deletedCount: res.deletedCount || 0, cutoffIso };
}

export async function exportAllConversations() {
  const db = requireDb();
  const docs = await db.collection('conversations').find({}).sort({ pinned: -1, updatedAt: -1 }).toArray();
  return docs.map((d) => {
    const clean = stripMongoId(d);
    return {
      ...toConversationSummary(clean),
      messages: Array.isArray(clean.messages) ? clean.messages : [],
    };
  });
}

export async function importConversations(conversations = [], mode = 'merge') {
  const db = requireDb();
  if (mode === 'replace') {
    await db.collection('conversations').deleteMany({});
  }
  let imported = 0;
  for (const conv of conversations) {
    if (!conv || typeof conv.id !== 'string' || !conv.id.trim()) continue;
    await upsertConversation(conv);
    imported++;
  }
  return { imported, mode };
}

// ---------------------------------------------------------------------------
// RAG (Knowledge Base)
// ---------------------------------------------------------------------------

export async function listRagCollections() {
  const db = requireDb();
  const cols = await db.collection('rag_collections').find({}).sort({ updatedAt: -1 }).toArray();
  const results = await Promise.all(
    cols.map(async (c) => {
      const [docCount, chunkCount] = await Promise.all([
        db.collection('rag_documents').countDocuments({ collectionId: c.id }),
        db.collection('rag_chunks').countDocuments({ collectionId: c.id }),
      ]);
      return {
        id: c.id,
        name: c.name,
        description: c.description || '',
        embeddingModel: c.embeddingModel || null,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
        docCount,
        chunkCount,
      };
    }),
  );
  return results;
}

export async function createRagCollection({ id, name, description = '', embeddingModel = null }) {
  const db = requireDb();
  const now = new Date().toISOString();
  const colId = id || `col-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const doc = {
    id: colId,
    name: String(name).trim().slice(0, 80),
    description: String(description || '').slice(0, 240),
    embeddingModel: embeddingModel || null,
    createdAt: now,
    updatedAt: now,
  };
  await db.collection('rag_collections').insertOne(doc);
  return { ...stripMongoId(doc), docCount: 0, chunkCount: 0 };
}

export async function updateRagCollection(id, { name, description }) {
  const db = requireDb();
  const existing = await db.collection('rag_collections').findOne({ id });
  if (!existing) return null;
  const now = new Date().toISOString();
  await db.collection('rag_collections').updateOne(
    { id },
    {
      $set: {
        name: name !== undefined ? String(name).trim().slice(0, 80) || existing.name : existing.name,
        description: description !== undefined ? String(description).slice(0, 240) : existing.description || '',
        updatedAt: now,
      },
    },
  );
  const cols = await listRagCollections();
  return cols.find((c) => c.id === id) || null;
}

export async function deleteRagCollection(id) {
  const db = requireDb();
  const [res] = await Promise.all([
    db.collection('rag_collections').deleteOne({ id }),
    db.collection('rag_documents').deleteMany({ collectionId: id }),
    db.collection('rag_chunks').deleteMany({ collectionId: id }),
  ]);
  return { deleted: res.deletedCount > 0, id };
}

export async function listRagDocuments(collectionId) {
  const db = requireDb();
  const docs = await db
    .collection('rag_documents')
    .find({ collectionId })
    .sort({ createdAt: -1 })
    .toArray();
  return docs.map((d) => ({
    id: d.id,
    collectionId: d.collectionId,
    filename: d.filename,
    fileType: d.fileType,
    sizeBytes: Number(d.sizeBytes || 0),
    chunkCount: Number(d.chunkCount || 0),
    embeddingModel: d.embeddingModel || null,
    createdAt: d.createdAt,
  }));
}

export async function addRagDocument({
  collectionId,
  filename,
  fileType,
  sizeBytes = 0,
  embeddingModel = null,
  chunks = [],
}) {
  const db = requireDb();
  const col = await db.collection('rag_collections').findOne({ id: collectionId });
  if (!col) throw new Error('Collection not found.');

  const docId = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const now = new Date().toISOString();
  const safeName = String(filename).slice(0, 160);
  const safeType = String(fileType).slice(0, 20);

  const docRecord = {
    id: docId,
    collectionId,
    filename: safeName,
    fileType: safeType,
    sizeBytes: Number(sizeBytes || 0),
    chunkCount: chunks.length,
    embeddingModel: embeddingModel || null,
    createdAt: now,
  };

  await db.collection('rag_documents').insertOne(docRecord);

  if (chunks.length > 0) {
    const chunkDocs = chunks.map((chunk, i) => ({
      id: `${docId}-c${i}`,
      docId,
      collectionId,
      filename: safeName,
      page: Number(chunk.page || 1),
      chunkIndex: Number(chunk.chunkIndex ?? i),
      content: String(chunk.content || ''),
      embedding: Array.isArray(chunk.embedding) && chunk.embedding.length ? chunk.embedding : null,
    }));
    await db.collection('rag_chunks').insertMany(chunkDocs);
  }

  await db.collection('rag_collections').updateOne(
    { id: collectionId },
    {
      $set: {
        updatedAt: now,
        ...(embeddingModel ? { embeddingModel } : {}),
      },
    },
  );

  return stripMongoId(docRecord);
}

export async function deleteRagDocument(docId) {
  const db = requireDb();
  const [res] = await Promise.all([
    db.collection('rag_documents').deleteOne({ id: docId }),
    db.collection('rag_chunks').deleteMany({ docId }),
  ]);
  return { deleted: res.deletedCount > 0, id: docId };
}

export async function queryRagChunks({
  collectionIds = [],
  queryEmbedding = null,
  queryText = '',
  topK = 4,
  minScore = 0.2,
}) {
  const db = requireDb();
  if (!Array.isArray(collectionIds) || collectionIds.length === 0) return [];

  const rows = await db
    .collection('rag_chunks')
    .find({ collectionId: { $in: collectionIds } })
    .toArray();

  const chunks = rows.map((r) => ({
    chunkId: r.id,
    docId: r.docId,
    collectionId: r.collectionId,
    filename: r.filename,
    page: r.page,
    chunkIndex: r.chunkIndex,
    content: r.content,
    embedding: Array.isArray(r.embedding) ? r.embedding : null,
  }));

  const effectiveMin = Array.isArray(queryEmbedding) && queryEmbedding.length ? minScore : 0.25;
  return rankChunks(chunks, { queryEmbedding, queryText, topK, minScore: effectiveMin });
}

// ---------------------------------------------------------------------------
// Privacy Summary & Wipe
// ---------------------------------------------------------------------------

export async function getPrivacySummary() {
  const db = requireDb();
  const [conversations, convAgg, ragCollections, ragDocuments, ragChunks] = await Promise.all([
    db.collection('conversations').countDocuments({}),
    db
      .collection('conversations')
      .aggregate([{ $project: { count: { $size: { $ifNull: ['$messages', []] } } } }, { $group: { _id: null, total: { $sum: '$count' } } }])
      .toArray(),
    db.collection('rag_collections').countDocuments({}),
    db.collection('rag_documents').countDocuments({}),
    db.collection('rag_chunks').countDocuments({}),
  ]);

  return {
    conversations,
    messages: Number(convAgg[0]?.total || 0),
    ragCollections,
    ragDocuments,
    ragChunks,
  };
}

export async function wipeAllData() {
  const db = requireDb();
  await Promise.all([
    db.collection('conversations').deleteMany({}),
    db.collection('rag_chunks').deleteMany({}),
    db.collection('rag_documents').deleteMany({}),
    db.collection('rag_collections').deleteMany({}),
    db.collection('settings').deleteMany({}),
  ]);
  return { wiped: true };
}
