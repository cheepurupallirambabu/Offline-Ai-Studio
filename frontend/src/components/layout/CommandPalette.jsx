import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Cpu,
  FileText,
  Ghost,
  Image,
  Lock,
  MessageSquarePlus,
  MessageSquareText,
  MonitorSmartphone,
  Moon,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Workflow,
} from 'lucide-react';
import { useChat } from '../../hooks/useChat.js';
import { useSettings } from '../../hooks/useSettings.js';
import { useSecurity } from '../../hooks/useSecurity.js';

export default function CommandPalette({ open, onClose }) {
  const navigate = useNavigate();
  const { createNewConversation } = useChat();
  const { settings, updateSettings, t } = useSettings();
  const { hasLock, lockNow } = useSecurity();
  const [query, setQuery] = useState('');

  const actions = useMemo(
    () => [
      { id: 'chat', label: t('nav.chat'), icon: MessageSquareText, run: () => navigate('/') },
      { id: 'models', label: t('nav.models'), icon: Cpu, run: () => navigate('/models') },
      { id: 'docs', label: t('nav.docs'), icon: FileText, run: () => navigate('/documents') },
      { id: 'kb', label: t('nav.kb'), icon: BookOpen, run: () => navigate('/knowledge') },
      { id: 'studio', label: t('nav.studio'), icon: Image, run: () => navigate('/studio') },
      { id: 'agents', label: t('nav.agents'), icon: Workflow, run: () => navigate('/workflows') },
      { id: 'device', label: t('nav.device'), icon: MonitorSmartphone, run: () => navigate('/device') },
      { id: 'privacy', label: t('nav.privacy'), icon: ShieldCheck, run: () => navigate('/privacy') },
      { id: 'settings', label: t('nav.settings'), icon: Settings, run: () => navigate('/settings') },
      {
        id: 'new-chat',
        label: 'New Chat (Ctrl+Shift+N)',
        icon: MessageSquarePlus,
        run: () => {
          createNewConversation({ guest: false });
          navigate('/');
        },
      },
      {
        id: 'guest-chat',
        label: 'Start Temporary Guest Chat',
        icon: Ghost,
        run: () => {
          createNewConversation({ guest: true });
          navigate('/');
        },
      },
      {
        id: 'toggle-theme',
        label: `Switch to ${settings.theme === 'dark' ? 'Light' : 'Dark'} Theme`,
        icon: settings.theme === 'dark' ? Sun : Moon,
        run: () => updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' }),
      },
      ...(hasLock ? [{ id: 'lock', label: 'Lock App Now', icon: Lock, run: () => lockNow() }] : []),
    ],
    [createNewConversation, hasLock, lockNow, navigate, settings.theme, t, updateSettings],
  );

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const filtered = q ? actions.filter((a) => a.label.toLowerCase().includes(q)) : actions;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-start justify-center bg-black/65 px-4 pt-20 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-white/15 bg-slate-950 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-white/10 px-4 py-3">
          <Search size={16} className="text-slate-400" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to page or action…"
            className="w-full bg-transparent text-sm text-white outline-none placeholder-slate-500"
          />
          <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">Esc</kbd>
        </div>
        <div className="max-h-72 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">No matching commands.</p>
          ) : (
            filtered.map((action) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.id}
                  type="button"
                  onClick={() => {
                    action.run();
                    setQuery('');
                    onClose();
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs text-slate-200 transition hover:bg-blue-500/20 hover:text-white"
                >
                  <Icon size={15} className="text-blue-400" />
                  <span>{action.label}</span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
