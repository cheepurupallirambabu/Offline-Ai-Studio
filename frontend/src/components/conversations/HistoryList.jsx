import { useState } from 'react';
import {
  Archive,
  Download,
  Folder,
  Pin,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import { useChat } from '../../hooks/useChat.js';

export default function HistoryList({ onSelectConversation, onOpenExport, onOpenBackup }) {
  const {
    conversations,
    activeConversationId,
    storageBackend,
    filters,
    setFilters,
    allFolders,
    updateConversationMeta,
    deleteConversationById,
  } = useChat();
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 border-t border-white/8 pt-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
          History ({conversations.length})
        </span>
        <div className="flex items-center gap-1">
          <span className="rounded bg-white/[0.04] px-1.5 py-0.5 text-[9px] uppercase text-slate-500">
            {storageBackend}
          </span>
          <button
            type="button"
            onClick={onOpenBackup}
            title="Backup / Restore workspace"
            aria-label="Backup or restore workspace"
            className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <Archive size={12} />
          </button>
        </div>
      </div>

      <div className="relative">
        <Search size={12} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
        <input
          type="search"
          value={filters.q}
          onChange={(e) => setFilters((prev) => ({ ...prev, q: e.target.value }))}
          placeholder="Search conversations…"
          aria-label="Search conversation history"
          className="w-full rounded-lg border border-white/10 bg-slate-900/90 py-1.5 pl-7 pr-2 text-xs text-white placeholder-slate-500 outline-none focus:border-blue-400"
        />
      </div>

      <div className="flex flex-wrap items-center gap-1">
        <button
          type="button"
          onClick={() => setFilters((prev) => ({ ...prev, pinned: false, favorite: false }))}
          className={`rounded-md px-2 py-0.5 text-[10px] ${
            !filters.pinned && !filters.favorite
              ? 'bg-blue-500/20 text-blue-200'
              : 'bg-white/[0.04] text-slate-400 hover:text-white'
          }`}
        >
          All
        </button>
        <button
          type="button"
          onClick={() => setFilters((prev) => ({ ...prev, pinned: !prev.pinned }))}
          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] ${
            filters.pinned
              ? 'bg-amber-500/20 text-amber-200'
              : 'bg-white/[0.04] text-slate-400 hover:text-white'
          }`}
        >
          <Pin size={9} /> Pinned
        </button>
        <button
          type="button"
          onClick={() => setFilters((prev) => ({ ...prev, favorite: !prev.favorite }))}
          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] ${
            filters.favorite
              ? 'bg-violet-500/20 text-violet-200'
              : 'bg-white/[0.04] text-slate-400 hover:text-white'
          }`}
        >
          <Star size={9} /> Starred
        </button>
      </div>

      {allFolders.length > 0 ? (
        <select
          value={filters.folder}
          onChange={(e) => setFilters((prev) => ({ ...prev, folder: e.target.value }))}
          aria-label="Filter by folder"
          className="w-full rounded-lg border border-white/10 bg-slate-900 px-2 py-1 text-[11px] text-slate-300 outline-none focus:border-blue-400"
        >
          <option value="">All folders</option>
          {allFolders.map((folder) => (
            <option key={folder} value={folder}>
              {folder}
            </option>
          ))}
        </select>
      ) : null}

      <div className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-0.5">
        {conversations.length === 0 ? (
          <p className="py-3 text-center text-[11px] text-slate-500">No saved conversations yet.</p>
        ) : (
          conversations.map((conv) => {
            const active = conv.id === activeConversationId;
            return (
              <div
                key={conv.id}
                className={`group rounded-xl border p-2 transition ${
                  active
                    ? 'border-blue-400/35 bg-blue-500/15'
                    : 'border-transparent bg-white/[0.02] hover:border-white/10 hover:bg-white/[0.05]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectConversation(conv.id)}
                  className="block w-full text-left"
                >
                  <div className="flex items-center gap-1.5">
                    {conv.pinned ? <Pin size={10} className="shrink-0 text-amber-300" /> : null}
                    <span className="truncate text-xs font-medium text-slate-100">{conv.title}</span>
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px] text-slate-500">
                    {conv.folder ? (
                      <span className="inline-flex items-center gap-0.5">
                        <Folder size={9} />
                        {conv.folder}
                      </span>
                    ) : null}
                    <span>{conv.messageCount || 0} msgs</span>
                  </div>
                </button>

                <div className="mt-1.5 flex items-center justify-end gap-1 opacity-80 sm:opacity-0 sm:group-hover:opacity-100">
                  <button
                    type="button"
                    onClick={() => updateConversationMeta(conv.id, { pinned: !conv.pinned })}
                    title={conv.pinned ? 'Unpin' : 'Pin'}
                    aria-label={conv.pinned ? `Unpin ${conv.title}` : `Pin ${conv.title}`}
                    className={`rounded p-1 hover:bg-white/10 ${conv.pinned ? 'text-amber-300' : 'text-slate-500'}`}
                  >
                    <Pin size={11} />
                  </button>
                  <button
                    type="button"
                    onClick={() => updateConversationMeta(conv.id, { favorite: !conv.favorite })}
                    title={conv.favorite ? 'Remove favorite' : 'Favorite'}
                    aria-label={conv.favorite ? `Unstar ${conv.title}` : `Star ${conv.title}`}
                    className={`rounded p-1 hover:bg-white/10 ${conv.favorite ? 'text-violet-300' : 'text-slate-500'}`}
                  >
                    <Star size={11} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenExport(conv)}
                    title="Manage & export"
                    aria-label={`Manage or export ${conv.title}`}
                    className="rounded p-1 text-slate-500 hover:bg-white/10 hover:text-white"
                  >
                    <Download size={11} />
                  </button>
                  {confirmDeleteId === conv.id ? (
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDeleteId(null);
                        deleteConversationById(conv.id);
                      }}
                      className="rounded bg-rose-600 px-1.5 py-0.5 text-[10px] text-white"
                    >
                      Confirm
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(conv.id)}
                      title="Delete conversation"
                      aria-label={`Delete ${conv.title}`}
                      className="rounded p-1 text-slate-500 hover:bg-rose-500/20 hover:text-rose-300"
                    >
                      <Trash2 size={11} />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
