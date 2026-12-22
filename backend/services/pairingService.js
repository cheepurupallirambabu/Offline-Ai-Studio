import crypto from 'node:crypto';
import os from 'node:os';
import QRCode from 'qrcode';
import { getDb } from '../database/db.js';

let schemaReady = false;

function ensureSchema() {
  const db = getDb();
  if (schemaReady) return db;
  db.exec(`
    CREATE TABLE IF NOT EXISTS pairing_tokens (
      token_hash TEXT PRIMARY KEY,
      expires_at INTEGER NOT NULL,
      consumed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS paired_devices (
      id TEXT PRIMARY KEY,
      device_name TEXT NOT NULL,
      token_hash TEXT UNIQUE NOT NULL,
      created_at TEXT NOT NULL,
      last_seen_at TEXT NOT NULL,
      revoked INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS encrypted_sync_store (
      slot TEXT PRIMARY KEY,
      envelope_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
  schemaReady = true;
  return db;
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(String(token || '')).digest('hex');
}

export function isLoopbackAddress(remoteAddress = '') {
  const addr = String(remoteAddress || '').toLowerCase();
  return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
}

export function getLanAddresses(port = 3001) {
  const interfaces = os.networkInterfaces();
  const addresses = [];
  for (const [name, list] of Object.entries(interfaces)) {
    for (const info of list || []) {
      if (info.family === 'IPv4' && !info.internal) {
        const isTailscale = /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(info.address);
        addresses.push({
          interface: name,
          address: info.address,
          url: `http://${info.address}:${port}`,
          kind: isTailscale ? 'tailscale' : 'lan',
        });
      }
    }
  }
  return addresses;
}

export async function createOneTimePairingToken(port = 3001, ttlMs = 5 * 60 * 1000) {
  const db = ensureSchema();
  const rawToken = crypto.randomBytes(12).toString('base64url');
  const tokenHash = hashToken(rawToken);
  const expiresAt = Date.now() + ttlMs;
  const now = new Date().toISOString();

  db.prepare(
    'INSERT INTO pairing_tokens (token_hash, expires_at, consumed, created_at) VALUES (?, ?, 0, ?)',
  ).run(tokenHash, expiresAt, now);

  const addresses = getLanAddresses(port);
  const primaryUrl = addresses.find((a) => a.kind === 'lan')?.url || `http://127.0.0.1:${port}`;
  const qrPayload = JSON.stringify({ url: primaryUrl, token: rawToken });
  const qrDataUrl = await QRCode.toDataURL(qrPayload, { width: 220, margin: 1 });

  return {
    token: rawToken,
    expiresAt: new Date(expiresAt).toISOString(),
    primaryUrl,
    addresses,
    qrDataUrl,
  };
}

export function redeemPairingToken(rawToken, deviceName = 'Paired Device') {
  const db = ensureSchema();
  const tokenHash = hashToken(String(rawToken || '').trim());
  const row = db.prepare('SELECT * FROM pairing_tokens WHERE token_hash = ?').get(tokenHash);

  if (!row || row.consumed || Date.now() > Number(row.expires_at)) {
    throw new Error('Pairing token is invalid, expired, or already used.');
  }

  const deviceId = `dev-${crypto.randomBytes(6).toString('hex')}`;
  const deviceToken = crypto.randomBytes(32).toString('base64url');
  const deviceTokenHash = hashToken(deviceToken);
  const now = new Date().toISOString();

  db.exec('BEGIN');
  try {
    db.prepare('UPDATE pairing_tokens SET consumed = 1 WHERE token_hash = ?').run(tokenHash);
    db.prepare(
      `INSERT INTO paired_devices (id, device_name, token_hash, created_at, last_seen_at, revoked)
       VALUES (?, ?, ?, ?, ?, 0)`,
    ).run(deviceId, String(deviceName || 'Paired Device').trim().slice(0, 60), deviceTokenHash, now, now);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return { deviceId, deviceName: String(deviceName || 'Paired Device').trim().slice(0, 60), token: deviceToken };
}

export function verifyDeviceToken(rawToken) {
  if (!rawToken) return null;
  const db = ensureSchema();
  const tokenHash = hashToken(rawToken);
  const row = db
    .prepare('SELECT id, device_name, revoked FROM paired_devices WHERE token_hash = ?')
    .get(tokenHash);
  if (!row || row.revoked) return null;
  db.prepare('UPDATE paired_devices SET last_seen_at = ? WHERE id = ?').run(new Date().toISOString(), row.id);
  return { id: row.id, deviceName: row.device_name };
}

export function listPairedDevices() {
  const db = ensureSchema();
  return db
    .prepare('SELECT id, device_name, created_at, last_seen_at, revoked FROM paired_devices ORDER BY created_at DESC')
    .all()
    .map((r) => ({
      id: r.id,
      deviceName: r.device_name,
      createdAt: r.created_at,
      lastSeenAt: r.last_seen_at,
      revoked: Boolean(r.revoked),
    }));
}

export function revokePairedDevice(deviceId) {
  const db = ensureSchema();
  const res = db.prepare('UPDATE paired_devices SET revoked = 1 WHERE id = ?').run(deviceId);
  return { revoked: res.changes > 0, id: deviceId };
}

export function saveEncryptedSyncEnvelope(envelope, slot = 'default') {
  const db = ensureSchema();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO encrypted_sync_store (slot, envelope_json, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(slot) DO UPDATE SET envelope_json = excluded.envelope_json, updated_at = excluded.updated_at`,
  ).run(slot, JSON.stringify(envelope), now);
  return { saved: true, updatedAt: now };
}

export function readEncryptedSyncEnvelope(slot = 'default') {
  const db = ensureSchema();
  const row = db.prepare('SELECT envelope_json, updated_at FROM encrypted_sync_store WHERE slot = ?').get(slot);
  if (!row) return null;
  return { envelope: JSON.parse(row.envelope_json), updatedAt: row.updated_at };
}
