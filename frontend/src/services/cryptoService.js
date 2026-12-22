const PBKDF2_ITERATIONS = 100000;

function getSubtle() {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('Web Crypto API is unavailable. Secure context (HTTPS or localhost) is required for encryption.');
  }
  return subtle;
}

function bytesToBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64) {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function deriveAesKey(password, saltBytes, iterations = PBKDF2_ITERATIONS) {
  const subtle = getSubtle();
  const enc = new TextEncoder();
  const baseKey = await subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function encryptJsonWithPassword(data, password) {
  if (!password || password.length < 4) {
    throw new Error('Use a password of at least 4 characters to encrypt backups.');
  }
  const subtle = getSubtle();
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(password, salt);
  const plaintext = new TextEncoder().encode(JSON.stringify(data));
  const ciphertext = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext));

  return {
    encrypted: true,
    format: 'offline-ai-studio-encrypted-backup',
    version: 1,
    kdf: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    cipher: 'AES-GCM-256',
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(ciphertext),
  };
}

export function isEncryptedEnvelope(obj) {
  return Boolean(
    obj &&
      typeof obj === 'object' &&
      obj.encrypted === true &&
      obj.cipher === 'AES-GCM-256' &&
      typeof obj.salt === 'string' &&
      typeof obj.iv === 'string' &&
      typeof obj.ciphertext === 'string',
  );
}

export async function decryptJsonWithPassword(envelope, password) {
  if (!isEncryptedEnvelope(envelope)) {
    throw new Error('Invalid encrypted backup envelope.');
  }
  if (!password) {
    throw new Error('A password is required to decrypt this backup.');
  }
  const subtle = getSubtle();
  const salt = base64ToBytes(envelope.salt);
  const iv = base64ToBytes(envelope.iv);
  const ciphertext = base64ToBytes(envelope.ciphertext);
  const iterations = Number(envelope.iterations) || PBKDF2_ITERATIONS;
  const key = await deriveAesKey(password, salt, iterations);

  try {
    const plaintextBuffer = await subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
    const jsonText = new TextDecoder().decode(plaintextBuffer);
    return JSON.parse(jsonText);
  } catch {
    throw new Error('Incorrect password or corrupted encrypted backup.');
  }
}
