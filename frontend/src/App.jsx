import { useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { Download, Menu, Search, ShieldCheck, Wifi, WifiOff } from 'lucide-react';
import { useDevice } from './hooks/useDevice.js';
import { useModels } from './hooks/useModels.js';
import { useChat } from './hooks/useChat.js';
import { useOnlineStatus } from './hooks/useOnlineStatus.js';
import { usePwaInstall } from './hooks/usePwaInstall.js';
import { useSecurity } from './hooks/useSecurity.js';
import Sidebar from './components/layout/Sidebar.jsx';
import CommandPalette from './components/layout/CommandPalette.jsx';
import OnboardingWizard from './components/onboarding/OnboardingWizard.jsx';
import PersonaManagerModal from './components/chat/PersonaManagerModal.jsx';
import ExportModal from './components/conversations/ExportModal.jsx';
import BackupModal from './components/conversations/BackupModal.jsx';
import AppLockScreen from './components/security/AppLockScreen.jsx';
import ChatPage from './pages/ChatPage.jsx';
import ModelsPage from './pages/ModelsPage.jsx';
import DocumentsPage from './pages/DocumentsPage.jsx';
import KnowledgeBasePage from './pages/KnowledgeBasePage.jsx';
import ImageStudioPage from './pages/ImageStudioPage.jsx';
import WorkflowsPage from './pages/WorkflowsPage.jsx';
import DevicePage from './pages/DevicePage.jsx';
import PrivacyPage from './pages/PrivacyPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';

function AppShell() {
  const { engineCapabilities } = useDevice();
  const { activeModelId, modelState } = useModels();
  const { createNewConversation } = useChat();
  const isOnline = useOnlineStatus();
  const { canInstall, promptInstall } = usePwaInstall();
  const { strictOffline } = useSecurity();
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [personaModalOpen, setPersonaModalOpen] = useState(false);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [exportTarget, setExportTarget] = useState(null);
  const [chatDraft, setChatDraft] = useState('');

  // Global keyboard shortcuts: Ctrl+K (Command Palette), Ctrl+Shift+N (New Chat), Esc (close palette).
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        createNewConversation({ guest: false });
        navigate('/');
      } else if (e.key === 'Escape') {
        setPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [createNewConversation, navigate]);

  const executionMode =
    engineCapabilities?.executionLocation === 'on-device'
      ? 'On-device'
      : engineCapabilities?.executionLocation === 'lan-host'
        ? 'LAN Host (PC)'
        : 'Local host';

  const statusColor =
    modelState === 'ready'
      ? 'bg-emerald-400'
      : modelState === 'loading'
        ? 'bg-blue-400 animate-pulse'
        : modelState === 'error'
          ? 'bg-rose-400'
          : 'bg-slate-500';

  return (
    <div className="flex min-h-screen w-full overflow-x-hidden">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onOpenPersonas={() => setPersonaModalOpen(true)}
        onOpenExport={(conv) => setExportTarget(conv)}
        onOpenBackup={() => setBackupModalOpen(true)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-white/8 bg-slate-950/75 px-3 backdrop-blur-xl sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
              className="rounded-xl p-2 text-slate-300 hover:bg-white/10 lg:hidden"
            >
              <Menu size={18} />
            </button>

            <div className="flex min-w-0 items-center gap-2">
              <span
                className={`size-2 shrink-0 rounded-full ${statusColor}`}
                title={`Model state: ${modelState}`}
              />
              <span className="truncate font-mono text-xs font-medium text-white">
                {activeModelId || 'No model loaded'}
              </span>
              <span className="hidden rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-slate-300 sm:inline">
                {executionMode}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 text-[11px]">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open command palette (Ctrl+K)"
              className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-slate-300 hover:bg-white/10 md:inline-flex"
            >
              <Search size={11} />
              <span>Ctrl+K</span>
            </button>

            {canInstall ? (
              <button
                type="button"
                onClick={promptInstall}
                className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-blue-600 to-violet-600 px-2.5 py-1 font-medium text-white hover:from-blue-500 hover:to-violet-500"
              >
                <Download size={12} />
                Install
              </button>
            ) : null}

            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 ${
                isOnline
                  ? 'border-blue-400/20 bg-blue-400/[0.07] text-blue-200'
                  : 'border-amber-400/25 bg-amber-400/10 text-amber-200'
              }`}
              title={isOnline ? 'Network connected (inference stays local)' : 'Offline mode active'}
            >
              {isOnline ? <Wifi size={12} /> : <WifiOff size={12} />}
              <span className="hidden sm:inline">{isOnline ? 'Online' : 'Offline'}</span>
            </span>

            <span className="hidden items-center gap-1 rounded-full border border-emerald-400/20 bg-emerald-400/[0.08] px-2.5 py-1 text-emerald-300 sm:inline-flex">
              <ShieldCheck size={12} />
              {strictOffline ? 'Strict Offline' : 'Local-only'}
            </span>
          </div>
        </header>

        {!isOnline ? (
          <div className="border-b border-amber-400/15 bg-amber-400/[0.06] px-4 py-1.5 text-center text-[11px] text-amber-100">
            You are offline. Downloaded models, local chat history, and cached app shell continue working locally.
          </div>
        ) : null}

        <main className="min-w-0 flex-1 px-3 py-3 sm:px-5 sm:py-4">
          <Routes>
            <Route
              path="/"
              element={
                <ChatPage
                  draft={chatDraft}
                  setDraft={setChatDraft}
                  onOpenExport={(conv) => setExportTarget(conv)}
                />
              }
            />
            <Route path="/models" element={<ModelsPage />} />
            <Route path="/documents" element={<DocumentsPage />} />
            <Route path="/knowledge" element={<KnowledgeBasePage />} />
            <Route
              path="/studio"
              element={<ImageStudioPage onSendTextToChat={(text) => setChatDraft(text)} />}
            />
            <Route path="/workflows" element={<WorkflowsPage />} />
            <Route path="/device" element={<DevicePage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Routes>
        </main>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      <OnboardingWizard />
      <PersonaManagerModal open={personaModalOpen} onClose={() => setPersonaModalOpen(false)} />
      <ExportModal
        key={exportTarget?.id || 'closed'}
        conversation={exportTarget}
        onClose={() => setExportTarget(null)}
      />
      <BackupModal open={backupModalOpen} onClose={() => setBackupModalOpen(false)} />
      <AppLockScreen />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}
