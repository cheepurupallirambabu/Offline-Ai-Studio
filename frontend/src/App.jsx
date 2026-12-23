import { useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useChat } from './hooks/useChat.js';
import { useOnlineStatus } from './hooks/useOnlineStatus.js';
import Sidebar from './components/layout/Sidebar.jsx';
import SideRail from './components/layout/SideRail.jsx';
import BottomNav from './components/layout/BottomNav.jsx';
import InnerHeader from './components/layout/InnerHeader.jsx';
import CommandPalette from './components/layout/CommandPalette.jsx';
import OnboardingWizard from './components/onboarding/OnboardingWizard.jsx';
import PersonaManagerModal from './components/chat/PersonaManagerModal.jsx';
import ExportModal from './components/conversations/ExportModal.jsx';
import BackupModal from './components/conversations/BackupModal.jsx';
import AppLockScreen from './components/security/AppLockScreen.jsx';
import HomePage from './pages/HomePage.jsx';
import ExplorePage from './pages/ExplorePage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import ChatPage from './pages/ChatPage.jsx';
import ModelsPage from './pages/ModelsPage.jsx';
import DocumentsPage from './pages/DocumentsPage.jsx';
import KnowledgeBasePage from './pages/KnowledgeBasePage.jsx';
import ImageStudioPage from './pages/ImageStudioPage.jsx';
import WorkflowsPage from './pages/WorkflowsPage.jsx';
import DevicePage from './pages/DevicePage.jsx';
import PrivacyPage from './pages/PrivacyPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';

const PAGE_TITLES = {
  '/explore': 'Explore',
  '/profile': 'Profile',
  '/chat': 'Chat',
  '/models': 'Models',
  '/documents': 'Documents',
  '/knowledge': 'Knowledge Base',
  '/studio': 'Image Studio',
  '/workflows': 'Workflows',
  '/device': 'Device & LAN',
  '/privacy': 'Privacy',
  '/settings': 'Settings',
};

function AppShell() {
  const { createNewConversation } = useChat();
  const isOnline = useOnlineStatus();
  const navigate = useNavigate();
  const location = useLocation();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [personaModalOpen, setPersonaModalOpen] = useState(false);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [exportTarget, setExportTarget] = useState(null);
  const [chatDraft, setChatDraft] = useState('');

  // Global keyboard shortcuts: Ctrl+K (Command Palette), Ctrl+Shift+N (New Chat), Esc (close overlays).
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        createNewConversation({ guest: false });
        navigate('/chat');
      } else if (e.key === 'Escape') {
        setPaletteOpen(false);
        setSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [createNewConversation, navigate]);

  const isHome = location.pathname === '/';
  const innerTitle = PAGE_TITLES[location.pathname] || 'Offline AI Studio';

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[#FFF9F7] text-[#43404F]">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onOpenPersonas={() => setPersonaModalOpen(true)}
        onOpenExport={(conv) => setExportTarget(conv)}
        onOpenBackup={() => setBackupModalOpen(true)}
      />

      <SideRail onOpenMenu={() => setSidebarOpen(true)} />

      <div className="min-w-0 md:pl-[72px] lg:pl-[240px]">
        {!isHome ? (
          <InnerHeader title={innerTitle} onOpenMenu={() => setSidebarOpen(true)} />
        ) : null}

        {!isOnline ? (
          <div className="bg-[#FFD208] px-5 py-2 text-center text-sm font-bold text-[#43404F]">
            You are offline. Local models, chat history, and documents continue working.
          </div>
        ) : null}

        <main
          className={
            isHome
              ? 'min-w-0'
              : 'mx-auto min-w-0 max-w-[1200px] px-5 pt-4 pb-24 md:px-6 md:pt-6 md:pb-8 lg:px-8'
          }
        >
          <Routes>
            <Route path="/" element={<HomePage onOpenMenu={() => setSidebarOpen(true)} />} />
            <Route path="/explore" element={<ExplorePage />} />
            <Route path="/profile" element={<ProfilePage onOpenBackup={() => setBackupModalOpen(true)} />} />
            <Route
              path="/chat"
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

      <BottomNav />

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
