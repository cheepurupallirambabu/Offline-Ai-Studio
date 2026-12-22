import { Router } from 'express';
import {
  getVoiceBackendStatus,
  synthesizeWithPiper,
  transcribeWithWhisperCpp,
} from '../services/voiceService.js';

const router = Router();
const MAX_AUDIO_BYTES = 15 * 1024 * 1024;

router.get('/status', (_req, res) => {
  res.json(getVoiceBackendStatus());
});

router.post('/stt', async (req, res) => {
  const { audioBase64, language = 'en' } = req.body || {};
  if (typeof audioBase64 !== 'string' || !audioBase64.length) {
    return res.status(400).json({ error: 'audioBase64 is required.' });
  }
  const cleanB64 = audioBase64.replace(/^data:audio\/[a-zA-Z0-9+.-]+;base64,/, '');
  const buffer = Buffer.from(cleanB64, 'base64');
  if (buffer.length > MAX_AUDIO_BYTES) {
    return res.status(413).json({ error: 'Audio clip exceeds 15 MB limit.' });
  }

  try {
    const result = await transcribeWithWhisperCpp(buffer, { language });
    res.json(result);
  } catch (error) {
    res.status(501).json({ error: error.message || 'Offline STT failed.' });
  }
});

router.post('/tts', async (req, res) => {
  const text = String(req.body?.text || '').trim();
  if (!text) {
    return res.status(400).json({ error: 'text is required.' });
  }
  if (text.length > 4000) {
    return res.status(413).json({ error: 'Text exceeds 4,000 character TTS limit.' });
  }

  try {
    const wav = await synthesizeWithPiper(text);
    res.setHeader('Content-Type', 'audio/wav');
    res.send(wav);
  } catch (error) {
    res.status(501).json({ error: error.message || 'Offline Piper TTS failed.' });
  }
});

export default router;
