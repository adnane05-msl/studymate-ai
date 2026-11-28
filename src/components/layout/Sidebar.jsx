import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  MessageSquareText,
  FolderOpen,
  GraduationCap,
  FileCheck2,
  Settings,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Cpu,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { Logo } from '../common/Logo.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useAI } from '../../contexts/AIContext.jsx';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/assistant', label: 'AI Assistant', icon: MessageSquareText },
  { to: '/documents', label: 'My Documents', icon: FolderOpen },
  { to: '/study-space', label: 'Study Space', icon: GraduationCap },
  { to: '/exam-solver', label: 'Exam Solver', icon: FileCheck2 },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) {
  const { user, logout } = useAuth();
  const { localStatus, isOnline } = useAI();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-[#E2E8F0]">
      <div className="flex items-center justify-between px-4 h-16 border-b border-[#E2E8F0]">
        {!collapsed ? <Logo size="sm" /> : <div className="mx-auto"><Logo size="sm" showTagline={false} /></div>}
        <button
          type="button"
          onClick={onToggleCollapse}
          className="hidden lg:inline-flex p-1.5 rounded-lg text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#1E293B]"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-[#64748B] hover:bg-[#F1F5F9]"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onCloseMobile}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-[#EDE9FE] text-[#7C3AED]'
                  : 'text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#1E293B]'
              } ${collapsed ? 'justify-center px-2' : ''}`
            }
            title={collapsed ? label : undefined}
          >
            <Icon className="w-5 h-5 shrink-0" />
            {!collapsed && <span>{label}</span>}
          </NavLink>
        ))}
      </nav>

      <div className="p-3 border-t border-[#E2E8F0] space-y-2.5">
        {!collapsed && (
          <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-2.5 space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[#64748B]">
                <Cpu className="w-3.5 h-3.5" /> Local AI
              </span>
              <span
                className={`font-medium ${
                  localStatus.ready
                    ? 'text-[#10B981]'
                    : localStatus.downloadable
                      ? 'text-[#F59E0B]'
                      : 'text-[#64748B]'
                }`}
              >
                {localStatus.ready
                  ? 'Ready'
                  : localStatus.downloadable
                    ? 'Downloadable'
                    : 'Unavailable'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[#64748B]">
                {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
                Network
              </span>
              <span className={`font-medium ${isOnline ? 'text-[#10B981]' : 'text-[#F59E0B]'}`}>
                {isOnline ? 'Online' : 'Offline'}
              </span>
            </div>
          </div>
        )}

        <div className={`flex items-center ${collapsed ? 'justify-center' : 'justify-between gap-2'} px-1`}>
          {!collapsed && (
            <div className="min-w-0">
              <p className="text-sm font-medium text-[#1E293B] truncate">
                {user?.displayName || 'Guest Student'}
              </p>
              <p className="text-xs text-[#64748B] truncate">
                {user?.isGuest ? 'Guest Mode' : user?.email || 'Local Session'}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="p-2 rounded-xl text-[#64748B] hover:text-[#EF4444] hover:bg-[#FEF2F2] transition-colors"
            title="Logout"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 ${
          collapsed ? 'w-[76px]' : 'w-[250px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/40" onClick={onCloseMobile} />
          <div className="relative z-50 w-[260px] max-w-[85vw] h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
