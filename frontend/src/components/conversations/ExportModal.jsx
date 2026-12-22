import { useState } from 'react';
import { Download, Save, X } from 'lucide-react';
import { useChat } from '../../hooks/useChat.js';
import { exportConversation, getConversation } from '../../services/conversationService.js';
import { useDevice } from '../../hooks/useDevice.js';

export default function ExportModal({ conversation, onClose }) {
  const { updateConversationMeta } = useChat();
  const { device } = useDevice();

  const [title, setTitle] = useState(conversation?.title || '');
  const [folder, setFolder] = useState(conversation?.folder || '');
  const [tagsText, setTagsText] = useState((conversation?.tags || []).join(', '));
  const [notice, setNotice] = useState(null);

  if (!conversation) return null;

  const handleSaveMeta = async (e) => {
    e.preventDefault();
    const tags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    await updateConversationMeta(conversation.id, {
      title: title.trim() || conversation.title,
      folder: folder.trim(),
      tags,
    });
    setNotice('Details saved.');
  };

  const handleExport = async (format) => {
    const full =
      conversation.messages?.length
        ? conversation
        : await getConversation(conversation.id, { preferLocal: Boolean(device?.isMobile) });
    if (!full) {
      setNotice('Could not load conversation messages for export.');
      return;
    }
    await exportConversation(full, format);
    setNotice(`Exported as ${format.toUpperCase()}.`);
  };

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-slate-950 p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="export-modal-title" className="text-base font-semibold text-white">
            Conversation details &amp; export
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSaveMeta} className="mb-5 space-y-3">
          <label className="block text-xs text-slate-400">
            Title
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-blue-400"
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs text-slate-400">
              Folder
              <input
                type="text"
                value={folder}
                onChange={(e) => setFolder(e.target.value)}
                placeholder="e.g. Work, Study"
                className="mt-1 w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-blue-400"
              />
            </label>
            <label className="block text-xs text-slate-400">
              Tags (comma-separated)
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="ai, notes"
                className="mt-1 w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-blue-400"
              />
            </label>
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/15"
          >
            <Save size={13} /> Save details
          </button>
        </form>

        <div className="border-t border-white/8 pt-4">
          <p className="mb-2.5 text-xs font-medium text-slate-400">Export format</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {['txt', 'json', 'md', 'pdf'].map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => handleExport(fmt)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] py-2 text-xs font-medium uppercase text-slate-200 hover:border-blue-400/35 hover:bg-blue-500/15"
              >
                <Download size={12} /> {fmt}
              </button>
            ))}
          </div>
        </div>

        {notice ? <p className="mt-3 text-xs text-emerald-300">{notice}</p> : null}
      </div>
    </div>
  );
}
