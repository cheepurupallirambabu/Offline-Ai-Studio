import { localDb } from './localDb.js';

const AUTO_DELETE_KEY = 'offline-ai-studio:auto-delete-days';

export function autoTitleFromMessages(messages = []) {
  const firstUser = messages.find((m) => m && m.role === 'user' && typeof m.content === 'string' && m.content.trim());
  if (!firstUser) return 'New chat';
  const singleLine = firstUser.content.replace(/\s+/g, ' ').trim();
  return singleLine.length > 52 ? `${singleLine.slice(0, 52)}…` : singleLine;
}

export function getAutoDeleteDays() {
  try {
    const val = Number(window.localStorage.getItem(AUTO_DELETE_KEY));
    return Number.isFinite(val) && val > 0 ? val : 0;
  } catch {
    return 0;
  }
}

export function setAutoDeleteDays(days) {
  const safe = Math.max(0, Math.round(Number(days) || 0));
  try {
    window.localStorage.setItem(AUTO_DELETE_KEY, String(safe));
  } catch {
    // Ignore storage errors.
  }
  return safe;
}

function summarize(conv) {
  return {
    id: conv.id,
    title: conv.title || 'New chat',
    createdAt: conv.createdAt,
    updatedAt: conv.updatedAt,
    modelId: conv.modelId || null,
    deviceType: conv.deviceType || null,
    personaId: conv.personaId || 'general',
    tags: Array.isArray(conv.tags) ? conv.tags : [],
    folder: conv.folder || '',
    pinned: Boolean(conv.pinned),
    favorite: Boolean(conv.favorite),
    messageCount: Array.isArray(conv.messages) ? conv.messages.length : conv.messageCount || 0,
  };
}

