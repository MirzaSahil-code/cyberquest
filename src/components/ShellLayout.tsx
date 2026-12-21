
import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  Compass,
  FileCheck2,
  Flag,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Puzzle,
  ShieldCheck,
  SlidersHorizontal,
  Terminal,
  Trophy,
  User,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { AppPage, UserProfile } from '../types/cyberquest';
import { CreatorFooter, CyberQuestLogo } from './VisualWidgets';

interface ShellLayoutProps {
  currentPage: AppPage;
  onNavigate: (page: AppPage) => void;
  user: UserProfile | null;
  onLogout: () => void;
  breadcrumb?: string;
  children: React.ReactNode;
}

interface NavItem {
  id: AppPage;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}

const WORKSPACE_NAV: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'roadmap', label: 'Learning Roadmap', icon: Compass },
  { id: 'library', label: 'Knowledge Library', icon: BookOpen },
  { id: 'puzzles', label: 'Puzzle Arena', icon: Puzzle },
  { id: 'labs', label: 'Practical Labs', icon: Terminal },
  { id: 'ctf', label: 'CTF Arena', icon: Flag },
  { id: 'exams', label: 'Exam Centre', icon: FileCheck2 },
  { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
  { id: 'achievements', label: 'Certificates', icon: Award },
  { id: 'profile', label: 'Profile & Notes', icon: User },
  {
    id: 'admin',
    label: 'Admin Console',
    icon: SlidersHorizontal,
    adminOnly: true,
  },
];

