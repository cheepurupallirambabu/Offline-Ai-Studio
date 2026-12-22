import {
  decryptJsonWithPassword,
  encryptJsonWithPassword,
} from './cryptoService.js';

/**
 * Merge local and remote conversation arrays using the chosen conflict strategy.
 * - 'last-write-wins': keeps whichever copy has the newer updatedAt timestamp.
 * - 'keep-both': keeps both copies when IDs collide and contents/timestamps differ.
 */
export function mergeConversationsWithStrategy(
  localList = [],
  remoteList = [],
  strategy = 'last-write-wins',
) {
  const byId = new Map();
  for (const conv of localList) {
    if (conv?.id) byId.set(conv.id, conv);
  }

  let conflicts = 0;
  for (const remote of remoteList) {
    if (!remote?.id) continue;
    const local = byId.get(remote.id);
    if (!local) {
      byId.set(remote.id, remote);
      continue;
    }

    if (local.updatedAt === remote.updatedAt && (local.messages?.length || 0) === (remote.messages?.length || 0)) {
      continue;
    }

    conflicts += 1;
    if (strategy === 'keep-both') {
      const cloneId = `${remote.id}-synced-${Math.random().toString(36).slice(2, 6)}`;
      byId.set(cloneId, {
        ...remote,
        id: cloneId,
        title: `${remote.title || 'Chat'} (synced copy)`,
      });
    } else {
      const localTime = Date.parse(local.updatedAt || '') || 0;
      const remoteTime = Date.parse(remote.updatedAt || '') || 0;
      if (remoteTime >= localTime) {
        byId.set(remote.id, remote);
      }
    }
  }

  return {
    conversations: [...byId.values()].sort((a, b) =>
      String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')),
    ),
    conflicts,
  };
}

export async function pushEncryptedSync({ hostUrl = '', token = '', password, conversations }) {
  const envelope = await encryptJsonWithPassword(
    { version: 1, syncedAt: new Date().toISOString(), conversations },
    password,
  );
  const url = `${hostUrl.replace(/\/$/, '')}/api/pairing/sync/push`;
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({ envelope }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Encrypted sync push failed.');
  return data;
}

export async function pullEncryptedSync({ hostUrl = '', token = '', password }) {
  const url = `${hostUrl.replace(/\/$/, '')}/api/pairing/sync/pull`;
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const res = await fetch(url, { headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Encrypted sync pull failed.');
  if (!data.envelope) return { conversations: [], updatedAt: null };
  const decrypted = await decryptJsonWithPassword(data.envelope, password);
  return {
    conversations: decrypted.conversations || [],
    updatedAt: data.updatedAt,
  };
}