function filterAndSortLocal(items, { q = '', folder = '', tag = '', pinned = false, favorite = false } = {}) {
  const needle = String(q || '').trim().toLowerCase();
  return items
    .filter((conv) => {
      if (folder && (conv.folder || '') !== folder) return false;
      if (tag && !(conv.tags || []).includes(tag)) return false;
      if (pinned && !conv.pinned) return false;
      if (favorite && !conv.favorite) return false;
      if (needle) {
        const haystack = [
          conv.title || '',
          (conv.tags || []).join(' '),
          (conv.messages || []).map((m) => m.content || '').join(' '),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
    })
    .map(summarize);
}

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

export async function listConversations(filters = {}, { preferLocal = false } = {}) {
  if (!preferLocal) {
    try {
      const params = new URLSearchParams();
      if (filters.q) params.set('q', filters.q);
      if (filters.folder) params.set('folder', filters.folder);
      if (filters.tag) params.set('tag', filters.tag);
      if (filters.pinned) params.set('pinned', 'true');
      if (filters.favorite) params.set('favorite', 'true');
      const data = await apiJson(`/api/conversations?${params.toString()}`);
      return { conversations: data.conversations || [], backend: 'sqlite' };
    } catch {
      // Offline or backend unavailable: fall back to Dexie IndexedDB.
    }
  }
  const all = await localDb.conversations.toArray();
  return { conversations: filterAndSortLocal(all, filters), backend: 'indexeddb' };
}

export async function getConversation(id, { preferLocal = false } = {}) {
  if (!preferLocal) {
    try {
      const conv = await apiJson(`/api/conversations/${encodeURIComponent(id)}`);
      await localDb.conversations.put(conv).catch(() => undefined);
      return conv;
    } catch {
      // Fall back to Dexie IndexedDB.
    }
  }
  return (await localDb.conversations.get(id)) || null;
}

export async function saveConversation(conv, { preferLocal = false } = {}) {
  const normalized = {
    ...conv,
    title: conv.title || autoTitleFromMessages(conv.messages),
    updatedAt: conv.updatedAt || new Date().toISOString(),
    createdAt: conv.createdAt || new Date().toISOString(),
    tags: Array.isArray(conv.tags) ? conv.tags : [],
    folder: conv.folder || '',
    pinned: Boolean(conv.pinned),
    favorite: Boolean(conv.favorite),
    messages: Array.isArray(conv.messages) ? conv.messages : [],
  };

  // Always mirror locally so history survives offline sessions & restarts.
  await localDb.conversations.put(normalized).catch(() => undefined);

  if (!preferLocal) {
    try {
      return await apiJson(`/api/conversations/${encodeURIComponent(normalized.id)}`, {
        method: 'PUT',
        body: JSON.stringify(normalized),
      });
    } catch {
      return normalized;
    }
  }
  return normalized;
}

export async function updateConversationMeta(id, patch, { preferLocal = false } = {}) {
  const existing = await localDb.conversations.get(id).catch(() => null);
  if (existing) {
    await localDb.conversations
      .put({ ...existing, ...patch, updatedAt: new Date().toISOString() })
      .catch(() => undefined);
  }
  if (!preferLocal) {
    try {
      const updated = await apiJson(`/api/conversations/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      await localDb.conversations.put(updated).catch(() => undefined);
      return updated;
    } catch {
      return existing ? { ...existing, ...patch } : null;
    }
  }
  return existing ? { ...existing, ...patch } : null;
}

export async function deleteConversation(id, { preferLocal = false } = {}) {
  await localDb.conversations.delete(id).catch(() => undefined);
  if (!preferLocal) {
    try {
      await apiJson(`/api/conversations/${encodeURIComponent(id)}`, { method: 'DELETE' });
    } catch {
      // Ignore if backend is offline.
    }
  }
}

export async function purgeOldConversations(maxAgeDays, { preferLocal = false } = {}) {
  const days = Number(maxAgeDays);
  if (!Number.isFinite(days) || days <= 0) return { deletedCount: 0 };

  const cutoffIso = new Date(Date.now() - days * 86400000).toISOString();
  const localAll = await localDb.conversations.toArray();
  const staleIds = localAll.filter((c) => !c.pinned && (c.updatedAt || '') < cutoffIso).map((c) => c.id);
  for (const id of staleIds) {
    await localDb.conversations.delete(id).catch(() => undefined);
  }

  if (!preferLocal) {
    try {
      return await apiJson('/api/conversations/purge', {
        method: 'POST',
        body: JSON.stringify({ maxAgeDays: days }),
      });
    } catch {
      // Fall through to local count.
    }
  }
  return { deletedCount: staleIds.length };
}

export async function exportWorkspaceData({ preferLocal = false } = {}) {
  let conversations = [];
  if (!preferLocal) {
    try {
      const data = await apiJson('/api/conversations/workspace/export');
      conversations = data.conversations || [];
    } catch {
      conversations = await localDb.conversations.toArray();
    }
  } else {
    conversations = await localDb.conversations.toArray();
  }
  return {
    app: 'Offline AI Studio',
    version: 1,
    exportedAt: new Date().toISOString(),
    conversations,
  };
}

export async function importWorkspaceData(conversations = [], mode = 'merge', { preferLocal = false } = {}) {
  if (mode === 'replace') {
    await localDb.conversations.clear();
  }
  for (const conv of conversations) {
    if (conv && typeof conv.id === 'string') {
      await localDb.conversations.put(conv).catch(() => undefined);
    }
  }
  if (!preferLocal) {
    try {
      return await apiJson('/api/conversations/workspace/import', {
        method: 'POST',
        body: JSON.stringify({ conversations, mode }),
      });
    } catch {
      return { imported: conversations.length, mode, backend: 'indexeddb' };
    }
  }
  return { imported: conversations.length, mode, backend: 'indexeddb' };
}

export function formatConversationAsText(conv) {
  const header = [
    `Title: ${conv.title}`,
    `Model: ${conv.modelId || 'n/a'}`,
    `Persona: ${conv.personaId || 'general'}`,
    `Folder: ${conv.folder || 'None'}`,
    `Tags: ${(conv.tags || []).join(', ') || 'None'}`,
    `Updated: ${conv.updatedAt || ''}`,
    '---',
  ].join('\n');

  const body = (conv.messages || [])
    .map((m) => `[${String(m.role || 'user').toUpperCase()}]\n${m.content || ''}`)
    .join('\n\n');

  return `${header}\n\n${body}\n`;
}

export function formatConversationAsMarkdown(conv) {
  const meta = [
    `# ${conv.title}`,
    '',
    `- **Model:** ${conv.modelId || 'n/a'}`,
    `- **Persona:** ${conv.personaId || 'general'}`,
    conv.folder ? `- **Folder:** ${conv.folder}` : null,
    conv.tags?.length ? `- **Tags:** ${conv.tags.join(', ')}` : null,
    `- **Updated:** ${conv.updatedAt || ''}`,
    '',
    '---',
    '',
  ]
    .filter((line) => line !== null)
    .join('\n');

  const body = (conv.messages || [])
    .map((m) => `### ${m.role === 'assistant' ? 'Assistant' : 'User'}\n\n${m.content || ''}`)
    .join('\n\n---\n\n');

  return `${meta}${body}\n`;
}

export function slugFilename(title, ext) {
  const slug = String(title || 'conversation')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  return `${slug || 'conversation'}.${ext}`;
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportConversation(conv, format = 'md') {
  if (!conv) return;

  if (format === 'json') {
    const blob = new Blob([JSON.stringify(conv, null, 2)], { type: 'application/json' });
    downloadBlob(blob, slugFilename(conv.title, 'json'));
    return;
  }

  if (format === 'txt') {
    const blob = new Blob([formatConversationAsText(conv)], { type: 'text/plain;charset=utf-8' });
    downloadBlob(blob, slugFilename(conv.title, 'txt'));
    return;
  }

  if (format === 'pdf') {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const margin = 42;
    const maxWidth = doc.internal.pageSize.getWidth() - margin * 2;
    const pageHeight = doc.internal.pageSize.getHeight();
    let y = margin;

    const addLines = (text, fontSize = 10, bold = false) => {
      doc.setFont('helvetica', bold ? 'bold' : 'normal');
      doc.setFontSize(fontSize);
      const lines = doc.splitTextToSize(String(text || ''), maxWidth);
      for (const line of lines) {
        if (y > pageHeight - margin) {
          doc.addPage();
          y = margin;
        }
        doc.text(line, margin, y);
        y += fontSize * 1.4;
      }
    };

    addLines(conv.title || 'Conversation', 16, true);
    y += 4;
    addLines(`Model: ${conv.modelId || 'n/a'}  |  Persona: ${conv.personaId || 'general'}  |  Updated: ${conv.updatedAt || ''}`, 9, false);
    y += 12;

    for (const msg of conv.messages || []) {
      addLines(msg.role === 'assistant' ? 'ASSISTANT' : 'USER', 10, true);
      y += 2;
      addLines(msg.content || '', 10, false);
      y += 10;
    }

    doc.save(slugFilename(conv.title, 'pdf'));
    return;
  }

  const blob = new Blob([formatConversationAsMarkdown(conv)], { type: 'text/markdown;charset=utf-8' });
  downloadBlob(blob, slugFilename(conv.title, 'md'));
}
