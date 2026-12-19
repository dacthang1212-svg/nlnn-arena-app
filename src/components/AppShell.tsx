import React, { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  FileCheck2,
  Gamepad2,
  Menu,
  Pencil,
  SlidersHorizontal,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { SidebarTabId, StudentProfile } from '../types/game';
import { getAvatarInitials, getDisplayName } from '../game/profile';
import { AcademicLogo3D, StudentAvatar3D } from './ModeIcons3D';

interface AppShellProps {
  activeTab: SidebarTabId;
  muted: boolean;
  customQuestionCount: number;
  studentProfile: StudentProfile;
  onSelectTab: (tab: SidebarTabId) => void;
  onOpenImport: () => void;
  onOpenEditName: () => void;
  onToggleMute: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: {
  id: SidebarTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'arena', label: 'Đấu trường Game', icon: Gamepad2 },
  { id: 'study', label: 'Góc Ôn Tập', icon: BookOpen },
  { id: 'mockExam', label: 'Thi thử & Đề thi', icon: FileCheck2 },
  { id: 'stats', label: 'Thống kê tiến độ', icon: BarChart3 },
  { id: 'leaderboard', label: 'Kỷ lục cá nhân', icon: Trophy },
];

export const AppShell: React.FC<AppShellProps> = ({
  activeTab,
  muted,
  customQuestionCount,
  studentProfile,
  onSelectTab,
  onOpenImport,
  onOpenEditName,
  onToggleMute,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const displayName = getDisplayName(studentProfile);
  const initials = getAvatarInitials(displayName);

  const handleNavClick = (tab: SidebarTabId) => {
    setMobileMenuOpen(false);
    onSelectTab(tab);
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-white/80 backdrop-blur-xl">
      {/* Top 3D Academic Brand Header */}
      <div className="px-4 pt-5 pb-4 border-b border-blue-100/80 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <AcademicLogo3D size="md" />
          <div className="min-w-0">
            <div className="font-display text-[17.5px] font-extrabold tracking-tight text-slate-900 leading-none whitespace-nowrap">
              NLNN ARENA
            </div>
            <p className="text-[10.5px] font-medium text-slate-500 mt-1 whitespace-nowrap tracking-[-0.01em]">
              Ôn thi Năng lực Ngoại ngữ A1 - A2
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Đóng thanh điều hướng"
          className="lg:hidden w-9 h-9 rounded-xl text-slate-500 hover:bg-blue-50 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Primary Navigation Menu */}
      <nav className="flex-1 px-3.5 py-4 space-y-1.5 overflow-y-auto" aria-label="Điều hướng chính">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-nav-tab={item.id}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => handleNavClick(item.id)}
              className={`relative w-full min-h-[44px] pl-3.5 pr-4 py-2.5 rounded-xl text-[13.5px] font-semibold flex items-center gap-3 transition-all duration-150 cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] text-white shadow-[0_8px_20px_-5px_rgba(29,78,216,0.48)]'
                  : 'text-slate-600 hover:text-[#1D4ED8] hover:bg-blue-50/85'
              }`}
            >
              <Icon
                className={`w-[18px] h-[18px] shrink-0 stroke-[1.75] ${
                  isActive ? 'text-white' : 'text-slate-500'
                }`}
              />
              <span className="truncate flex-1 text-left">{item.label}</span>
              {isActive && (
                <span
                  aria-hidden="true"
                  data-testid="sidebar-active-gold-bar"
                  className="w-1.5 h-6 rounded-full bg-[#F59E0B] shadow-[0_0_8px_rgba(245,158,11,0.7)] shrink-0"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Sidebar Footer: Framed Student Profile Card + 2 Square Tactile Action Buttons */}
      <div className="px-3.5 py-4 border-t border-blue-100/80">
        <div
          className="rounded-2xl bg-gradient-to-br from-white via-white to-blue-50/70 border border-blue-100/90 p-3 shadow-[0_4px_14px_-6px_rgba(30,58,138,0.12)] space-y-3"
          data-testid="sidebar-student-badge"
        >
          {/* Student Avatar + Name + Quick Rename */}
          <div className="flex items-center gap-2.5">
            <StudentAvatar3D initials={initials} />
            <div className="min-w-0 flex-1">
              <div
                className="text-[13.5px] font-bold text-slate-900 truncate leading-tight"
                title={`${displayName} · Sinh viên`}
              >
                {displayName}
              </div>
              <div className="text-[11px] font-medium text-slate-500 truncate mt-0.5">
                Sinh viên
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenEditName();
              }}
              aria-label="Đổi tên sinh viên"
              title="Đổi tên sinh viên"
              data-testid="edit-student-name-btn"
              className="w-8 h-8 rounded-lg border border-blue-100 bg-white hover:bg-blue-50 hover:border-blue-300 text-slate-500 hover:text-[#1D4ED8] flex items-center justify-center cursor-pointer transition-colors shrink-0 shadow-2xs"
            >
              <Pencil className="w-3.5 h-3.5 stroke-[1.8]" />
            </button>
          </div>

          {/* 2 Compact Square Action Controls + Status Label */}
          <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
            <div className="text-[11px] font-medium text-slate-500 truncate">
              {customQuestionCount > 0
                ? `+${customQuestionCount} câu tự tải`
                : muted
                ? 'Âm thanh tắt'
                : 'Âm thanh & TTS bật'}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenImport();
                }}
                aria-label="Cài đặt và tải thêm đề (.csv/.json)"
                title="Cài đặt / Tải đề (.csv/.json)"
                data-testid="sidebar-import-btn"
                className="relative w-9 h-9 rounded-xl border border-slate-200/90 bg-white hover:bg-blue-50 hover:border-blue-300 text-slate-700 hover:text-[#1D4ED8] flex items-center justify-center cursor-pointer transition-colors shadow-[0_2px_0_#E2E8F0]"
              >
                <SlidersHorizontal className="w-4 h-4 stroke-[1.8]" />
                {customQuestionCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#1D4ED8] text-white text-[9px] font-mono font-bold flex items-center justify-center">
                    {customQuestionCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={onToggleMute}
                aria-pressed={!muted}
                aria-label={muted ? 'Bật âm thanh và giọng đọc' : 'Tắt âm thanh và giọng đọc'}
                title={muted ? 'Bật âm thanh & TTS' : 'Tắt âm thanh & TTS'}
                data-testid="sidebar-audio-btn"
                className={`w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer transition-colors shadow-[0_2px_0_#E2E8F0] ${
                  muted
                    ? 'border-slate-200 bg-slate-50 text-slate-400 hover:text-slate-600'
                    : 'border-blue-200 bg-blue-50/70 text-[#1D4ED8] hover:bg-blue-100/80'
                }`}
              >
                {muted ? (
                  <VolumeX className="w-4 h-4 stroke-[1.8]" />
                ) : (
                  <Volume2 className="w-4 h-4 stroke-[1.8]" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-daylight-glass text-slate-900 flex flex-col lg:p-3.5 xl:p-5">
      {/* Floating Rounded-3xl Glass Application Frame */}
      <div
        className="flex-1 min-h-0 w-full max-w-[1440px] mx-auto flex flex-col lg:flex-row lg:rounded-3xl lg:border lg:border-white/95 lg:bg-white/65 lg:backdrop-blur-xl lg:shadow-[0_24px_64px_-16px_rgba(30,58,138,0.14),0_6px_20px_-6px_rgba(15,23,42,0.05)] lg:overflow-hidden"
        data-testid="app-glass-frame"
      >
        {/* Desktop Fixed Left Frosted Sidebar */}
        <aside
          className="hidden lg:flex lg:w-[264px] lg:shrink-0 lg:flex-col border-r border-blue-100/80 h-full"
          aria-label="Thanh điều hướng bên trái"
        >
          {renderSidebarContent()}
        </aside>

        {/* Mobile Compact Sticky Top Bar (< 15% viewport height) */}
        <header className="lg:hidden sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-blue-100 px-3.5 h-14 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Mở menu điều hướng"
              className="w-10 h-10 -ml-1 rounded-xl text-slate-700 hover:bg-blue-50 flex items-center justify-center cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <AcademicLogo3D size="sm" />
            <span className="font-display font-extrabold text-base tracking-tight text-slate-900 whitespace-nowrap truncate">
              NLNN ARENA
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            className="w-10 h-10 rounded-xl border border-blue-100 bg-white text-slate-700 flex items-center justify-center cursor-pointer shrink-0 shadow-2xs"
          >
            {muted ? (
              <VolumeX className="w-4 h-4 text-slate-400" />
            ) : (
              <Volume2 className="w-4 h-4 text-[#1D4ED8]" />
            )}
          </button>
        </header>

        {/* Mobile Drawer Overlay */}
        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <div
              className="fixed inset-0 bg-slate-900/35 backdrop-blur-[2px]"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative z-10 w-[280px] max-w-[84vw] h-full bg-white shadow-2xl border-r border-blue-100">
              {renderSidebarContent()}
            </aside>
          </div>
        )}

        {/* Independent Scrolling Right Content Area */}
        <div className="flex-1 min-w-0 lg:h-full lg:overflow-y-auto flex flex-col bg-gradient-to-br from-white/40 via-[#F8FAFC]/65 to-[#EFF6FF]/60">
          <div className="flex-1 w-full max-w-[1140px] mx-auto px-4 sm:px-6 lg:px-7 py-5 sm:py-6 flex flex-col">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
};
