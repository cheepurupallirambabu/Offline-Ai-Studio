import { useRef, useState } from 'react';
import { Code2, ImagePlus, Loader2, Mic, Send, SlidersHorizontal, Square, Volume2, X } from 'lucide-react';
import { CODE_ASSISTANT_ACTIONS } from '../../utils/personas.js';
import { resizeImageToDataUrl } from '../../services/imageUtils.js';

export default function Composer({
  value,
  onChange,
  onSend,
  onStop,
  isStreaming,
  controlsOpen,
  onToggleControls,
  disabled,
  voice,
  onOpenVoiceModal,
  attachedImages = [],
  onAttachImage,
  onRemoveImage,
  onError,
}) {
  const [codeMenuOpen, setCodeMenuOpen] = useState(false);
  const textareaRef = useRef(null);
  const imageInputRef = useRef(null);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (isStreaming) return;
      if (value.trim()) onSend(value);
    }
  };

  const applyCodeAction = (action) => {
    const snippet = value.trim() || '// Paste your code here';
    onChange(action.buildPrompt(snippet));
    setCodeMenuOpen(false);
    textareaRef.current?.focus();
  };

  return (
    <div className="relative rounded-2xl border border-white/10 bg-slate-950/80 p-2.5 shadow-2xl shadow-black/40 backdrop-blur-xl">
      {codeMenuOpen ? (
        <div className="mb-2 flex flex-wrap items-center gap-1.5 border-b border-white/8 pb-2">
          <span className="mr-1 text-[11px] font-medium text-slate-500">Code assistant:</span>
          {CODE_ASSISTANT_ACTIONS.map((action) => (
            <button
              key={action.id}
              type="button"
              onClick={() => applyCodeAction(action)}
              className="rounded-lg border border-blue-400/20 bg-blue-500/10 px-2.5 py-1 text-xs text-blue-200 hover:bg-blue-500/20"
            >
              {action.label}
            </button>
          ))}
        </div>
      ) : null}

      {attachedImages.length > 0 ? (
        <div className="mb-2 flex flex-wrap gap-2 border-b border-white/8 pb-2">
          {attachedImages.map((img, idx) => (
            <div key={img.id || idx} className="relative">
              <img
                src={img.dataUrl}
                alt={img.name || 'Attached'}
                className="size-14 rounded-xl border border-white/15 object-cover"
              />
              <button
                type="button"
                onClick={() => onRemoveImage?.(idx)}
                aria-label="Remove attached image"
                className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-rose-600 text-white"
              >
                <X size={11} />
              </button>
            </div>
          ))}
        </div>
      ) : null}

      <textarea
        ref={textareaRef}
        rows={2}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Ask anything locally… (Enter to send, Shift+Enter for new line)"
        aria-label="Chat message input"
        className="max-h-44 min-h-[48px] w-full resize-none bg-transparent px-2 py-1 text-sm text-white placeholder-slate-500 outline-none"
      />

      <div className="mt-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            title="Attach image for vision models (PNG/JPEG/WebP, auto-resized)"
            aria-label="Attach image"
            className="rounded-xl p-2 text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
          >
            <ImagePlus size={16} />
          </button>
          <input
            ref={imageInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              try {
                const dataUrl = await resizeImageToDataUrl(file);
                onAttachImage?.({ id: `att-${Date.now()}`, name: file.name, dataUrl });
              } catch (err) {
                onError?.(err.message || 'Unable to attach image.');
              }
            }}
          />
          <button
            type="button"
            onClick={() => {
              if (!voice) return;
              if (voice.recording) {
                voice.stopRecording();
              } else {
                voice.startRecording((transcript) => {
                  onChange(value ? `${value} ${transcript}` : transcript);
                });
              }
            }}
            disabled={voice?.transcribing}
            title={voice?.recording ? 'Stop recording' : 'Push-to-talk voice input'}
            aria-label={voice?.recording ? 'Stop recording' : 'Start voice input'}
            className={`rounded-xl p-2 transition ${
              voice?.recording
                ? 'animate-pulse bg-rose-500/25 text-rose-200'
                : 'text-slate-400 hover:bg-white/[0.06] hover:text-white'
            }`}
          >
            {voice?.transcribing ? <Loader2 size={16} className="animate-spin" /> : <Mic size={16} />}
          </button>
          <button
            type="button"
            onClick={onOpenVoiceModal}
            title="Voice settings (STT, TTS, hands-free)"
            aria-label="Open voice controls"
            className={`rounded-xl p-2 transition ${
              voice?.speaking || voice?.handsFree
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'text-slate-400 hover:bg-white/[0.06] hover:text-white'
            }`}
          >
            <Volume2 size={16} />
          </button>
          <button
            type="button"
            onClick={() => setCodeMenuOpen((prev) => !prev)}
            title="Code assistant mode (Explain, Debug, Comment)"
            aria-label="Toggle code assistant actions"
            className={`rounded-xl p-2 transition ${
              codeMenuOpen
                ? 'bg-blue-500/20 text-blue-300'
                : 'text-slate-400 hover:bg-white/[0.06] hover:text-white'
            }`}
          >
            <Code2 size={16} />
          </button>
          <button
            type="button"
            onClick={onToggleControls}
            title="Generation controls (Temperature, Top-P, tokens, context)"
            aria-label="Toggle generation controls"
            className={`rounded-xl p-2 transition ${
              controlsOpen
                ? 'bg-violet-500/20 text-violet-300'
                : 'text-slate-400 hover:bg-white/[0.06] hover:text-white'
            }`}
          >
            <SlidersHorizontal size={16} />
          </button>
        </div>

        {isStreaming ? (
          <button
            type="button"
            onClick={onStop}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/30 bg-rose-500/20 px-4 py-2 text-xs font-medium text-rose-100 hover:bg-rose-500/30"
            aria-label="Stop generation"
          >
            <Square size={13} />
            Stop
          </button>
        ) : (
          <button
            type="button"
            onClick={() => value.trim() && onSend(value)}
            disabled={disabled || !value.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-xs font-medium text-white shadow-lg shadow-blue-950/40 transition hover:from-blue-500 hover:to-violet-500 disabled:opacity-40"
            aria-label="Send message"
          >
            <Send size={13} />
            Send
          </button>
        )}
      </div>
    </div>
  );
}
