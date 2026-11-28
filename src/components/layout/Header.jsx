import { Menu, Cpu, Wifi, WifiOff } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useAI } from '../../contexts/AIContext.jsx';

export function Header({ title, onOpenMobileMenu }) {
  const { user } = useAuth();
  const { isOnline, localStatus } = useAI();

  const initials = (user?.displayName || 'GS')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/90 backdrop-blur border-b border-[#E2E8F0] px-4 sm:px-6 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 rounded-xl text-[#64748B] hover:bg-[#F1F5F9]"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <h1 className="text-lg sm:text-xl font-semibold text-[#1E293B] truncate">{title}</h1>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <span
          className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border ${
            isOnline
              ? 'bg-[#D1FAE5]/60 text-[#065F46] border-[#10B981]/30'
              : 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]/40'
          }`}
        >
          {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
          {isOnline ? 'Online' : 'Offline'}
        </span>

        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border ${
            localStatus.ready
              ? 'bg-[#D1FAE5] text-[#065F46] border-[#10B981]/30'
              : 'bg-slate-100 text-[#64748B] border-[#E2E8F0]'
          }`}
          title={localStatus.reason}
        >
          <Cpu className="w-3.5 h-3.5" />
          <span className="hidden md:inline">
            {localStatus.ready ? 'Local AI Ready' : 'Local AI Unavailable'}
          </span>
          <span className="md:hidden">{localStatus.ready ? 'Local' : 'Cloud'}</span>
        </span>

        <div
          className="w-9 h-9 rounded-full bg-[#EDE9FE] text-[#7C3AED] font-semibold text-xs flex items-center justify-center border border-[#A78BFA]/40"
          title={user?.displayName || 'Guest Student'}
        >
          {initials}
        </div>
      </div>
    </header>
  );
}