export function ShellLayout({
  currentPage,
  onNavigate,
  user,
  onLogout,
  breadcrumb,
  children,
}: ShellLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const isPublicPage =
    currentPage === 'landing' ||
    currentPage === 'login' ||
    currentPage === 'register' ||
    currentPage === 'admin-login';

  if (isPublicPage) {
    return (
      <div className="min-h-screen bg-[#05080F] text-[#F5F8FF] flex flex-col">
        {/* Public Website Header */}
        <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#05080F]/92 backdrop-blur-md">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 min-h-16 flex flex-nowrap items-center justify-between gap-2 sm:gap-3 py-3">
            <button
              type="button"
              onClick={() => onNavigate('landing')}
              className="inline-flex items-center whitespace-nowrap shrink-0 min-w-0 cursor-pointer"
              aria-label="CyberQuest Home"
            >
              <CyberQuestLogo size="sm" showWordmark className="gap-2 sm:gap-3" />
            </button>

            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#9AA9BE]">
              <button
                type="button"
                onClick={() => onNavigate('roadmap')}
                className="hover:text-[#F5F8FF] transition-colors whitespace-nowrap cursor-pointer"
              >
                Roadmap
              </button>

              <button
                type="button"
                onClick={() => onNavigate('library')}
                className="hover:text-[#F5F8FF] transition-colors whitespace-nowrap cursor-pointer"
              >
                Library
              </button>

              <button
                type="button"
                onClick={() => onNavigate('puzzles')}
                className="hover:text-[#F5F8FF] transition-colors whitespace-nowrap cursor-pointer"
              >
                Puzzles
              </button>

              <button
                type="button"
                onClick={() => onNavigate('labs')}
                className="hover:text-[#F5F8FF] transition-colors whitespace-nowrap cursor-pointer"
              >
                Labs
              </button>

              <button
                type="button"
                onClick={() => onNavigate(user ? 'dashboard' : 'login')}
                className="hover:text-[#F5F8FF] transition-colors whitespace-nowrap cursor-pointer"
              >
                {user ? 'Console' : 'Sign In'}
              </button>
            </nav>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              {!user && (
                <button
                  type="button"
                  onClick={() => onNavigate('admin-login')}
                  className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                    currentPage === 'admin-login'
                      ? 'border-[#00F5A0]/50 text-[#00F5A0] bg-[#00F5A0]/10'
                      : 'border-slate-700 text-[#9AA9BE] hover:text-[#00F5A0] hover:border-[#00F5A0]/50'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4" />
                  Admin Login
                </button>
              )}

              <button
                type="button"
                onClick={() => onNavigate(user ? 'dashboard' : 'register')}
                className="hidden sm:inline-flex px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F] hover:brightness-110 transition-all whitespace-nowrap cursor-pointer shadow-[0_0_24px_-6px_rgba(0,245,160,0.6)]"
              >
                {user ? 'Open Dashboard' : 'Start Learning'}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-700 text-[#00F5A0] cursor-pointer"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
          {mobileMenuOpen && (
            <nav className="md:hidden border-t border-slate-800/80 bg-[#0A1220] px-4 py-3 grid grid-cols-2 gap-2">
              {[
                { id: 'roadmap' as AppPage, label: 'Roadmap' },
                { id: 'library' as AppPage, label: 'Library' },
                { id: 'puzzles' as AppPage, label: 'Puzzles' },
                { id: 'labs' as AppPage, label: 'Labs' },
                { id: (user ? 'dashboard' : 'login') as AppPage, label: user ? 'Console' : 'Sign In' },
                ...(!user ? [{ id: 'admin-login' as AppPage, label: 'Admin Login' }] : []),
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => { onNavigate(item.id); setMobileMenuOpen(false); }}
                  className="px-3 py-3 rounded-lg border border-slate-800 bg-[#05080F] text-sm text-[#F5F8FF] text-left hover:border-[#00F5A0]/50 cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </nav>
          )}
        </header>

        <main className="flex-1">{children}</main>

        <CreatorFooter onNavigate={onNavigate} />
      </div>
    );
  }

  const visibleNav = WORKSPACE_NAV.filter(
    (item) => !item.adminOnly || user?.role === 'admin',
  );

  return (
    <div className="min-h-screen bg-[#05080F] text-[#F5F8FF] flex">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col shrink-0 border-r border-slate-800/80 bg-[#0A1220] transition-[width] duration-200 ${
          sidebarCollapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        <div className="h-16 px-3.5 border-b border-slate-800/80 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className={`flex items-center cursor-pointer min-w-0 ${
              sidebarCollapsed ? 'justify-center flex-1' : ''
            }`}
            title="CyberQuest Home"
          >
            <CyberQuestLogo size="sm" showWordmark={!sidebarCollapsed} />
          </button>

          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            className="p-1.5 rounded-lg text-[#9AA9BE] hover:text-[#F5F8FF] hover:bg-[#0D1728] transition-colors cursor-pointer shrink-0"
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active =
              currentPage === item.id ||
              (currentPage === 'topic' && item.id === 'library');

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                title={sidebarCollapsed ? item.label : undefined}
                className={`relative w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  sidebarCollapsed ? 'justify-center' : ''
                } ${
                  active
                    ? 'text-[#F5F8FF]'
                    : 'text-[#9AA9BE] hover:bg-[#0D1728]/80 hover:text-[#F5F8FF]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="cqSidebarActivePill"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#00F5A0]/15 to-[#00CFFF]/10 border border-[#00F5A0]/35"
                  />
                )}

                <Icon
                  className={`relative z-10 w-4 h-4 shrink-0 ${
                    active ? 'text-[#00F5A0]' : 'text-[#9AA9BE]'
                  }`}
                />

                {!sidebarCollapsed && (
                  <span className="relative z-10 truncate">{item.label}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3.5 border-t border-slate-800/80 bg-[#05080F]/80">
          {user ? (
            <div className="space-y-3">
              {!sidebarCollapsed && (
                <div className="min-w-0 px-1">
                  <p className="text-sm font-medium text-[#F5F8FF] truncate">
                    {user.name}
                  </p>
                  <p className="text-xs text-[#9AA9BE] truncate mt-0.5">
                    Level {user.level} ·{' '}
                    <span className="font-mono tabular-nums text-[#00F5A0] font-semibold">
                      {user.xp} XP
                    </span>
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={onLogout}
                title="Sign Out"
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-[#9AA9BE] bg-[#0D1728] border border-slate-800 hover:border-slate-700 hover:text-[#F5F8FF] transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                {!sidebarCollapsed && <span>Sign Out</span>}
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {!sidebarCollapsed && (
                <p className="text-xs text-[#9AA9BE] px-1">
                  Sign in to persist XP, stage unlocks, and certificates.
                </p>
              )}

              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="w-full px-3 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F] hover:brightness-110 transition-all cursor-pointer"
              >
                {sidebarCollapsed ? 'In' : 'Sign In / Register'}
              </button>

              <button
                type="button"
                onClick={() => onNavigate('admin-login')}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#00F5A0] border border-[#00F5A0]/30 hover:bg-[#00F5A0]/10 transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                {!sidebarCollapsed && 'Admin Login'}
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/75"
            onClick={() => setMobileMenuOpen(false)}
          />

          <aside className="relative w-72 max-w-[85vw] bg-[#0A1220] border-r border-slate-800 flex flex-col z-10">
            <div className="h-16 px-4 border-b border-slate-800 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  onNavigate('landing');
                  setMobileMenuOpen(false);
                }}
                className="cursor-pointer"
              >
                <CyberQuestLogo size="sm" showWordmark />
              </button>

              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-[#9AA9BE] hover:text-[#F5F8FF] cursor-pointer"
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {visibleNav.map((item) => {
                const Icon = item.icon;
                const active = currentPage === item.id;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onNavigate(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#00F5A0]/15 text-[#00F5A0] border border-[#00F5A0]/30'
                        : 'text-[#9AA9BE] hover:bg-[#0D1728] hover:text-[#F5F8FF]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}

              {!user && (
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('admin-login');
                    setMobileMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-[#00F5A0] hover:bg-[#00F5A0]/10 transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Admin Login</span>
                </button>
              )}
            </nav>

            <div className="p-4 border-t border-slate-800">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    onLogout();
                    setMobileMenuOpen(false);
                  }}
                  className="w-full px-3 py-2.5 rounded-xl text-xs font-medium bg-[#0D1728] border border-slate-800 text-[#F5F8FF] cursor-pointer"
                >
                  Sign Out ({user.name})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('login');
                    setMobileMenuOpen(false);
                  }}
                  className="w-full px-3 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F] cursor-pointer"
                >
                  Sign In
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Workspace Main Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-14 sm:h-16 px-4 sm:px-6 border-b border-slate-800/80 bg-[#05080F]/92 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg text-[#9AA9BE] hover:bg-[#0D1728] cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2.5 text-sm text-[#9AA9BE] truncate">
              <CyberQuestLogo size="xs" className="lg:hidden" />
              <span className="text-[#F5F8FF] font-display font-semibold">
                CyberQuest
              </span>

              {breadcrumb && (
                <>
                  <span className="text-slate-600" aria-hidden="true">
                    /
                  </span>
                  <span className="text-[#00D9FF] font-medium truncate">
                    {breadcrumb}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {user ? (
              <div className="flex items-center gap-4 text-xs">
                <div className="hidden sm:flex items-center gap-2.5 text-[#9AA9BE]">
                  <span className="font-mono tabular-nums text-[#00F5A0] font-semibold">
                    {user.xp} XP
                  </span>

                  <span aria-hidden="true" className="text-slate-700">
                    ·
                  </span>

                  <span>Stage {user.unlockedStageOrder}/10</span>

                  <span aria-hidden="true" className="text-slate-700">
                    ·
                  </span>

                  <span className="font-mono tabular-nums text-[#F5F8FF]">
                    {user.streak}d streak
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate('profile')}
                  className="px-3 py-1.5 rounded-lg bg-[#0D1728] border border-slate-700/80 text-[#F5F8FF] hover:border-[#00F5A0]/50 transition-colors whitespace-nowrap cursor-pointer font-mono"
                >
                  @{user.handle}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F] hover:brightness-110 transition-all whitespace-nowrap cursor-pointer"
              >
                Sign In
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>

        <CreatorFooter onNavigate={onNavigate} />
      </div>
    </div>
  );
}
