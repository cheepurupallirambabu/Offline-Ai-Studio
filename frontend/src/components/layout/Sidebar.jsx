import { NavLink, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  ChatCircle,
  Compass,
  Cpu,
  FileText,
  FlowArrow,
  GearSix,
  Ghost,
  House,
  Image as ImageIcon,
  Monitor,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  User,
  X,
} from '@phosphor-icons/react';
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
    `flex min-h-[44px] min-w-0 items-center gap-2 rounded-[12px] px-2.5 py-2 text-sm transition ${
      isActive
        ? 'bg-[#33C6D6]/25 font-extrabold text-[#43404F]'
        : 'font-semibold text-[#43404F]/80 hover:bg-[#FFF9F7] hover:text-[#43404F]'
    }`;

  const handleNewChat = (guest = false) => {
    createNewConversation({ guest });
    navigate('/chat');
    onClose?.();
  };

  const handleSelectConversation = async (id) => {
    await selectConversation(id);
    navigate('/chat');
    onClose?.();
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="Navigation menu">
      <div className="fixed inset-0 bg-[#43404F]/40" onClick={onClose} />
      <aside className="relative z-10 flex h-full w-[310px] max-w-[88vw] flex-col bg-[#FFFFFF] text-[#43404F]">
        <div className="flex items-center justify-between bg-[#33C6D6] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="grid h-10 w-10 place-items-center rounded-[12px] bg-[#FFD208] text-[#43404F]">
              <ChatCircle size={22} weight="fill" />
            </div>
            <div>
              <p className="text-base font-extrabold leading-tight text-[#43404F]">Offline AI</p>
              <p className="text-xs font-semibold text-[#43404F]/80">Local workspace</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="grid h-11 w-11 place-items-center rounded-[12px] bg-[#FFFFFF]/40 text-[#43404F] hover:bg-[#FFFFFF]/65"
          >
            <X size={22} weight="bold" />
          </button>
        </div>

        <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <button
              type="button"
              onClick={() => handleNewChat(false)}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-[14px] bg-[#2563EB] px-4 text-base font-extrabold text-[#FFFFFF] transition hover:bg-[#1d4ed8]"
            >
              <Plus size={20} weight="bold" />
              New Chat
            </button>
            <button
              type="button"
              onClick={() => handleNewChat(true)}
              title="Start temporary guest chat (never saved)"
              aria-label="Start temporary guest chat"
              className={`grid h-[48px] w-[48px] place-items-center rounded-[14px] border transition ${
                guestMode
                  ? 'border-[#F26B1D] bg-[#FFD208] text-[#43404F]'
                  : 'border-[#43404F]/15 bg-[#FFF9F7] text-[#43404F]'
              }`}
            >
              <Ghost size={20} weight={guestMode ? 'fill' : 'regular'} />
            </button>
          </div>

          <nav className="grid grid-cols-2 gap-1.5" aria-label="Menu navigation">
            <NavLink to="/" end className={navClass} onClick={onClose}>
              {({ isActive }) => (
                <>
                  <House size={20} weight={isActive ? 'fill' : 'regular'} />
                  Home
                </>
              )}
            </NavLink>
            <NavLink to="/explore" className={navClass} onClick={onClose}>
              {({ isActive }) => (
                <>
                  <Compass size={20} weight={isActive ? 'fill' : 'regular'} />
                  Explore
                </>
              )}
            </NavLink>
            <NavLink to="/chat" className={navClass} onClick={onClose}>
              {({ isActive }) => (
                <>
                  <ChatCircle size={20} weight={isActive ? 'fill' : 'regular'} />
                  {t('nav.chat')}
                </>
              )}
            </NavLink>
            <NavLink to="/models" className={navClass} onClick={onClose}>
              {({ isActive }) => (
                <>
                  <Cpu size={20} weight={isActive ? 'fill' : 'regular'} />
                  {t('nav.models')}
                </>
              )}
            </NavLink>
            <NavLink to="/documents" className={navClass} onClick={onClose}>
              {({ isActive }) => (
                <>
                  <FileText size={20} weight={isActive ? 'fill' : 'regular'} />
                  {t('nav.docs')}
                </>
              )}
            </NavLink>
            <NavLink to="/knowledge" className={navClass} onClick={onClose}>
              {({ isActive }) => (
                <>
                  <BookOpen size={20} weight={isActive ? 'fill' : 'regular'} />
                  {t('nav.kb')}
                </>
              )}
            </NavLink>
            <NavLink to="/studio" className={navClass} onClick={onClose}>
              {({ isActive }) => (
                <>
                  <ImageIcon size={20} weight={isActive ? 'fill' : 'regular'} />
                  {t('nav.studio')}
                </>
              )}
            </NavLink>
            <NavLink to="/workflows" className={navClass} onClick={onClose}>
              {({ isActive }) => (
                <>
                  <FlowArrow size={20} weight={isActive ? 'fill' : 'regular'} />
                  {t('nav.agents')}
                </>
              )}
            </NavLink>
            <NavLink to="/device" className={navClass} onClick={onClose}>
              {({ isActive }) => (
                <>
                  <Monitor size={20} weight={isActive ? 'fill' : 'regular'} />
                  {t('nav.device')}
                </>
              )}
            </NavLink>
            <NavLink to="/privacy" className={navClass} onClick={onClose}>
              {({ isActive }) => (
                <>
                  <ShieldCheck size={20} weight={isActive ? 'fill' : 'regular'} />
                  {t('nav.privacy')}
                </>
              )}
            </NavLink>
            <NavLink to="/profile" className={navClass} onClick={onClose}>
              {({ isActive }) => (
                <>
                  <User size={20} weight={isActive ? 'fill' : 'regular'} />
                  Profile
                </>
              )}
            </NavLink>
            <NavLink to="/settings" className={navClass} onClick={onClose}>
              {({ isActive }) => (
                <>
                  <GearSix size={20} weight={isActive ? 'fill' : 'regular'} />
                  {t('nav.settings')}
                </>
              )}
            </NavLink>
          </nav>

          <div className="space-y-3 border-t border-[#43404F]/10 pt-3">
            <div>
              <label htmlFor="sidebar-model" className="mb-1 block text-xs font-bold text-[#43404F]/75">
                Model
              </label>
              <select
                id="sidebar-model"
                value={activeModelId || ''}
                disabled={modelState === 'loading' || !installedChatModels.length}
                onChange={(e) => {
                  if (e.target.value) loadModel(e.target.value);
                }}
                className="studio-input w-full px-3 py-2 text-sm"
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
                <label htmlFor="sidebar-persona" className="text-xs font-bold text-[#43404F]/75">
                  Persona
                </label>
                <button
                  type="button"
                  onClick={onOpenPersonas}
                  className="inline-flex min-h-[32px] items-center gap-1 text-xs font-bold text-[#2563EB]"
                >
                  <SlidersHorizontal size={13} />
                  Manage
                </button>
              </div>
              <select
                id="sidebar-persona"
                value={activePersonaId}
                onChange={(e) => setActivePersonaId(e.target.value)}
                className="studio-input w-full px-3 py-2 text-sm"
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
                <label htmlFor="sidebar-rag" className="mb-1 block text-xs font-bold text-[#43404F]/75">
                  Knowledge base
                </label>
                <select
                  id="sidebar-rag"
                  value={attachedCollectionId}
                  onChange={(e) => setAttachedCollectionId(e.target.value)}
                  className="studio-input w-full px-3 py-2 text-sm"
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
      </aside>
    </div>
  );
}
