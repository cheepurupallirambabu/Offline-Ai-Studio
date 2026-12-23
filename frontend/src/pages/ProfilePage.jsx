import { useNavigate } from 'react-router-dom';
import {
  CaretRight,
  Cpu,
  GearSix,
  HardDrives,
  LockKey,
  ShieldCheck,
  UserCircle,
} from '@phosphor-icons/react';
import { useDevice } from '../hooks/useDevice.js';
import { useModels } from '../hooks/useModels.js';
import { useSecurity } from '../hooks/useSecurity.js';

export default function ProfilePage({ onOpenBackup }) {
  const navigate = useNavigate();
  const { device, engineCapabilities } = useDevice();
  const { activeModelId, modelState } = useModels();
  const { strictOffline, hasLock } = useSecurity();

  const items = [
    {
      id: 'models',
      title: 'Local Models',
      detail: activeModelId ? `${activeModelId} (${modelState})` : 'No model loaded',
      Icon: Cpu,
      bg: '#33C6D6',
      onClick: () => navigate('/models'),
    },
    {
      id: 'device',
      title: 'Device & LAN Host',
      detail: `${device?.platform || 'Device'} · ${device?.tier || 'medium'} tier`,
      Icon: HardDrives,
      bg: '#FFD208',
      onClick: () => navigate('/device'),
    },
    {
      id: 'privacy',
      title: 'Privacy & App Lock',
      detail: `${strictOffline ? 'Strict offline' : 'Local-only'} · ${hasLock ? 'PIN enabled' : 'Unlocked'}`,
      Icon: ShieldCheck,
      bg: '#F26B1D',
      onClick: () => navigate('/privacy'),
    },
    {
      id: 'backup',
      title: 'Workspace Backup',
      detail: 'Export or restore encrypted chats locally',
      Icon: LockKey,
      bg: '#FFF9F7',
      border: true,
      onClick: () => onOpenBackup?.(),
    },
    {
      id: 'settings',
      title: 'Settings',
      detail: 'Language, font size, reduced motion & stats',
      Icon: GearSix,
      bg: '#FFF9F7',
      border: true,
      onClick: () => navigate('/settings'),
    },
  ];

  return (
    <div className="space-y-6">
      <section
        className="flex items-center gap-4 rounded-[20px] bg-[#33C6D6] p-5 text-[#43404F] lg:p-6"
        style={{ boxShadow: '0 4px 0 rgba(67, 64, 79, 0.08)' }}
      >
        <div className="grid h-16 w-16 shrink-0 place-items-center rounded-[16px] bg-[#FFD208] text-[#43404F]">
          <UserCircle size={40} weight="fill" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-[22px] font-extrabold leading-tight text-[#43404F]">Local Workspace</h2>
          <p className="mt-0.5 text-base font-semibold text-[#43404F]/85">
            {engineCapabilities?.label || 'Local AI Engine'} · Zero cloud accounts
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4 lg:gap-6 xl:grid-cols-3">
        {items.map((item) => {
          const RowIcon = item.Icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className="flex min-h-[76px] w-full items-center gap-3 rounded-[20px] bg-[#FFFFFF] p-3 text-left transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] active:scale-[0.99]"
              style={{ boxShadow: '0 2px 0 rgba(67, 64, 79, 0.08)' }}
            >
              <div
                className={`grid h-[48px] w-[48px] shrink-0 place-items-center rounded-[12px] text-[#43404F] ${
                  item.border ? 'border border-[#43404F]/12' : ''
                }`}
                style={{ backgroundColor: item.bg }}
              >
                <RowIcon size={24} weight="regular" />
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
    </div>
  );
}
