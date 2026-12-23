import { useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  Pencil,
  RotateCcw,
  Trash2,
  User,
  Volume2,
  X,
} from 'lucide-react';
import MarkdownRenderer from './MarkdownRenderer.jsx';
import CitationsList from '../rag/CitationsList.jsx';

export default function MessageItem({
  message,
  disabled,
  onCopy,
  onRegenerate,
  onEdit,
  onDelete,
  onSpeak,
}) {
  const isUser = message.role === 'user';
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.content);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content || '');
      onCopy?.();
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard failures outside secure contexts.
    }
  };

  const handleSaveEdit = (rerun) => {
    if (!draft.trim()) return;
    setEditing(false);
    onEdit(message.id, draft, rerun);
  };

  return (
    <article
      className={`group flex gap-3 rounded-xl border px-4 py-3.5 transition ${
        isUser
          ? 'ml-auto max-w-[92%] border-[var(--accent-border)] bg-[var(--accent-soft)] sm:max-w-[82%]'
          : 'studio-panel mr-auto w-full'
      }`}
    >
      <div
        className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg border ${
          isUser
            ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
            : 'border-white/10 bg-white/[0.04] text-slate-300'
        }`}
      >
        {isUser ? <User size={14} /> : <Bot size={14} />}
      </div>

      <div className="min-w-0 flex-1">
        <div className="mb-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
          <span className="font-medium text-slate-300">{isUser ? 'You' : 'Assistant'}</span>
          {message.modelId ? <span className="font-mono">{message.modelId}</span> : null}
          {message.edited ? <span>· edited</span> : null}
          {message.stopped ? <span className="text-amber-300">· stopped</span> : null}
          {message.durationMs ? <span>· {(message.durationMs / 1000).toFixed(1)}s</span> : null}
        </div>

        {editing ? (
          <div className="space-y-2">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={3}
              className="w-full rounded-xl border border-blue-400/30 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-blue-400"
              aria-label="Edit message"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleSaveEdit(true)}
                className="rounded-lg bg-blue-600 px-3 py-1 text-xs font-medium text-white hover:bg-blue-500"
              >
                Save &amp; Regenerate
              </button>
              <button
                type="button"
                onClick={() => handleSaveEdit(false)}
                className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-slate-300 hover:bg-white/[0.08]"
              >
                Save only
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraft(message.content);
                  setEditing(false);
                }}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-slate-400 hover:text-white"
              >
                <X size={12} /> Cancel
              </button>
            </div>
          </div>
        ) : isUser ? (
          <div>
            {Array.isArray(message.images) && message.images.length > 0 ? (
              <div className="mb-2 flex flex-wrap gap-2">
                {message.images.map((src, i) => (
                  <img
                    key={i}
                    src={src}
                    alt={`Attached ${i + 1}`}
                    className="max-h-40 rounded-xl border border-white/10 object-cover"
                  />
                ))}
              </div>
            ) : null}
            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-100">
              {message.content}
            </p>
          </div>
        ) : (
          <>
            {message.thinking ? (
              <details className="mb-2 rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 text-xs text-slate-300">
                <summary className="cursor-pointer select-none text-[11px] font-medium text-slate-400">
                  Reasoning process
                </summary>
                <p className="mt-1.5 whitespace-pre-wrap leading-relaxed text-slate-400">
                  {message.thinking}
                </p>
              </details>
            ) : null}
            {message.content ? (
              <MarkdownRenderer content={message.content} />
            ) : message.streaming ? (
              <div className="flex items-center gap-1.5 py-2 text-xs text-slate-400">
                <span className="size-1.5 animate-bounce rounded-full bg-[var(--accent)] [animation-delay:-0.2s]" />
                <span className="size-1.5 animate-bounce rounded-full bg-[var(--accent)] opacity-70 [animation-delay:-0.1s]" />
                <span className="size-1.5 animate-bounce rounded-full bg-[var(--accent)] opacity-45" />
                <span className="ml-1">Thinking…</span>
              </div>
            ) : null}
            {message.streaming && message.content ? (
              <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse rounded-sm bg-[var(--accent)] align-middle" />
            ) : null}
            {message.error ? (
              <p className="mt-2 rounded-xl border border-rose-400/20 bg-rose-500/10 p-2.5 text-xs text-rose-200">
                {message.error}
              </p>
            ) : null}
            <CitationsList citations={message.citations} />
          </>
        )}

        {!message.streaming && !editing ? (
          <div className="mt-2 flex flex-wrap items-center gap-1 opacity-80 transition sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-slate-400 hover:bg-white/[0.06] hover:text-white"
              aria-label="Copy message"
            >
              {copied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            {isUser ? (
              <button
                type="button"
                onClick={() => {
                  setDraft(message.content);
                  setEditing(true);
                }}
                disabled={disabled}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-slate-400 hover:bg-white/[0.06] hover:text-white disabled:opacity-40"
                aria-label="Edit message"
              >
                <Pencil size={12} />
                Edit
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onRegenerate(message.id)}
                  disabled={disabled}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-slate-400 hover:bg-white/[0.06] hover:text-white disabled:opacity-40"
                  aria-label="Regenerate response"
                >
                  <RotateCcw size={12} />
                  Regenerate
                </button>
                {onSpeak && message.content ? (
                  <button
                    type="button"
                    onClick={() => onSpeak(message.content)}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-slate-400 hover:bg-white/[0.06] hover:text-white"
                    aria-label="Read response aloud"
                  >
                    <Volume2 size={12} />
                    Read aloud
                  </button>
                ) : null}
              </>
            )}
            <button
              type="button"
              onClick={() => onDelete(message.id)}
              disabled={disabled}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-slate-400 hover:bg-rose-500/15 hover:text-rose-300 disabled:opacity-40"
              aria-label="Delete message"
            >
              <Trash2 size={12} />
              Delete
            </button>
          </div>
        ) : null}
      </div>
    </article>
  );
}
