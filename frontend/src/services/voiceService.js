export const WHISPER_MODEL_OPTIONS = [
  { id: 'tiny', label: 'Whisper Tiny', sizeLabel: '~75 MB', note: 'Fastest; recommended for 4 GB Android devices.' },
  { id: 'base', label: 'Whisper Base', sizeLabel: '~145 MB', note: 'Balanced accuracy and speed.' },
  { id: 'small', label: 'Whisper Small', sizeLabel: '~466 MB', note: 'Higher accuracy for desktop or high-RAM phones.' },
];

export const VOICE_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'Hindi' },
  { code: 'es', label: 'Spanish' },
  { code: 'fr', label: 'French' },
  { code: 'de', label: 'German' },
  { code: 'ja', label: 'Japanese' },
];

export function translateMicError(error) {
  const name = error?.name || '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Microphone permission was denied. Allow microphone access in your browser settings to use voice input.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No microphone was detected on this device.';
  }
  if (name === 'SecurityError') {
    return 'Microphone access requires a secure context (HTTPS or localhost).';
  }
  return error?.message || 'Unable to access microphone.';
}

export function classifyBrowserVoice(voice) {
  if (!voice) return { local: false, label: 'Unknown voice' };
  if (voice.localService === true) {
    return { local: true, label: 'Offline local voice' };
  }
  return { local: false, label: 'May use online browser service' };
}

export function getBrowserVoices() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return [];
  }
  return window.speechSynthesis.getVoices() || [];
}

export async function getDesktopVoiceStatus() {
  try {
    const res = await fetch('/api/voice/status');
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to encode audio clip.'));
    reader.readAsDataURL(blob);
  });
}

export async function transcribeAudioWithBackend(blob, { language = 'en' } = {}) {
  const audioBase64 = await blobToBase64(blob);
  const res = await fetch('/api/voice/stt', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ audioBase64, language }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      data.error ||
        'Offline STT is not configured yet. Configure whisper.cpp in .env on desktop.',
    );
  }
  return data;
}

export async function synthesizeWithPiperBackend(text) {
  const res = await fetch('/api/voice/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Piper offline TTS is not configured.');
  }
  return res.blob();
}

export function stripMarkdownForSpeech(text = '') {
  return String(text || '')
    .replace(/```[\s\S]*?```/g, ' code block omitted. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[#*_~>]/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\$\$?[\s\S]*?\$\$?/g, ' equation omitted. ')
    .replace(/\s+/g, ' ')
    .trim();
}
