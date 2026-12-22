import { AlertTriangle, Mic, Pause, Play, Square, Volume2, X } from 'lucide-react';
import {
  classifyBrowserVoice,
  VOICE_LANGUAGES,
  WHISPER_MODEL_OPTIONS,
} from '../../services/voiceService.js';

export default function VoiceControlsModal({ open, onClose, voice }) {
  if (!open || !voice) return null;

  const selectedVoiceObj = voice.voices.find((v) => v.voiceURI === voice.selectedVoiceURI);
  const voiceClass = classifyBrowserVoice(selectedVoiceObj);

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/10 bg-slate-950 p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Volume2 size={18} className="text-blue-400" />
            <h2 id="voice-modal-title" className="text-base font-semibold text-white">
              Voice &amp; Audio Controls
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close voice controls"
            className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X size={16} />
          </button>
        </div>

        {voice.voiceError ? (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-400/20 bg-rose-500/10 p-3 text-xs text-rose-200">
            <AlertTriangle size={14} className="mt-0.5 shrink-0" />
            <span>{voice.voiceError}</span>
          </div>
        ) : null}

        <section className="mb-4 space-y-3 rounded-xl border border-white/8 bg-white/[0.03] p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-white">Speech-to-Text (STT)</h3>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] ${
                voice.desktopStatus?.whisper?.available
                  ? 'bg-emerald-400/15 text-emerald-300'
                  : 'bg-amber-400/15 text-amber-200'
              }`}
            >
              {voice.desktopStatus?.whisper?.available ? 'whisper.cpp ready' : 'Setup required'}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-[11px] text-slate-400">
              Language
              <select
                value={voice.language}
                onChange={(e) => voice.setLanguage(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
              >
                {VOICE_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-[11px] text-slate-400">
              Whisper model size
              <select
                value={voice.whisperSize}
                onChange={(e) => voice.setWhisperSize(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
              >
                {WHISPER_MODEL_OPTIONS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label} ({m.sizeLabel})
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="text-[11px] text-slate-500">
            Desktop offline STT uses optional <code>whisper.cpp</code> configured via{' '}
            <code>WHISPER_CPP_BIN</code> &amp; <code>WHISPER_MODEL_PATH</code> in <code>.env</code>. No audio is
            ever sent to a cloud API.
          </p>
        </section>

        <section className="mb-4 space-y-3 rounded-xl border border-white/8 bg-white/[0.03] p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-white">Text-to-Speech (TTS)</h3>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] ${
                voice.desktopStatus?.piper?.available || voiceClass.local
                  ? 'bg-emerald-400/15 text-emerald-300'
                  : 'bg-amber-400/15 text-amber-200'
              }`}
            >
              {voice.desktopStatus?.piper?.available ? 'Piper offline ready' : voiceClass.label}
            </span>
          </div>

          <label className="block text-[11px] text-slate-400">
            Browser voice (SpeechSynthesis fallback)
            <select
              value={voice.selectedVoiceURI}
              onChange={(e) => voice.setSelectedVoiceURI(e.target.value)}
              className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
            >
              {voice.voices.length === 0 ? (
                <option value="">No browser voices exposed</option>
              ) : (
                voice.voices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} ({v.lang}) {v.localService ? '· Offline' : '· May be online'}
                  </option>
                ))
              )}
            </select>
          </label>

          <label className="block text-[11px] text-slate-400">
            <div className="mb-1 flex justify-between">
              <span>Speed</span>
              <span className="font-mono text-white">{voice.rate.toFixed(1)}×</span>
            </div>
            <input
              type="range"
              min="0.6"
              max="1.8"
              step="0.1"
              value={voice.rate}
              onChange={(e) => voice.setRate(Number(e.target.value))}
              className="w-full accent-blue-500"
            />
          </label>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => voice.speak('Offline AI Studio text-to-speech is working.')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs text-white hover:bg-white/15"
            >
              <Volume2 size={12} /> Test voice
            </button>
            {voice.speaking ? (
              <>
                <button
                  type="button"
                  onClick={voice.paused ? voice.resumeSpeaking : voice.pauseSpeaking}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-200"
                >
                  {voice.paused ? <Play size={12} /> : <Pause size={12} />}
                  {voice.paused ? 'Resume' : 'Pause'}
                </button>
                <button
                  type="button"
                  onClick={voice.stopSpeaking}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-400/25 bg-rose-500/15 px-3 py-1.5 text-xs text-rose-200"
                >
                  <Square size={11} /> Stop
                </button>
              </>
            ) : null}
          </div>
        </section>

        <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/8 bg-white/[0.03] p-4">
          <div>
            <h3 className="text-xs font-semibold text-white">Hands-free mode</h3>
            <p className="text-[11px] text-slate-400">
              Automatically read assistant replies aloud when streaming finishes.
            </p>
          </div>
          {voice.handsFree ? (
            <button
              type="button"
              onClick={voice.stopHandsFree}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/30 bg-rose-500/20 px-4 py-2 text-xs font-medium text-rose-100"
            >
              <Square size={12} /> Stop Hands-Free
            </button>
          ) : (
            <button
              type="button"
              onClick={() => voice.setHandsFree(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-xs font-medium text-white"
            >
              <Mic size={13} /> Enable
            </button>
          )}
        </section>
      </div>
    </div>
  );
}
