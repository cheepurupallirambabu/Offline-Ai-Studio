import { NavLink, useNavigate } from 'react-router-dom';
import {
  ChatCircle,
  Compass,
  House,
  List,
  Plus,
  ShieldCheck,
  User,
} from '@phosphor-icons/react';
import { useChat } from '../../hooks/useChat.js';

const NAV_ITEMS = [
  { to: '/', label: 'Home', Icon: House, end: true },
  { to: '/explore', label: 'Explore', Icon: Compass },
  { to: '/profile', label: 'Profile', Icon: User },
];

/**
 * Responsive left navigation rail:
 * - Hidden below 768px (BottomNav is used on mobile)
 * - 768px–1023px (md): narrow icon-only rail (72px)
 * - 1024px+ (lg): full left sidebar (240px) with icons and labels
 */
export default function SideRail({ onOpenMenu }) {
  const navigate = useNavigate();
  const { createNewConversation } = useChat();

  const handleNewChat = () => {
    createNewConversation({ guest: false });
    navigate('/chat');
  };

  return (
    <aside
      aria-label="Sidebar navigation"
      className="fixed inset-y-0 left-0 z-30 hidden shrink-0 flex-col overflow-y-auto border-r border-[#43404F]/10 bg-[#FFFFFF] text-[#43404F] md:flex md:w-[72px] lg:w-[240px]"
    >
      {/* Brand mark */}
      <div className="flex h-16 items-center justify-center border-b border-[#43404F]/10 px-3 lg:justify-start lg:px-5">
        <button
          type="button"
          onClick={() => navigate('/')}
          aria-label="Offline AI Studio home"
          className="flex items-center gap-3 rounded-[12px] p-1 transition hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-[#33C6D6] text-[#43404F]">
            <ChatCircle size={22} weight="fill" aria-hidden="true" />
          </span>
          <span className="hidden text-left leading-tight lg:block">
            <span className="block text-base font-extrabold text-[#43404F]">Offline AI</span>
            <span className="block text-xs font-semibold text-[#43404F]/70">Local Studio</span>
          </span>
        </button>
      </div>

      {/* Primary actions */}
      <div className="flex flex-1 flex-col gap-2 px-3 py-4 lg:px-4">
        <button
          type="button"
          onClick={handleNewChat}
          title="New Chat"
          aria-label="New Chat"
          className="mb-2 flex min-h-[48px] items-center justify-center gap-2 rounded-[14px] bg-[#2563EB] px-0 text-base font-extrabold text-[#FFFFFF] transition hover:bg-[#1d4ed8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] lg:px-4"
        >
          <Plus size={20} weight="bold" aria-hidden="true" />
          <span className="hidden lg:inline">New Chat</span>
        </button>

        <nav className="flex flex-col gap-1.5" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const NavIcon = item.Icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                title={item.label}
                aria-label={item.label}
                className={({ isActive }) =>
                  `flex min-h-[48px] items-center justify-center gap-3 rounded-[12px] px-0 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] lg:justify-start lg:px-3.5 ${
                    isActive
                      ? 'bg-[#33C6D6]/25 font-extrabold text-[#2563EB]'
                      : 'font-semibold text-[#43404F]/80 hover:bg-[#FFF9F7] hover:text-[#43404F]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <NavIcon size={24} weight={isActive ? 'fill' : 'regular'} aria-hidden="true" />
                    <span className="hidden text-base lg:inline">{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="mt-auto space-y-2 border-t border-[#43404F]/10 pt-4">
          <button
            type="button"
            onClick={onOpenMenu}
            title="All tools & history"
            aria-label="Open all tools and history menu"
            className="flex min-h-[48px] w-full items-center justify-center gap-3 rounded-[12px] border border-[#43404F]/12 bg-[#FFF9F7] px-0 font-bold text-[#43404F] transition hover:bg-[#FFD208]/35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] lg:justify-start lg:px-3.5"
          >
            <List size={22} weight="regular" aria-hidden="true" />
            <span className="hidden text-base lg:inline">Menu &amp; History</span>
          </button>

          <div className="hidden items-center gap-2 rounded-[12px] bg-[#FFD208]/35 px-3 py-2 text-xs font-extrabold text-[#43404F] lg:flex">
            <ShieldCheck size={16} weight="fill" aria-hidden="true" />
            <span>100% Local &amp; Private</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
