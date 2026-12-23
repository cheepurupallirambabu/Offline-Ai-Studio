import { useNavigate } from 'react-router-dom';
import { ArrowLeft, List } from '@phosphor-icons/react';

export default function InnerHeader({ title, onOpenMenu, rightAction = null }) {
  const navigate = useNavigate();

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/');
    }
  };

  return (
    <header className="sticky top-0 z-20 border-b border-[#43404F]/10 bg-[#FFFFFF]">
      <div className="mx-auto grid h-16 max-w-[1200px] grid-cols-[44px_1fr_auto] items-center gap-2 px-5 md:px-6 lg:px-8">
        <button
          type="button"
          onClick={handleBack}
          aria-label="Go back"
          className="grid h-11 w-11 place-items-center rounded-[12px] text-[#43404F] transition hover:bg-[#FFF9F7]"
        >
          <ArrowLeft size={22} weight="regular" />
        </button>

        <h1 className="truncate text-center text-[18px] font-extrabold text-[#43404F]">
          {title}
        </h1>

        <div className="flex min-w-[44px] items-center justify-end gap-1">
          {rightAction}
          {onOpenMenu ? (
            <button
              type="button"
              onClick={onOpenMenu}
              aria-label="Open menu"
              className="grid h-11 w-11 place-items-center rounded-[12px] text-[#43404F] transition hover:bg-[#FFF9F7]"
            >
              <List size={22} weight="regular" />
            </button>
          ) : null}
        </div>
      </div>
    </header>
  );
}
