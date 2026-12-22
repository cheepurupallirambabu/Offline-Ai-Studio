import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export function getVoiceBackendStatus() {
  const whisperBin = process.env.WHISPER_CPP_BIN || '';
  const whisperModel = process.env.WHISPER_MODEL_PATH || '';
  const piperBin = process.env.PIPER_BIN || '';
  const piperModel = process.env.PIPER_MODEL_PATH || '';

  const whisperAvailable = Boolean(
    whisperBin && whisperModel && fs.existsSync(whisperBin) && fs.existsSync(whisperModel),
  );
  const piperAvailable = Boolean(
    piperBin && piperModel && fs.existsSync(piperBin) && fs.existsSync(piperModel),
  );

  return {
    whisper: {
      available: whisperAvailable,
      engine: 'whisper.cpp',
      configured: Boolean(whisperBin || whisperModel),
    },
    piper: {
      available: piperAvailable,
      engine: 'piper',
      configured: Boolean(piperBin || piperModel),
    },
  };
}

export async function transcribeWithWhisperCpp(audioBuffer, { language = 'en' } = {}) {
  const status = getVoiceBackendStatus();
  if (!status.whisper.available) {
    throw new Error(
      'whisper.cpp is not configured on this computer. Set WHISPER_CPP_BIN and WHISPER_MODEL_PATH in .env for offline desktop STT.',
    );
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oais-stt-'));
  const inFile = path.join(tmpDir, 'input.wav');
  const outPrefix = path.join(tmpDir, 'transcript');

  try {
    fs.writeFileSync(inFile, audioBuffer);
    const safeLang = /^[a-z]{2,5}$/i.test(language) ? language : 'en';
    await execFileAsync(
      process.env.WHISPER_CPP_BIN,
      ['-m', process.env.WHISPER_MODEL_PATH, '-f', inFile, '-l', safeLang, '-otxt', '-of', outPrefix],
      { timeout: 120000 },
    );
    const txtPath = `${outPrefix}.txt`;
    const text = fs.existsSync(txtPath) ? fs.readFileSync(txtPath, 'utf8').trim() : '';
    return { text, engine: 'whisper.cpp' };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

export async function synthesizeWithPiper(text) {
  const status = getVoiceBackendStatus();
  if (!status.piper.available) {
    throw new Error(
      'Piper TTS is not configured on this computer. Set PIPER_BIN and PIPER_MODEL_PATH in .env, or use browser SpeechSynthesis.',
    );
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oais-tts-'));
  const outFile = path.join(tmpDir, 'speech.wav');

  try {
    await new Promise((resolve, reject) => {
      const child = execFile(
        process.env.PIPER_BIN,
        ['--model', process.env.PIPER_MODEL_PATH, '--output_file', outFile],
        { timeout: 60000 },
        (err) => (err ? reject(err) : resolve()),
      );
      child.stdin.write(String(text || '').slice(0, 4000));
      child.stdin.end();
    });
    return fs.readFileSync(outFile);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}
