import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { localDb } from '../services/localDb.js';
import {
  applyStrictOfflineGuard,
  getBlockedRequests,
  getStrictOfflineEnabled,
  setStrictOfflineEnabled as persistStrictOffline,
  subscribeBlockedRequests,
} from '../utils/strictOffline.js';
import { SecurityContext } from './securityContext.js';

const LOCK_RECORD_KEY = 'offline-ai-studio:app-lock';
const AUTO_LOCK_MIN_KEY = 'offline-ai-studio:auto-lock-min';
const WEBAUTHN_ID_KEY = 'offline-ai-studio:webauthn-id';
const PBKDF2_ITERATIONS = 100000;

function bytesToB64(bytes) {
  let str = '';
  for (let i = 0; i < bytes.length; i++) str += String.fromCharCode(bytes[i]);
  return btoa(str);
}

function b64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function hashSecretWithSalt(secret, saltBytes) {
  const baseKey = await window.crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await window.crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    baseKey,
    256,
  );
  return bytesToB64(new Uint8Array(bits));
}

function readLockRecord() {
  try {
    const raw = window.localStorage.getItem(LOCK_RECORD_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.hash && parsed?.salt ? parsed : null;
  } catch {
    return null;
  }
}

function readAutoLockMin() {
  try {
    const n = Number(window.localStorage.getItem(AUTO_LOCK_MIN_KEY));
    return Number.isFinite(n) && n >= 0 ? n : 5;
  } catch {
    return 5;
  }
}

export function SecurityProvider({ children }) {
  const [lockRecord, setLockRecord] = useState(readLockRecord);
  const [locked, setLocked] = useState(() => Boolean(readLockRecord()));
  const [autoLockMin, setAutoLockMinState] = useState(readAutoLockMin);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [webAuthnRegistered, setWebAuthnRegistered] = useState(() => {
    try {
      return Boolean(window.localStorage.getItem(WEBAUTHN_ID_KEY));
    } catch {
      return false;
    }
  });

  const [strictOffline, setStrictOfflineState] = useState(getStrictOfflineEnabled);
  const [blockedRequests, setBlockedRequests] = useState(getBlockedRequests);
  const lastActiveRef = useRef(null);

  // Enforce strict offline fetch guard on mount and whenever toggled.
  useEffect(() => {
    applyStrictOfflineGuard(strictOffline);
    return subscribeBlockedRequests(setBlockedRequests);
  }, [strictOffline]);

  const setStrictOffline = useCallback((enabled) => {
    persistStrictOffline(enabled);
    setStrictOfflineState(Boolean(enabled));
  }, []);

  const setAutoLockMin = useCallback((minutes) => {
    const safe = Math.max(0, Math.min(120, Number(minutes) || 0));
    setAutoLockMinState(safe);
    try {
      window.localStorage.setItem(AUTO_LOCK_MIN_KEY, String(safe));
    } catch {
      // ignore
    }
  }, []);

  const lockNow = useCallback(() => {
    if (lockRecord) setLocked(true);
  }, [lockRecord]);

  // Auto-lock on inactivity.
  useEffect(() => {
    if (!lockRecord || locked || autoLockMin <= 0) return undefined;
    lastActiveRef.current = Date.now();
    const bump = () => {
      lastActiveRef.current = Date.now();
    };
    const events = ['pointerdown', 'keydown', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, bump, { passive: true }));
    const timer = window.setInterval(() => {
      if (lastActiveRef.current && (Date.now() - lastActiveRef.current) / 60000 >= autoLockMin) {
        setLocked(true);
      }
    }, 15000);
    return () => {
      events.forEach((ev) => window.removeEventListener(ev, bump));
      window.clearInterval(timer);
    };
  }, [autoLockMin, lockRecord, locked]);

  const enablePinLock = useCallback(async (pin) => {
    if (!window.crypto?.subtle) {
      throw new Error('Web Crypto API is unavailable in this context.');
    }
    const clean = String(pin || '');
    if (clean.length < 4) {
      throw new Error('PIN or password must be at least 4 characters.');
    }
    const salt = window.crypto.getRandomValues(new Uint8Array(16));
    const hash = await hashSecretWithSalt(clean, salt);
    const record = { salt: bytesToB64(salt), hash, iterations: PBKDF2_ITERATIONS };
    window.localStorage.setItem(LOCK_RECORD_KEY, JSON.stringify(record));
    setLockRecord(record);
    setLocked(false);
    setFailedAttempts(0);
  }, []);

  const disablePinLock = useCallback(() => {
    window.localStorage.removeItem(LOCK_RECORD_KEY);
    window.localStorage.removeItem(WEBAUTHN_ID_KEY);
    setLockRecord(null);
    setWebAuthnRegistered(false);
    setLocked(false);
    setFailedAttempts(0);
  }, []);

  const unlockWithPin = useCallback(
    async (pin) => {
      if (!lockRecord) {
        setLocked(false);
        return { ok: true };
      }
      const computed = await hashSecretWithSalt(String(pin || ''), b64ToBytes(lockRecord.salt));
      if (computed === lockRecord.hash) {
        setLocked(false);
        setFailedAttempts(0);
        lastActiveRef.current = Date.now();
        return { ok: true };
      }
      setFailedAttempts((n) => n + 1);
      return { ok: false, error: 'Incorrect PIN or password.' };
    },
    [lockRecord],
  );

  const registerWebAuthn = useCallback(async () => {
    if (!window.PublicKeyCredential || !navigator.credentials?.create) {
      throw new Error('WebAuthn biometrics are not available in this browser.');
    }
    const challenge = window.crypto.getRandomValues(new Uint8Array(32));
    const userId = window.crypto.getRandomValues(new Uint8Array(16));
    const cred = await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: 'Offline AI Studio' },
        user: { id: userId, name: 'local-user', displayName: 'Local User' },
        pubKeyCredParams: [{ alg: -7, type: 'public-key' }, { alg: -257, type: 'public-key' }],
        authenticatorSelection: { userVerification: 'preferred' },
        timeout: 60000,
      },
    });
    if (!cred?.rawId) throw new Error('Biometric registration was cancelled.');
    window.localStorage.setItem(WEBAUTHN_ID_KEY, bytesToB64(new Uint8Array(cred.rawId)));
    setWebAuthnRegistered(true);
  }, []);

  const unlockWithWebAuthn = useCallback(async () => {
    const rawIdB64 = window.localStorage.getItem(WEBAUTHN_ID_KEY);
    if (!rawIdB64 || !navigator.credentials?.get) {
      return { ok: false, error: 'Biometric unlock is not configured.' };
    }
    try {
      const challenge = window.crypto.getRandomValues(new Uint8Array(32));
      const assertion = await navigator.credentials.get({
        publicKey: {
          challenge,
          allowCredentials: [{ id: b64ToBytes(rawIdB64), type: 'public-key' }],
          userVerification: 'preferred',
          timeout: 60000,
        },
      });
      if (assertion) {
        setLocked(false);
        setFailedAttempts(0);
        return { ok: true };
      }
      return { ok: false, error: 'Biometric check was cancelled.' };
    } catch {
      return { ok: false, error: 'Biometric unlock failed or was cancelled.' };
    }
  }, []);

  const wipeAllData = useCallback(async () => {
    // 1. Wipe desktop SQLite database (best effort if running).
    await fetch('/api/privacy/wipe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirm: 'DELETE_ALL_DATA' }),
    }).catch(() => undefined);

    // 2. Wipe Dexie IndexedDB tables.
    await Promise.all([
      localDb.conversations.clear(),
      localDb.settings.clear(),
      localDb.ragCollections.clear(),
      localDb.ragDocuments.clear(),
      localDb.ragChunks.clear(),
      localDb.imageGallery.clear(),
    ]).catch(() => undefined);

    // 3. Clear app localStorage keys.
    try {
      window.localStorage.clear();
    } catch {
      // ignore
    }

    // 4. Clear Cache Storage (except SW auto-registers on reload).
    if ('caches' in window) {
      const keys = await window.caches.keys().catch(() => []);
      await Promise.all(keys.map((k) => window.caches.delete(k).catch(() => undefined)));
    }

    setLockRecord(null);
    setWebAuthnRegistered(false);
    setLocked(false);
    setStrictOfflineState(false);
    applyStrictOfflineGuard(false);
  }, []);

  const value = useMemo(
    () => ({
      hasLock: Boolean(lockRecord),
      locked,
      autoLockMin,
      setAutoLockMin,
      failedAttempts,
      webAuthnRegistered,
      lockNow,
      enablePinLock,
      disablePinLock,
      unlockWithPin,
      registerWebAuthn,
      unlockWithWebAuthn,
      strictOffline,
      setStrictOffline,
      blockedRequests,
      wipeAllData,
    }),
    [
      lockRecord,
      locked,
      autoLockMin,
      setAutoLockMin,
      failedAttempts,
      webAuthnRegistered,
      lockNow,
      enablePinLock,
      disablePinLock,
      unlockWithPin,
      registerWebAuthn,
      unlockWithWebAuthn,
      strictOffline,
      setStrictOffline,
      blockedRequests,
      wipeAllData,
    ],
  );

  return <SecurityContext.Provider value={value}>{children}</SecurityContext.Provider>;
}
