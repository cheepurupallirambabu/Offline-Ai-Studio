import * as sqliteDb from './db.js';
import * as sqliteRag from './ragDb.js';
import * as mongoDb from './mongoDb.js';

let activeBackend = 'sqlite';
let statusNote = 'Using local SQLite (MONGODB_URI not configured).';

export async function initDatabase() {
  const uri = (process.env.MONGODB_URI || '').trim();
  if (!uri) {
    activeBackend = 'sqlite';
    statusNote = 'Using local SQLite (MONGODB_URI not configured).';
    sqliteDb.getDb();
    return getDatabaseStatus();
  }

  try {
    await mongoDb.connectMongoDb();
    activeBackend = 'mongodb';
    const meta = mongoDb.getMongoMeta();
    statusNote = `Connected to MongoDB Atlas database "${meta.dbName}".`;
    console.log(`[db] Connected to MongoDB Atlas (${meta.hostHint}, db: ${meta.dbName})`);
  } catch (err) {
    activeBackend = 'sqlite';
    const reason = err?.message
      ? mongoDb.redactMongoUri(String(err.message)).slice(0, 180)
      : 'connection failed';
    statusNote = `MongoDB Atlas unavailable (${reason}); falling back to local SQLite.`;
    console.warn(`[db] WARNING: ${statusNote}`);
    sqliteDb.getDb();
  }

  return getDatabaseStatus();
}

export function getDatabaseStatus() {
  const base = {
    backend: activeBackend,
    note: statusNote,
  };
  if (activeBackend === 'mongodb') {
    return { ...base, ...mongoDb.getMongoMeta() };
  }
  return base;
}

function useMongo() {
  return activeBackend === 'mongodb' && mongoDb.isMongoConnected();
}

// Conversations
export async function listConversations(opts) {
  return useMongo() ? mongoDb.listConversations(opts) : sqliteDb.listConversations(opts);
}

export async function getConversation(id) {
  return useMongo() ? mongoDb.getConversation(id) : sqliteDb.getConversation(id);
}

export async function upsertConversation(conv) {
  return useMongo() ? mongoDb.upsertConversation(conv) : sqliteDb.upsertConversation(conv);
}

export async function updateConversationMeta(id, patch) {
  return useMongo() ? mongoDb.updateConversationMeta(id, patch) : sqliteDb.updateConversationMeta(id, patch);
}

export async function deleteConversation(id) {
  return useMongo() ? mongoDb.deleteConversation(id) : sqliteDb.deleteConversation(id);
}

export async function purgeOlderThanDays(maxAgeDays) {
  return useMongo() ? mongoDb.purgeOlderThanDays(maxAgeDays) : sqliteDb.purgeOlderThanDays(maxAgeDays);
}

export async function exportAllConversations() {
  return useMongo() ? mongoDb.exportAllConversations() : sqliteDb.exportAllConversations();
}

export async function importConversations(conversations, mode) {
  return useMongo() ? mongoDb.importConversations(conversations, mode) : sqliteDb.importConversations(conversations, mode);
}

// RAG
export async function listRagCollections() {
  return useMongo() ? mongoDb.listRagCollections() : sqliteRag.listRagCollections();
}

export async function createRagCollection(payload) {
  return useMongo() ? mongoDb.createRagCollection(payload) : sqliteRag.createRagCollection(payload);
}

export async function updateRagCollection(id, patch) {
  return useMongo() ? mongoDb.updateRagCollection(id, patch) : sqliteRag.updateRagCollection(id, patch);
}

export async function deleteRagCollection(id) {
  return useMongo() ? mongoDb.deleteRagCollection(id) : sqliteRag.deleteRagCollection(id);
}

export async function listRagDocuments(collectionId) {
  return useMongo() ? mongoDb.listRagDocuments(collectionId) : sqliteRag.listRagDocuments(collectionId);
}

export async function addRagDocument(payload) {
  return useMongo() ? mongoDb.addRagDocument(payload) : sqliteRag.addRagDocument(payload);
}

export async function deleteRagDocument(docId) {
  return useMongo() ? mongoDb.deleteRagDocument(docId) : sqliteRag.deleteRagDocument(docId);
}

export async function queryRagChunks(payload) {
  return useMongo() ? mongoDb.queryRagChunks(payload) : sqliteRag.queryRagChunks(payload);
}

// Privacy
export async function getPrivacySummary() {
  if (useMongo()) {
    return { database: 'mongodb', ...(await mongoDb.getPrivacySummary()) };
  }
  const db = sqliteDb.getDb();
  const countTable = (name) => {
    try {
      const row = db.prepare(`SELECT COUNT(*) AS c FROM ${name}`).get();
      return Number(row?.c || 0);
    } catch {
      return 0;
    }
  };
  return {
    database: 'sqlite',
    conversations: countTable('conversations'),
    messages: countTable('messages'),
    ragCollections: countTable('rag_collections'),
    ragDocuments: countTable('rag_documents'),
    ragChunks: countTable('rag_chunks'),
  };
}

export async function wipeAllData() {
  if (useMongo()) {
    await mongoDb.wipeAllData();
  }
  const db = sqliteDb.getDb();
  db.exec('BEGIN');
  try {
    const tables = [
      'messages',
      'conversations',
      'conversations_fts',
      'rag_chunks',
      'rag_documents',
      'rag_collections',
      'settings',
    ];
    for (const table of tables) {
      try {
        db.exec(`DELETE FROM ${table};`);
      } catch {
        // Table may not have been initialized yet.
      }
    }
    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore
    }
    throw err;
  }
  return { wiped: true, database: useMongo() ? 'mongodb' : 'sqlite' };
}
