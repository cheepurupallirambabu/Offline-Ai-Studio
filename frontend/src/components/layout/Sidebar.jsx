import { NavLink, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Cpu,
  FileText,
  Ghost,
  Image,
  MessageSquarePlus,
  MessageSquareText,
  MonitorSmartphone,
  Settings,
  Settings2,
  ShieldCheck,
  Sparkles,
  Workflow,
  X,
} from 'lucide-react';
import { useChat } from '../../hooks/useChat.js';
import { useModels } from '../../hooks/useModels.js';
import { useSettings } from '../../hooks/useSettings.js';
import HistoryList from '../conversations/HistoryList.jsx';

export default function Sidebar({
  open,
  onClose,
  onOpenPersonas,
  onOpenExport,
  onOpenBackup,
}) {
  const {
    createNewConversation,
    selectConversation,
    guestMode,
    personas,
    activePersonaId,
    setActivePersonaId,
    attachedCollectionId,
    setAttachedCollectionId,
    ragCollections,
  } = useChat();
  const { models, activeModelId, modelState, loadModel } = useModels();
  const { t } = useSettings();
  const navigate = useNavigate();

  const installedChatModels = models.filter(
    (m) => m.installed && m.category === 'chat' && m.engine !== 'external',
  );

  const navClass = ({ isActive }) =>
    `flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
      isActive
        ? 'bg-gradient-to-r from-blue-500/20 to-violet-500/15 text-white border border-blue-400/25'
        : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-100 border border-transparent'
    }`;

  const handleNewChat = (guest = false) => {
    createNewConversation({ guest });
    navigate('/');
    onClose?.();
  };

  const handleSelectConversation = async (id) => {
    await selectConversation(id);
    navigate('/');
    onClose?.();
  };

  const content = (
    <div className="flex h-full max-h-screen flex-col gap-3 p-3.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="grid size-8 place-items-center rounded-xl bg-gradient-to-br from-blue-500 to-violet-600 text-white shadow-lg shadow-blue-900/40">
            <Sparkles size={15} />
          </div>
          <span className="bg-gradient-to-r from-blue-300 to-violet-300 bg-clip-text text-sm font-semibold tracking-tight text-transparent">
            Offline AI Studio
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sidebar"
          className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
        >
          <X size={16} />
        </button>
      </div>

      <div className="grid grid-cols-[1fr_auto] gap-1.5">
        <button
          type="button"
          onClick={() => handleNewChat(false)}
          className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-3 py-2 text-xs font-medium text-white shadow-lg shadow-blue-950/40 transition hover:from-blue-500 hover:to-violet-500"
        >
          <MessageSquarePlus size={14} />
          New Chat
        </button>
        <button
          type="button"
          onClick={() => handleNewChat(true)}
          title="Start temporary guest chat (never saved)"
          aria-label="Start temporary guest chat"
          className={`grid place-items-center rounded-xl border px-2.5 py-2 transition ${
            guestMode
              ? 'border-amber-400/35 bg-amber-400/15 text-amber-200'
              : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/10'
          }`}
        >
          <Ghost size={14} />
        </button>
      </div>

      <nav className="grid grid-cols-2 gap-1" aria-label="Primary navigation">
        <NavLink to="/" end className={navClass} onClick={onClose}>
          <MessageSquareText size={13} />
          {t('nav.chat')}
        </NavLink>
        <NavLink to="/models" className={navClass} onClick={onClose}>
          <Cpu size={13} />
          {t('nav.models')}
        </NavLink>
        <NavLink to="/documents" className={navClass} onClick={onClose}>
          <FileText size={13} />
          {t('nav.docs')}
        </NavLink>
        <NavLink to="/knowledge" className={navClass} onClick={onClose}>
          <BookOpen size={13} />
          {t('nav.kb')}
        </NavLink>
        <NavLink to="/studio" className={navClass} onClick={onClose}>
          <Image size={13} />
          {t('nav.studio')}
        </NavLink>
        <NavLink to="/workflows" className={navClass} onClick={onClose}>
          <Workflow size={13} />
          {t('nav.agents')}
        </NavLink>
        <NavLink to="/device" className={navClass} onClick={onClose}>
          <MonitorSmartphone size={13} />
          {t('nav.device')}
        </NavLink>
        <NavLink to="/privacy" className={navClass} onClick={onClose}>
          <ShieldCheck size={13} />
          {t('nav.privacy')}
        </NavLink>
        <NavLink to="/settings" className={`${navClass} col-span-2`} onClick={onClose}>
          <Settings size={13} />
          {t('nav.settings')}
        </NavLink>
      </nav>

      <div className="space-y-2 border-t border-white/8 pt-2.5">
        <div>
          <label
            htmlFor="sidebar-model"
            className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-slate-500"
          >
            Model
          </label>
          <select
            id="sidebar-model"
            value={activeModelId || ''}
            disabled={modelState === 'loading' || !installedChatModels.length}
            onChange={(e) => {
              if (e.target.value) loadModel(e.target.value);
            }}
            className="w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-white outline-none focus:border-blue-400"
          >
            <option value="">
              {installedChatModels.length ? 'Select a model…' : 'No models installed'}
            </option>
            {installedChatModels.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <label
              htmlFor="sidebar-persona"
              className="text-[10px] font-medium uppercase tracking-wider text-slate-500"
            >
              Persona
            </label>
            <button
              type="button"
              onClick={onOpenPersonas}
              className="inline-flex items-center gap-1 text-[10px] text-blue-400 hover:text-blue-300"
            >
              <Settings2 size={10} />
              Manage
            </button>
          </div>
          <select
            id="sidebar-persona"
            value={activePersonaId}
            onChange={(e) => setActivePersonaId(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-white outline-none focus:border-blue-400"
          >
            {personas.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        {ragCollections.length > 0 ? (
          <div>
            <label
              htmlFor="sidebar-rag"
              className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-slate-500"
            >
              Knowledge Base
            </label>
            <select
              id="sidebar-rag"
              value={attachedCollectionId}
              onChange={(e) => setAttachedCollectionId(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-white outline-none focus:border-blue-400"
            >
              <option value="">None attached</option>
              {ragCollections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.chunkCount} chunks)
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </div>

      <HistoryList
        onSelectConversation={handleSelectConversation}
        onOpenExport={(conv) => {
          onOpenExport?.(conv);
          onClose?.();
        }}
        onOpenBackup={() => {
          onOpenBackup?.();
          onClose?.();
        }}
      />
    </div>
  );

  return (
    <>
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-white/8 bg-slate-950/65 backdrop-blur-xl lg:block">
        {content}
      </aside>
      {open ? (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] border-r border-white/10 bg-slate-950 shadow-2xl">
            {content}
          </aside>
        </div>
      ) : null}
    </>
  );
}
