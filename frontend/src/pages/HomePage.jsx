import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CaretRight,
  ChatCircle,
  Cpu,
  FileText,
  FlowArrow,
  Image as ImageIcon,
  List,
  MagnifyingGlass,
  ShieldCheck,
  SlidersHorizontal,
} from '@phosphor-icons/react';
import { useChat } from '../hooks/useChat.js';
import { useModels } from '../hooks/useModels.js';
import { useDevice } from '../hooks/useDevice.js';
import { listConversations as fetchConversationList } from '../services/conversationService.js';
import {
  FeaturedChatIllustration,
  ThumbChatIllustration,
  ThumbDeviceIllustration,
  ThumbDocsIllustration,
  ThumbKnowledgeIllustration,
  ThumbModelsIllustration,
  ThumbStudioIllustration,
} from '../components/illustrations/StudioIllustrations.jsx';

const CATEGORY_TILES = [
  { id: 'chat', label: 'Chat', to: '/chat', bg: '#33C6D6', Icon: ChatCircle },
  { id: 'knowledge', label: 'Knowledge', to: '/knowledge', bg: '#FFD208', Icon: BookOpen },
  { id: 'docs', label: 'Docs', to: '/documents', bg: '#F26B1D', Icon: FileText },
  { id: 'studio', label: 'Studio', to: '/studio', bg: '#8FE1EA', Icon: ImageIcon },
  { id: 'models', label: 'Models', to: '/models', bg: '#FFE66D', Icon: Cpu },
  { id: 'workflows', label: 'Workflows', to: '/workflows', bg: '#F79A63', Icon: FlowArrow },
  { id: 'privacy', label: 'Privacy', to: '/privacy', bg: '#33C6D6', Icon: ShieldCheck },
];

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function HomePage({ onOpenMenu }) {
  const navigate = useNavigate();
  const { createNewConversation, selectConversation } = useChat();
  const { activeModelId, modelState } = useModels();
  const { device } = useDevice();
  const preferLocal = Boolean(device?.isMobile);

  const [query, setQuery] = useState('');
  const [historyItems, setHistoryItems] = useState([]);
  const [listState, setListState] = useState('loading'); // loading | loaded | error
  const [errorMsg, setErrorMsg] = useState('');

  const loadRecent = useCallback(async (searchText = '') => {
    setListState('loading');
    setErrorMsg('');
    try {
      const { conversations: list } = await fetchConversationList(
        { q: searchText.trim() },
        { preferLocal },
      );
      setHistoryItems(list || []);
      setListState('loaded');
    } catch (err) {
      setErrorMsg(err?.message || 'Could not load your recent chats.');
      setListState('error');
    }
  }, [preferLocal]);

  useEffect(() => {
    let active = true;
    const trimmed = query.trim();
    const timer = window.setTimeout(() => {
      fetchConversationList({ q: trimmed }, { preferLocal })
        .then(({ conversations: list }) => {
          if (active) {
            setHistoryItems(list || []);
            setListState('loaded');
          }
        })
        .catch((err) => {
          if (active) {
            setErrorMsg(err?.message || 'Could not load your recent chats.');
            setListState('error');
          }
        });
    }, trimmed ? 180 : 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [preferLocal, query]);

  const forYouItems = useMemo(() => {
    const starterShortcuts = [
      {
        id: 'shortcut-kb',
        title: 'Ask your documents',
        detail: 'Cited local RAG answers',
        bg: '#33C6D6',
        thumb: ThumbKnowledgeIllustration,
        onClick: () => navigate('/knowledge'),
      },
      {
        id: 'shortcut-docs',
        title: 'Draft a report or deck',
        detail: 'PDF, DOCX, PPTX, or XLSX',
        bg: '#F26B1D',
        thumb: ThumbDocsIllustration,
        onClick: () => navigate('/documents'),
      },
      {
        id: 'shortcut-studio',
        title: 'Create images locally',
        detail: 'ComfyUI & OCR Scanner',
        bg: '#FFD208',
        thumb: ThumbStudioIllustration,
        onClick: () => navigate('/studio'),
      },
      {
        id: 'shortcut-models',
        title: 'Manage local models',
        detail: activeModelId ? `Active: ${activeModelId}` : 'Download or switch models',
        bg: '#FFF9F7',
        border: true,
        thumb: ThumbModelsIllustration,
        onClick: () => navigate('/models'),
      },
      {
        id: 'shortcut-device',
        title: 'Check device & storage',
        detail: device?.tier ? `Tier: ${device.tier} · Local-only` : 'Hardware status & LAN host',
        bg: '#FFF9F7',
        border: true,
        thumb: ThumbDeviceIllustration,
        onClick: () => navigate('/device'),
      },
    ];

    const q = query.trim().toLowerCase();
    const recentChats = (q ? historyItems : historyItems.slice(0, 6)).map((c) => ({
      id: `conv-${c.id}`,
      title: c.title || 'Untitled chat',
      detail: `${c.messageCount || 0} messages · ${c.modelId || 'Local model'}`,
      bg: '#33C6D6',
      thumb: ThumbChatIllustration,
      onClick: async () => {
        await selectConversation(c.id);
        navigate('/chat');
      },
    }));

    if (q) {
      const matchingShortcuts = starterShortcuts.filter(
        (item) => item.title.toLowerCase().includes(q) || item.detail.toLowerCase().includes(q),
      );
      return [...recentChats, ...matchingShortcuts];
    }

    return [...recentChats, ...starterShortcuts].slice(0, 6);
  }, [activeModelId, device, historyItems, navigate, query, selectConversation]);

  const handleStartChat = () => {
    createNewConversation({ guest: false });
    navigate('/chat');
  };

  return (
    <div className="min-w-0 bg-[#FFF9F7] pb-24 text-[#43404F] md:pb-10">
      {/* Teal Greeting Header (#33C6D6) with dark #43404F text */}
      <header className="bg-[#33C6D6] px-5 pt-5 pb-6 text-[#43404F] md:px-6 lg:px-8 lg:py-7">
        <div className="mx-auto max-w-[1200px]">
          {/* Mobile top controls row (hidden on md+ where SideRail shows navigation) */}
          <div className="flex items-center justify-between gap-2 md:hidden">
            <button
              type="button"
              onClick={onOpenMenu}
              aria-label="Open menu"
              className="grid h-11 w-11 place-items-center rounded-[12px] bg-[#FFFFFF]/40 text-[#43404F] transition hover:bg-[#FFFFFF]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
            >
              <List size={24} weight="regular" />
            </button>

            <span className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#FFD208] px-3 py-1 text-xs font-extrabold text-[#43404F]">
              <ShieldCheck size={16} weight="fill" aria-hidden="true" />
              100% Local
            </span>
          </div>

          {/* Desktop/Tablet: Greeting left, Search bar right */}
          <div className="mt-4 flex flex-col gap-4 md:mt-0 lg:flex-row lg:items-end lg:justify-between lg:gap-6">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-base font-bold text-[#43404F]/85">{getGreeting()}</p>
                <span className="hidden min-h-[28px] items-center gap-1 rounded-full bg-[#FFD208] px-2.5 py-0.5 text-xs font-extrabold text-[#43404F] md:inline-flex">
                  <ShieldCheck size={14} weight="fill" aria-hidden="true" />
                  100% Local
                </span>
              </div>
              <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-[#43404F] lg:text-[34px]">
                Offline AI Studio
              </h1>
            </div>

            <div className="w-full lg:w-[380px] lg:shrink-0">
              <label
                className="flex min-h-[48px] items-center gap-2 rounded-[14px] bg-[#FFFFFF] px-4 text-[#43404F] transition focus-within:ring-2 focus-within:ring-[#2563EB]"
                style={{ boxShadow: '0 2px 0 rgba(67, 64, 79, 0.08)' }}
              >
                <MagnifyingGlass size={20} weight="regular" className="shrink-0 opacity-70" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search chats, docs, models…"
                  aria-label="Search chats, docs, models"
                  className="min-w-0 flex-1 bg-transparent text-base font-semibold text-[#43404F] placeholder-[#43404F]/55 outline-none"
                />
              </label>
            </div>
          </div>
        </div>
      </header>

      {/* Main body — mobile: 20px margins; desktop: max-w 1200px, 32px margins, 12-column grid with 24px gaps */}
      <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-6 px-5 pt-6 md:grid-cols-12 md:px-6 lg:px-8 lg:pt-8">
        {/* One featured card (20px radius, warm flat illustration) */}
        <section aria-label="Featured" className="md:col-span-12">
          <div
            className="overflow-hidden rounded-[20px] bg-[#FFD208] p-4 text-[#43404F] lg:flex lg:items-center lg:gap-8 lg:p-6"
            style={{ boxShadow: '0 4px 0 rgba(67, 64, 79, 0.08)' }}
          >
            {/* Mobile layout: text left + illustration right; Desktop: illustration left + text/button right */}
            <div className="flex items-center gap-4 lg:contents">
              <div className="min-w-0 flex-1 space-y-2 lg:hidden">
                <span className="inline-block rounded-full bg-[#FFFFFF] px-3 py-0.5 text-xs font-extrabold text-[#43404F]">
                  {modelState === 'ready' ? 'Ready offline' : 'Local assistant'}
                </span>
                <h2 className="text-[20px] font-extrabold leading-snug text-[#43404F]">
                  {activeModelId ? `Chat with ${activeModelId}` : 'Start a private local chat'}
                </h2>
                <p className="text-base leading-snug text-[#43404F]/85">
                  No cloud required. Runs right on your device.
                </p>
              </div>
              <div className="shrink-0 lg:order-first">
                <FeaturedChatIllustration className="h-24 w-24 lg:h-36 lg:w-36" />
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2 lg:mt-0 lg:min-w-0 lg:flex-1 lg:flex-col lg:items-start lg:gap-3">
              <div className="hidden space-y-1.5 lg:block">
                <span className="inline-block rounded-full bg-[#FFFFFF] px-3 py-0.5 text-xs font-extrabold text-[#43404F]">
                  {modelState === 'ready' ? 'Ready offline' : 'Local assistant'}
                </span>
                <h2 className="text-[26px] font-extrabold leading-snug text-[#43404F]">
                  {activeModelId ? `Chat with ${activeModelId}` : 'Start a private local chat'}
                </h2>
                <p className="max-w-xl text-base leading-relaxed text-[#43404F]/85">
                  Private conversations, cited local document answers, and code assistance — running right on your device with no cloud required.
                </p>
              </div>

              <div className="flex w-full items-center gap-2 lg:w-auto lg:pt-1">
                <button
                  type="button"
                  onClick={handleStartChat}
                  className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-[14px] bg-[#2563EB] px-4 text-base font-extrabold text-[#FFFFFF] transition hover:bg-[#1d4ed8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#43404F] lg:flex-none lg:px-7"
                >
                  Start new chat
                  <ArrowRight size={20} weight="bold" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/models')}
                  aria-label="Manage models"
                  className="grid h-[48px] w-[48px] shrink-0 place-items-center rounded-[14px] bg-[#FFFFFF] text-[#43404F] transition hover:bg-[#FFF9F7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
                >
                  <SlidersHorizontal size={22} weight="regular" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Categories: swipeable strip below 1024px, one row of equal tiles at 1024px+ */}
        <section aria-label="Tools" className="md:col-span-12">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[20px] font-extrabold text-[#43404F]">Tools</h2>
            <button
              type="button"
              onClick={() => navigate('/explore')}
              className="min-h-[44px] rounded-[10px] px-2 text-base font-bold text-[#2563EB] transition hover:bg-[#2563EB]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
            >
              See all
            </button>
          </div>
          <div className="no-scrollbar -mx-5 flex gap-3 overflow-x-auto px-5 pb-1 md:-mx-6 md:px-6 lg:mx-0 lg:grid lg:grid-cols-7 lg:gap-2.5 lg:overflow-visible lg:px-0 xl:gap-4">
            {CATEGORY_TILES.map((tile) => {
              const TileIcon = tile.Icon;
              return (
                <button
                  key={tile.id}
                  type="button"
                  onClick={() => navigate(tile.to)}
                  className="flex min-h-[104px] w-[108px] shrink-0 flex-col items-start justify-between rounded-[20px] bg-[#FFFFFF] p-3 text-left transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] active:scale-[0.98] lg:min-h-[108px] lg:w-full lg:min-w-0 lg:px-2.5 lg:py-3.5 xl:min-h-[112px] xl:p-4"
                  style={{ boxShadow: '0 2px 0 rgba(67, 64, 79, 0.08)' }}
                >
                  <div
                    className="grid h-10 w-10 place-items-center rounded-[12px] text-[#43404F]"
                    style={{ backgroundColor: tile.bg }}
                  >
                    <TileIcon size={22} weight="regular" aria-hidden="true" />
                  </div>
                  <span className="w-full truncate text-base font-extrabold text-[#43404F] lg:text-[13px] xl:text-base">{tile.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* "For you" list: 1 col mobile, 2 cols tablet/desktop, 3 cols wide (1280px+) */}
        <section aria-label="For you" className="md:col-span-12">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[20px] font-extrabold text-[#43404F]">
              {query.trim() ? `Search results (${forYouItems.length})` : 'For you'}
            </h2>
            <button
              type="button"
              onClick={onOpenMenu}
              className="min-h-[44px] rounded-[10px] px-2 text-base font-bold text-[#2563EB] transition hover:bg-[#2563EB]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
            >
              History
            </button>
          </div>

          {listState === 'loading' ? (
            <div
              className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4 lg:gap-6 xl:grid-cols-3"
              aria-busy="true"
              aria-label="Loading recent items"
            >
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="flex min-h-[76px] items-center gap-3 rounded-[20px] bg-[#FFFFFF] p-3"
                  style={{ boxShadow: '0 2px 0 rgba(67, 64, 79, 0.06)' }}
                >
                  <div className="h-[52px] w-[52px] shrink-0 animate-pulse rounded-[12px] bg-[#43404F]/12" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="h-4 w-3/4 animate-pulse rounded-full bg-[#43404F]/12" />
                    <div className="h-3.5 w-1/2 animate-pulse rounded-full bg-[#43404F]/10" />
                  </div>
                </div>
              ))}
            </div>
          ) : listState === 'error' ? (
            <div className="rounded-[20px] bg-[#F26B1D] p-5 text-[#43404F]">
              <p className="text-base font-extrabold">Could not load your chats</p>
              <p className="mt-1 text-base leading-snug text-[#43404F]/90">{errorMsg}</p>
              <button
                type="button"
                onClick={() => loadRecent(query)}
                className="mt-3 inline-flex min-h-[44px] items-center justify-center rounded-[12px] bg-[#FFFFFF] px-4 text-base font-extrabold text-[#43404F] transition hover:bg-[#FFF9F7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#43404F]"
              >
                Retry
              </button>
            </div>
          ) : forYouItems.length === 0 ? (
            <div
              className="rounded-[20px] bg-[#FFFFFF] p-6 text-center"
              style={{ boxShadow: '0 2px 0 rgba(67, 64, 79, 0.06)' }}
            >
              <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-[12px] bg-[#FFD208]/45 text-[#43404F]">
                <MagnifyingGlass size={26} weight="regular" />
              </div>
              <p className="text-base font-extrabold text-[#43404F]">No matching items</p>
              <p className="mt-1 text-base text-[#43404F]/75">
                Try another search or start a fresh local chat.
              </p>
              <button
                type="button"
                onClick={handleStartChat}
                className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-[12px] bg-[#2563EB] px-5 text-base font-extrabold text-[#FFFFFF] transition hover:bg-[#1d4ed8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
              >
                New Chat
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4 lg:gap-6 xl:grid-cols-3">
              {forYouItems.map((item) => {
                const Thumb = item.thumb;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.onClick}
                    className="flex min-h-[76px] w-full items-center gap-3 rounded-[20px] bg-[#FFFFFF] p-3 text-left transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] active:scale-[0.99]"
                    style={{ boxShadow: '0 2px 0 rgba(67, 64, 79, 0.08)' }}
                  >
                    <div
                      className={`grid h-[52px] w-[52px] shrink-0 place-items-center overflow-hidden rounded-[12px] ${
                        item.border ? 'border border-[#43404F]/12' : ''
                      }`}
                      style={{ backgroundColor: item.bg }}
                    >
                      <Thumb />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-base font-extrabold text-[#43404F]">{item.title}</p>
                      <p className="truncate text-sm font-semibold text-[#43404F]/70">{item.detail}</p>
                    </div>
                    <CaretRight size={20} weight="bold" className="shrink-0 text-[#43404F]/55" />
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
