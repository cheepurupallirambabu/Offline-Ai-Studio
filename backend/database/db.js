import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

let dbInstance = null;

function resolveDbPath() {
  const configured = process.env.SQLITE_DB_PATH || './data/offline-ai-studio.db';
  return path.resolve(process.cwd(), configured);
}

export function getDb() {
  if (dbInstance) return dbInstance;

  const dbPath = resolveDbPath();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      model_id TEXT,
      device_type TEXT,
      persona_id TEXT,
      tags_json TEXT NOT NULL DEFAULT '[]',
      folder TEXT NOT NULL DEFAULT '',
      pinned INTEGER NOT NULL DEFAULT 0,
      favorite INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      seq INTEGER NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      model_id TEXT,
      persona_id TEXT,
      created_at TEXT NOT NULL,
      edited INTEGER NOT NULL DEFAULT 0,
      stopped INTEGER NOT NULL DEFAULT 0,
      duration_ms INTEGER,
      error TEXT,
      FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_conversations_updated ON conversations(updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_messages_conv_seq ON messages(conversation_id, seq);

    CREATE VIRTUAL TABLE IF NOT EXISTS conversations_fts USING fts5(
      conversation_id UNINDEXED,
      title,
      body,
      tags
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  dbInstance = db;
  return db;
}

export function closeDbForTests() {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

function safeJsonParse(raw, fallback) {
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function toConversationSummary(row, messageCount = 0) {
  return {
    id: row.id,
    title: row.title,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    modelId: row.model_id || null,
    deviceType: row.device_type || null,
    personaId: row.persona_id || 'general',
    tags: safeJsonParse(row.tags_json, []),
    folder: row.folder || '',
    pinned: Boolean(row.pinned),
    favorite: Boolean(row.favorite),
    messageCount,
  };
}

function rowToMessage(row) {
  return {
    id: row.id,
    role: row.role,
    content: row.content,
    modelId: row.model_id || undefined,
    personaId: row.persona_id || undefined,
    createdAt: row.created_at,
    edited: Boolean(row.edited),
    stopped: Boolean(row.stopped),
    ...(row.duration_ms !== null && row.duration_ms !== undefined
      ? { durationMs: row.duration_ms }
      : {}),
    ...(row.error ? { error: row.error } : {}),
  };
}

function sanitizeFtsQuery(query) {
  const tokens = String(query || '')
    .trim()
    .split(/\s+/)
    .map((t) => t.replace(/[^\p{L}\p{N}_-]/gu, ''))
    .filter(Boolean);
  if (!tokens.length) return null;
  return tokens.map((t) => `"${t}"*`).join(' AND ');
}

function rebuildFtsForConversation(db, convId) {
  const conv = db.prepare('SELECT id, title, tags_json FROM conversations WHERE id = ?').get(convId);
  db.prepare('DELETE FROM conversations_fts WHERE conversation_id = ?').run(convId);
  if (!conv) return;

  const msgs = db
    .prepare('SELECT content FROM messages WHERE conversation_id = ? ORDER BY seq ASC')
    .all(convId);
  const body = msgs.map((m) => m.content).join('\n');
  const tags = safeJsonParse(conv.tags_json, []).join(' ');

  db.prepare(
    'INSERT INTO conversations_fts (conversation_id, title, body, tags) VALUES (?, ?, ?, ?)',
  ).run(conv.id, conv.title, body, tags);
}

export function listConversations({
  q = '',
  folder = '',
  tag = '',
  pinned = false,
  favorite = false,
} = {}) {
  const db = getDb();
  const ftsQuery = sanitizeFtsQuery(q);

  let rows;
  if (ftsQuery) {
    rows = db
      .prepare(
        `SELECT c.*, (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) AS msg_count
         FROM conversations c
         INNER JOIN conversations_fts f ON f.conversation_id = c.id
         WHERE conversations_fts MATCH ?
         ORDER BY c.pinned DESC, c.updated_at DESC`,
      )
      .all(ftsQuery);
  } else {
    rows = db
      .prepare(
        `SELECT c.*, (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) AS msg_count
         FROM conversations c
         ORDER BY c.pinned DESC, c.updated_at DESC`,
      )
      .all();
  }

  return rows
    .map((r) => toConversationSummary(r, Number(r.msg_count || 0)))
    .filter((item) => {
      if (folder && item.folder !== folder) return false;
      if (tag && !item.tags.includes(tag)) return false;
      if (pinned && !item.pinned) return false;
      if (favorite && !item.favorite) return false;
      return true;
    });
}

export function getConversation(id) {
  const db = getDb();
  const row = db.prepare('SELECT * FROM conversations WHERE id = ?').get(id);
  if (!row) return null;

  const msgs = db
    .prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY seq ASC')
    .all(id);

  return {
    ...toConversationSummary(row, msgs.length),
    messages: msgs.map(rowToMessage),
  };
}

export function upsertConversation(conv) {
  const db = getDb();
  const now = new Date().toISOString();
  const tags = Array.isArray(conv.tags)
    ? [...new Set(conv.tags.map((t) => String(t).trim()).filter(Boolean))].slice(0, 20)
    : [];
  const messages = Array.isArray(conv.messages) ? conv.messages : [];

  db.exec('BEGIN');
  try {
    db.prepare(
      `INSERT INTO conversations (
        id, title, created_at, updated_at, model_id, device_type, persona_id, tags_json, folder, pinned, favorite
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        title = excluded.title,
        updated_at = excluded.updated_at,
        model_id = excluded.model_id,
        device_type = excluded.device_type,
        persona_id = excluded.persona_id,
        tags_json = excluded.tags_json,
        folder = excluded.folder,
        pinned = excluded.pinned,
        favorite = excluded.favorite`,
    ).run(
      conv.id,
      String(conv.title || 'New chat').slice(0, 140),
      conv.createdAt || now,
      conv.updatedAt || now,
      conv.modelId || null,
      conv.deviceType || null,
      conv.personaId || 'general',
      JSON.stringify(tags),
      String(conv.folder || '').trim().slice(0, 60),
      conv.pinned ? 1 : 0,
      conv.favorite ? 1 : 0,
    );

    db.prepare('DELETE FROM messages WHERE conversation_id = ?').run(conv.id);
    const insertMsg = db.prepare(
      `INSERT INTO messages (
        id, conversation_id, seq, role, content, model_id, persona_id, created_at, edited, stopped, duration_ms, error
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );

    messages.forEach((msg, index) => {
      if (!msg || typeof msg.id !== 'string' || typeof msg.content !== 'string') return;
      insertMsg.run(
        msg.id,
        conv.id,
        index,
        msg.role === 'assistant' || msg.role === 'system' ? msg.role : 'user',
        msg.content,
        msg.modelId || null,
        msg.personaId || null,
        msg.createdAt || now,
        msg.edited ? 1 : 0,
        msg.stopped ? 1 : 0,
        typeof msg.durationMs === 'number' ? Math.round(msg.durationMs) : null,
        msg.error ? String(msg.error) : null,
      );
    });

    rebuildFtsForConversation(db, conv.id);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return getConversation(conv.id);
}

export function updateConversationMeta(id, patch = {}) {
  const existing = getConversation(id);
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

export function deleteConversation(id) {
  const db = getDb();
  const res = db.prepare('DELETE FROM conversations WHERE id = ?').run(id);
  db.prepare('DELETE FROM conversations_fts WHERE conversation_id = ?').run(id);
  return { deleted: res.changes > 0, id };
}

export function purgeOlderThanDays(maxAgeDays) {
  const days = Number(maxAgeDays);
  if (!Number.isFinite(days) || days <= 0) return { deletedCount: 0 };

  const cutoffIso = new Date(Date.now() - days * 86400000).toISOString();
  const db = getDb();
  const targets = db
    .prepare('SELECT id FROM conversations WHERE pinned = 0 AND updated_at < ?')
    .all(cutoffIso);

  for (const row of targets) {
    deleteConversation(row.id);
  }
  return { deletedCount: targets.length, cutoffIso };
}

export function exportAllConversations() {
  const summaries = listConversations();
  return summaries.map((s) => getConversation(s.id)).filter(Boolean);
}

export function importConversations(conversations = [], mode = 'merge') {
  const db = getDb();
  if (mode === 'replace') {
    db.exec('DELETE FROM messages; DELETE FROM conversations; DELETE FROM conversations_fts;');
  }
  let imported = 0;
  for (const conv of conversations) {
    if (!conv || typeof conv.id !== 'string' || !conv.id.trim()) continue;
    upsertConversation(conv);
    imported++;
  }
  return { imported, mode };
}
