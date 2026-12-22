import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Cpu, Sparkles, Square, Trash2 } from 'lucide-react';
import { useChat } from '../hooks/useChat.js';
import { useModels } from '../hooks/useModels.js';
import { useVoice } from '../hooks/useVoice.js';
import MessageItem from '../components/chat/MessageItem.jsx';
import Composer from '../components/chat/Composer.jsx';
import ModelControls from '../components/chat/ModelControls.jsx';
import FallbackOfferModal from '../components/models/FallbackOfferModal.jsx';
import DownloadConfirmModal from '../components/models/DownloadConfirmModal.jsx';
import WebGpuNoticeBanner from '../components/layout/WebGpuNoticeBanner.jsx';
import VoiceControlsModal from '../components/voice/VoiceControlsModal.jsx';

const STARTER_PROMPTS = [
  'Explain how attention works in transformers with the equation in LaTeX.',
  'Write a clean JavaScript debounce function with TypeScript-free JSDoc.',
  'Create a comparison table of SQLite vs IndexedDB for offline apps.',
  'Summarize the pros and cons of running LLMs locally on Windows and Android.',
];

export default function ChatPage({ draft, setDraft, onOpenExport }) {
  const {
    messages,
    isStreaming,
    streamError,
    setStreamError,
    sendMessage,
    stopGeneration,
    regenerateMessage,
    editUserMessage,
    deleteMessage,
    clearConversation,
    activePersona,
    guestMode,
    activeConversation,
  } = useChat();

  const {
    activeModelId,
    modelState,
    storageSummary,
    fallbackOffer,
    dismissFallbackOffer,
    loadModel,
    downloadModel,
  } = useModels();

  const voice = useVoice();
  const [controlsOpen, setControlsOpen] = useState(false);
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [attachedImages, setAttachedImages] = useState([]);
  const [confirmModel, setConfirmModel] = useState(null);
  const bottomRef = useRef(null);
  const lastSpokenIdRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: isStreaming ? 'auto' : 'smooth' });
  }, [messages, isStreaming]);

  useEffect(() => {
    if (!voice.handsFree || isStreaming || !messages.length) return;
    const last = messages[messages.length - 1];
    if (last.role === 'assistant' && last.content && !last.streaming && last.id !== lastSpokenIdRef.current) {
      lastSpokenIdRef.current = last.id;
      voice.speak(last.content);
    }
  }, [isStreaming, messages, voice]);

  const handleSend = async (text) => {
    const imagePayload = attachedImages.map((img) => img.dataUrl);
    setDraft('');
    setAttachedImages([]);
    await sendMessage(text, { images: imagePayload });
  };

  const handleAcceptFallback = async (suggestedModel) => {
    dismissFallbackOffer();
    if (suggestedModel.installed) {
      await loadModel(suggestedModel.id);
    } else {
      setConfirmModel(suggestedModel);
    }
  };

  const ready = Boolean(activeModelId && modelState === 'ready');

  return (
    <div className="flex h-[calc(100vh-4.25rem)] flex-col">
      <WebGpuNoticeBanner />
      {!ready ? (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/20 bg-amber-400/[0.06] px-4 py-2.5 text-xs text-amber-100">
          <div className="flex items-center gap-2">
            <AlertTriangle size={15} className="shrink-0 text-amber-300" />
            <span>
              No model is loaded yet. Pick an installed model in the sidebar or open Models to load/download one.
            </span>
          </div>
          <Link
            to="/models"
            className="inline-flex items-center gap-1 rounded-lg border border-amber-300/30 bg-amber-400/15 px-3 py-1 font-medium text-amber-100 hover:bg-amber-400/25"
          >
            <Cpu size={13} />
            Open Models
          </Link>
        </div>
      ) : null}

      {voice.voiceError ? (
        <div className="mb-3 flex items-center justify-between gap-3 rounded-2xl border border-amber-400/20 bg-amber-400/[0.06] px-4 py-2 text-xs text-amber-100">
          <span>{voice.voiceError}</span>
          <button
            type="button"
            onClick={() => voice.setVoiceError(null)}
            className="shrink-0 underline hover:text-white"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {voice.handsFree ? (
        <div className="mb-3 flex items-center justify-between gap-3 rounded-2xl border border-emerald-400/25 bg-emerald-400/10 px-4 py-2 text-xs text-emerald-200">
          <span>Hands-free voice mode active — assistant replies will be read aloud automatically.</span>
          <button
            type="button"
            onClick={voice.stopHandsFree}
            className="inline-flex items-center gap-1 rounded-lg bg-rose-500/25 px-2.5 py-1 font-medium text-rose-100"
          >
            <Square size={10} /> Stop
          </button>
        </div>
      ) : null}

      {streamError ? (
        <div className="mb-3 flex items-center justify-between gap-3 rounded-2xl border border-rose-400/20 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
          <span>{streamError}</span>
          <button
            type="button"
            onClick={() => setStreamError(null)}
            className="shrink-0 underline hover:text-white"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      <div className="flex-1 overflow-y-auto pr-1">
        {messages.length === 0 ? (
          <div className="mx-auto flex h-full max-w-2xl flex-col items-center justify-center px-2 py-8 text-center">
            <div className="mb-4 grid size-14 place-items-center rounded-2xl bg-gradient-to-br from-blue-500/25 to-violet-500/25 text-blue-300 shadow-lg shadow-blue-950/30">
              <Sparkles size={26} />
            </div>
            <h1 className="mb-2 text-2xl font-semibold tracking-tight text-white">
              Welcome to Offline AI Studio
            </h1>
            <p className="mb-6 max-w-md text-sm text-slate-400">
              Private local inference with streaming responses, Markdown, KaTeX math, syntax highlighting, and{' '}
              <span className="text-slate-200">{activePersona.name}</span> persona active.
            </p>
            <div className="grid w-full gap-2.5 sm:grid-cols-2">
              {STARTER_PROMPTS.map((starter) => (
                <button
                  key={starter}
                  type="button"
                  onClick={() => setDraft(starter)}
                  className="rounded-2xl border border-white/8 bg-white/[0.03] p-3.5 text-left text-xs leading-relaxed text-slate-300 transition hover:border-blue-400/30 hover:bg-white/[0.06] hover:text-white"
                >
                  {starter}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-4 pb-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
              <div className="flex items-center gap-2">
                <span>
                  Persona: <strong className="text-slate-300">{activePersona.name}</strong> ·{' '}
                  {messages.length} message(s)
                </span>
                {guestMode ? (
                  <span className="rounded-full border border-amber-400/25 bg-amber-400/10 px-2 py-0.5 text-[10px] font-medium text-amber-200">
                    Guest chat · not saved
                  </span>
                ) : null}
              </div>
              <div className="flex items-center gap-2">
                {!guestMode && activeConversation ? (
                  <button
                    type="button"
                    onClick={() => onOpenExport?.(activeConversation)}
                    className="rounded-lg px-2 py-1 text-slate-400 hover:bg-white/[0.06] hover:text-white"
                  >
                    Export / Details
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={clearConversation}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                >
                  <Trash2 size={12} /> Clear chat
                </button>
              </div>
            </div>
            {messages.map((message) => (
              <MessageItem
                key={message.id}
                message={message}
                disabled={isStreaming}
                onRegenerate={regenerateMessage}
                onEdit={editUserMessage}
                onDelete={deleteMessage}
                onSpeak={voice.speak}
              />
            ))}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      <div className="mx-auto w-full max-w-3xl pt-2 pb-[env(safe-area-inset-bottom)]">
        <ModelControls open={controlsOpen} onClose={() => setControlsOpen(false)} />
        <Composer
          value={draft}
          onChange={setDraft}
          onSend={handleSend}
          onStop={stopGeneration}
          isStreaming={isStreaming}
          controlsOpen={controlsOpen}
          onToggleControls={() => setControlsOpen((prev) => !prev)}
          disabled={!ready}
          voice={voice}
          onOpenVoiceModal={() => setVoiceModalOpen(true)}
          attachedImages={attachedImages}
          onAttachImage={(img) => setAttachedImages((prev) => [...prev.slice(0, 3), img])}
          onRemoveImage={(idx) => setAttachedImages((prev) => prev.filter((_, i) => i !== idx))}
          onError={(msg) => setStreamError(msg)}
        />
      </div>

      <VoiceControlsModal
        open={voiceModalOpen}
        onClose={() => setVoiceModalOpen(false)}
        voice={voice}
      />

      <FallbackOfferModal
        offer={fallbackOffer}
        onAccept={handleAcceptFallback}
        onDismiss={dismissFallbackOffer}
      />

      <DownloadConfirmModal
        model={confirmModel}
        action="download"
        storageSummary={storageSummary}
        onConfirm={async (m) => {
          setConfirmModel(null);
          await downloadModel(m.id);
        }}
        onCancel={() => setConfirmModel(null)}
      />
    </div>
  );
}
