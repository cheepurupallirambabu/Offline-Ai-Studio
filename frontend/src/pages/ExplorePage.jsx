import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CaretRight, MagnifyingGlass } from '@phosphor-icons/react';
import {
  ThumbChatIllustration,
  ThumbDeviceIllustration,
  ThumbDocsIllustration,
  ThumbKnowledgeIllustration,
  ThumbModelsIllustration,
  ThumbStudioIllustration,
} from '../components/illustrations/StudioIllustrations.jsx';

const TOOLS = [
  {
    id: 'chat',
    title: 'Local Chat',
    detail: 'Streaming replies, Markdown, code & personas',
    to: '/chat',
    bg: '#33C6D6',
    thumb: ThumbChatIllustration,
  },
  {
    id: 'knowledge',
    title: 'Knowledge Base',
    detail: 'Upload PDFs & docs for cited local RAG answers',
    to: '/knowledge',
    bg: '#FFD208',
    thumb: ThumbKnowledgeIllustration,
  },
  {
    id: 'docs',
    title: 'Document Studio',
    detail: 'Create PDF, DOCX, PPTX, and XLSX locally',
    to: '/documents',
    bg: '#F26B1D',
    thumb: ThumbDocsIllustration,
  },
  {
    id: 'studio',
    title: 'Image Studio & OCR',
    detail: 'ComfyUI generation & offline text scanning',
    to: '/studio',
    bg: '#FFD208',
    thumb: ThumbStudioIllustration,
  },
  {
    id: 'models',
    title: 'Models Manager',
    detail: 'Download, benchmark, compare & switch models',
    to: '/models',
    bg: '#FFF9F7',
    border: true,
    thumb: ThumbModelsIllustration,
  },
  {
    id: 'workflows',
    title: 'Agents & Workflows',
    detail: 'Sandboxed tools, multi-step chains & plugins',
    to: '/workflows',
    bg: '#F26B1D',
    thumb: ThumbDocsIllustration,
  },
  {
    id: 'device',
    title: 'Device & LAN Host',
    detail: 'Hardware tiers, WebGPU & QR pairing',
    to: '/device',
    bg: '#FFF9F7',
    border: true,
    thumb: ThumbDeviceIllustration,
  },
];

export default function ExplorePage() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return TOOLS;
    return TOOLS.filter(
      (t) => t.title.toLowerCase().includes(q) || t.detail.toLowerCase().includes(q),
    );
  }, [query]);

  return (
    <div className="space-y-6">
      <label
        className="flex min-h-[48px] max-w-md items-center gap-2 rounded-[14px] border border-[#43404F]/12 bg-[#FFFFFF] px-4 text-[#43404F] transition focus-within:ring-2 focus-within:ring-[#2563EB]"
      >
        <MagnifyingGlass size={20} weight="regular" className="shrink-0 opacity-70" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Find a tool…"
          aria-label="Find a tool"
          className="min-w-0 flex-1 bg-transparent text-base font-semibold text-[#43404F] placeholder-[#43404F]/55 outline-none"
        />
      </label>

      {filtered.length === 0 ? (
        <div className="studio-panel p-6 text-center">
          <p className="text-base font-extrabold text-[#43404F]">No tools match “{query}”</p>
          <p className="mt-1 text-base text-[#43404F]/70">Clear the search to see every tool.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4 lg:gap-6 xl:grid-cols-3">
          {filtered.map((item) => {
            const Thumb = item.thumb;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.to)}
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
    </div>
  );
}
