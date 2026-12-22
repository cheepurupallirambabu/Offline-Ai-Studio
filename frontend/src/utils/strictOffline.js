const STRICT_OFFLINE_KEY = 'offline-ai-studio:strict-offline';

let originalFetch = null;
const blockedLog = [];
const listeners = new Set();

export function isLocalRequestUrl(rawUrl, currentOrigin = '') {
  if (!rawUrl || typeof rawUrl !== 'string') return true;
  const trimmed = rawUrl.trim();
  if (
    trimmed.startsWith('/') ||
    trimmed.startsWith('./') ||
    trimmed.startsWith('../') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:')
  ) {
    return true;
  }

  try {
    const parsed = new URL(trimmed, currentOrigin || 'http://127.0.0.1');
    if (currentOrigin && parsed.origin === currentOrigin) return true;
    const host = parsed.hostname.toLowerCase();
    return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]';
  } catch {
    return false;
  }
}

export function getStrictOfflineEnabled() {
  try {
    return window.localStorage.getItem(STRICT_OFFLINE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function getBlockedRequests() {
  return [...blockedLog];
}

export function subscribeBlockedRequests(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function recordBlocked(url) {
  let originOnly = String(url || 'unknown');
  try {
    originOnly = new URL(url, window.location.origin).origin;
  } catch {
    originOnly = originOnly.slice(0, 64);
  }
  blockedLog.unshift({ origin: originOnly, time: new Date().toISOString() });
  if (blockedLog.length > 50) blockedLog.pop();
  listeners.forEach((fn) => fn([...blockedLog]));
}

export function setStrictOfflineEnabled(enabled) {
  try {
    window.localStorage.setItem(STRICT_OFFLINE_KEY, String(Boolean(enabled)));
  } catch {
    // ignore
  }
  applyStrictOfflineGuard(Boolean(enabled));
}

export function applyStrictOfflineGuard(enabled) {
  if (typeof window === 'undefined' || typeof window.fetch !== 'function') return;

  if (enabled) {
    if (!originalFetch) {
      originalFetch = window.fetch.bind(window);
      window.fetch = (input, init) => {
        const url = typeof input === 'string' ? input : input?.url || '';
        if (!isLocalRequestUrl(url, window.location.origin)) {
          recordBlocked(url);
          return Promise.reject(
            new Error('Blocked by Strict Offline Mode: external network requests are disabled.'),
          );
        }
        return originalFetch(input, init);
      };
    }
  } else if (originalFetch) {
    window.fetch = originalFetch;
    originalFetch = null;
  }
}
