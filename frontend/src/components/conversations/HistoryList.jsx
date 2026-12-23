import { useState } from 'react';
import {
  Archive,
  DownloadSimple,
  Folder,
  MagnifyingGlass,
  PushPin,
  Star,
  Trash,
  X,
} from '@phosphor-icons/react';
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

  const hasActiveFilter = Boolean(
    filters.q?.trim() || filters.folder || filters.pinned || filters.favorite,
  );

  return (
    <div className="flex shrink-0 flex-col gap-2.5 border-t border-[#43404F]/10 pt-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-extrabold text-[#43404F]">
          History ({conversations.length})
        </span>
        <div className="flex items-center gap-1.5">
          <span className="rounded-md bg-[#33C6D6]/20 px-2 py-0.5 text-[11px] font-bold uppercase text-[#43404F]">
            {storageBackend}
          </span>
          <button
            type="button"
            onClick={onOpenBackup}
            title="Backup / Restore workspace"
            aria-label="Backup or restore workspace"
            className="grid h-8 w-8 place-items-center rounded-[10px] text-[#43404F]/75 transition hover:bg-[#FFF9F7] hover:text-[#43404F]"
          >
            <Archive size={16} weight="regular" />
          </button>
        </div>
      </div>

      <div className="relative">
        <MagnifyingGlass
          size={16}
          weight="regular"
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#43404F]/55"
        />
        <input
          type="search"
          value={filters.q}
          onChange={(e) => setFilters((prev) => ({ ...prev, q: e.target.value }))}
          placeholder="Search conversations…"
          aria-label="Search conversation history"
          className="studio-input w-full py-2 pl-9 pr-9 text-sm font-semibold"
        />
        {filters.q ? (
          <button
            type="button"
            onClick={() => setFilters((prev) => ({ ...prev, q: '' }))}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-md text-[#43404F]/60 hover:bg-[#FFF9F7] hover:text-[#43404F]"
          >
            <X size={14} weight="bold" />
          </button>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setFilters((prev) => ({ ...prev, pinned: false, favorite: false }))}
          className={`min-h-[32px] rounded-full px-3 text-xs font-bold transition ${
            !filters.pinned && !filters.favorite
              ? 'bg-[#33C6D6] text-[#43404F]'
              : 'border border-[#43404F]/12 bg-[#FFF9F7] text-[#43404F]/80 hover:text-[#43404F]'
          }`}
        >
          All
        </button>
        <button
          type="button"
          onClick={() => setFilters((prev) => ({ ...prev, pinned: !prev.pinned }))}
          className={`inline-flex min-h-[32px] items-center gap-1 rounded-full px-3 text-xs font-bold transition ${
            filters.pinned
              ? 'bg-[#FFD208] text-[#43404F]'
              : 'border border-[#43404F]/12 bg-[#FFF9F7] text-[#43404F]/80 hover:text-[#43404F]'
          }`}
        >
          <PushPin size={12} weight={filters.pinned ? 'fill' : 'regular'} /> Pinned
        </button>
        <button
          type="button"
          onClick={() => setFilters((prev) => ({ ...prev, favorite: !prev.favorite }))}
          className={`inline-flex min-h-[32px] items-center gap-1 rounded-full px-3 text-xs font-bold transition ${
            filters.favorite
              ? 'bg-[#F26B1D] text-[#43404F]'
              : 'border border-[#43404F]/12 bg-[#FFF9F7] text-[#43404F]/80 hover:text-[#43404F]'
          }`}
        >
          <Star size={12} weight={filters.favorite ? 'fill' : 'regular'} /> Starred
        </button>
      </div>

      {allFolders.length > 0 ? (
        <select
          value={filters.folder}
          onChange={(e) => setFilters((prev) => ({ ...prev, folder: e.target.value }))}
          aria-label="Filter by folder"
          className="studio-input w-full px-2.5 py-1.5 text-xs font-semibold"
        >
          <option value="">All folders</option>
          {allFolders.map((folder) => (
            <option key={folder} value={folder}>
              {folder}
            </option>
          ))}
        </select>
      ) : null}

      <div className="space-y-1.5 pr-0.5">
        {conversations.length === 0 ? (
          <div className="rounded-[12px] border border-[#43404F]/10 bg-[#FFF9F7] px-3 py-4 text-center">
            <p className="text-xs font-bold text-[#43404F]/80">
              {hasActiveFilter ? 'No matching conversations found.' : 'No saved conversations yet.'}
            </p>
            {hasActiveFilter ? (
              <button
                type="button"
                onClick={() =>
                  setFilters((prev) => ({ ...prev, q: '', folder: '', pinned: false, favorite: false }))
                }
                className="mt-2 text-xs font-extrabold text-[#2563EB] hover:underline"
              >
                Clear filters
              </button>
            ) : null}
          </div>
        ) : (
          conversations.map((conv) => {
            const active = conv.id === activeConversationId;
            return (
              <div
                key={conv.id}
                className={`rounded-[12px] border p-2.5 transition ${
                  active
                    ? 'border-[#33C6D6] bg-[#33C6D6]/18'
                    : 'border-[#43404F]/10 bg-[#FFF9F7] hover:border-[#33C6D6]/60'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectConversation(conv.id)}
                  className="block w-full text-left"
                >
                  <div className="flex items-center gap-1.5">
                    {conv.pinned ? (
                      <PushPin size={12} weight="fill" className="shrink-0 text-[#F26B1D]" />
                    ) : null}
                    <span className="truncate text-sm font-bold text-[#43404F]">{conv.title}</span>
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#43404F]/65">
                    {conv.folder ? (
                      <span className="inline-flex items-center gap-0.5">
                        <Folder size={11} />
                        {conv.folder}
                      </span>
                    ) : null}
                    <span>{conv.messageCount || 0} msgs</span>
                  </div>
                </button>

                <div className="mt-1.5 flex items-center justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => updateConversationMeta(conv.id, { pinned: !conv.pinned })}
                    title={conv.pinned ? 'Unpin' : 'Pin'}
                    aria-label={conv.pinned ? `Unpin ${conv.title}` : `Pin ${conv.title}`}
                    className={`grid h-7 w-7 place-items-center rounded-md hover:bg-[#FFFFFF] ${
                      conv.pinned ? 'text-[#F26B1D]' : 'text-[#43404F]/60'
                    }`}
                  >
                    <PushPin size={13} weight={conv.pinned ? 'fill' : 'regular'} />
                  </button>
                  <button
                    type="button"
                    onClick={() => updateConversationMeta(conv.id, { favorite: !conv.favorite })}
                    title={conv.favorite ? 'Remove favorite' : 'Favorite'}
                    aria-label={conv.favorite ? `Unstar ${conv.title}` : `Star ${conv.title}`}
                    className={`grid h-7 w-7 place-items-center rounded-md hover:bg-[#FFFFFF] ${
                      conv.favorite ? 'text-[#2563EB]' : 'text-[#43404F]/60'
                    }`}
                  >
                    <Star size={13} weight={conv.favorite ? 'fill' : 'regular'} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenExport(conv)}
                    title="Manage & export"
                    aria-label={`Manage or export ${conv.title}`}
                    className="grid h-7 w-7 place-items-center rounded-md text-[#43404F]/60 hover:bg-[#FFFFFF] hover:text-[#43404F]"
                  >
                    <DownloadSimple size={13} weight="regular" />
                  </button>
                  {confirmDeleteId === conv.id ? (
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDeleteId(null);
                        deleteConversationById(conv.id);
                      }}
                      className="rounded-md bg-[#F26B1D] px-2 py-0.5 text-xs font-extrabold text-[#43404F]"
                    >
                      Confirm
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(conv.id)}
                      title="Delete conversation"
                      aria-label={`Delete ${conv.title}`}
                      className="grid h-7 w-7 place-items-center rounded-md text-[#43404F]/60 hover:bg-[#F26B1D]/20 hover:text-[#9A3412]"
                    >
                      <Trash size={13} weight="regular" />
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
