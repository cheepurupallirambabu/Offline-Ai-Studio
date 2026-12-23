import { NavLink } from 'react-router-dom';
import { Compass, House, User } from '@phosphor-icons/react';

const NAV_ITEMS = [
  { to: '/', label: 'Home', Icon: House, end: true },
  { to: '/explore', label: 'Explore', Icon: Compass },
  { to: '/profile', label: 'Profile', Icon: User },
];

export default function BottomNav() {
  return (
    <nav
      aria-label="Primary navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-[#43404F]/10 bg-[#FFFFFF] pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="mx-auto grid max-w-3xl grid-cols-3 px-2 py-2">
        {NAV_ITEMS.map((item) => {
          const NavIcon = item.Icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-[12px] px-2 py-1 transition ${
                  isActive
                    ? 'text-[#2563EB]'
                    : 'text-[#43404F]/70 hover:bg-[#FFF9F7] hover:text-[#43404F]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <NavIcon size={24} weight={isActive ? 'fill' : 'regular'} aria-hidden="true" />
                  <span className={`text-xs leading-tight ${isActive ? 'font-extrabold' : 'font-semibold'}`}>
                    {item.label}
                  </span>
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
