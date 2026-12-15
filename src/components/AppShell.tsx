import React, { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  FileCheck2,
  Gamepad2,
  Menu,
  Pencil,
  Trophy,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { SidebarTabId, StudentProfile } from '../types/game';
import { getAvatarInitials, getDisplayName } from '../game/profile';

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

function AcademicLogoMark() {
  return (
    <svg
      viewBox="0 0 36 36"
      className="w-9 h-9 shrink-0"
      aria-hidden="true"
    >
      <rect x="1.5" y="1.5" width="33" height="33" rx="9" fill="#1D4ED8" />
      <path
        d="M9.5 13.5L18 9.5L26.5 13.5L18 17.5L9.5 13.5Z"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path
        d="M12 16.5V22.5C12 24.1 14.7 25.5 18 25.5C21.3 25.5 24 24.1 24 22.5V16.5"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M26.5 13.5V21.5"
        fill="none"
        stroke="#FBBF24"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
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
  { id: 'leaderboard', label: 'Bảng xếp hạng', icon: Trophy },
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
    <div className="flex flex-col h-full bg-white">
      {/* Brand Header */}
      <div className="px-5 pt-5 pb-4 border-b border-slate-100 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <AcademicLogoMark />
          <div className="min-w-0">
            <div className="font-display text-[17px] font-extrabold tracking-tight text-slate-900 leading-none whitespace-nowrap">
              NLNN ARENA
            </div>
            <p className="text-[11px] text-slate-500 mt-1 truncate">
              Ôn thi Năng lực Ngoại ngữ A1 - A2
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Đóng thanh điều hướng"
          className="lg:hidden w-9 h-9 rounded-lg text-slate-500 hover:bg-slate-100 flex items-center justify-center cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Primary Menu */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Điều hướng chính">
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
              className={`w-full min-h-[42px] px-3.5 py-2.5 rounded-xl text-[13.5px] font-semibold flex items-center gap-3 transition-colors cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-[#1D4ED8] text-white shadow-[0_1px_2px_rgba(29,78,216,0.22)]'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
              }`}
            >
              <Icon
                className={`w-[18px] h-[18px] shrink-0 stroke-[1.75] ${
                  isActive ? 'text-white' : 'text-slate-500'
                }`}
              />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Sidebar Footer: Tools + Student Profile */}
      <div className="px-3 py-3.5 border-t border-slate-100 space-y-1.5">
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onOpenImport();
          }}
          className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-slate-100 text-slate-700 text-xs font-semibold flex items-center gap-2.5 cursor-pointer transition-colors whitespace-nowrap"
        >
          <Upload className="w-4 h-4 text-[#1D4ED8] shrink-0 stroke-[1.75]" />
          <span className="truncate">
            Tải đề (.csv/.json){customQuestionCount > 0 ? ` · +${customQuestionCount}` : ''}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleMute}
          aria-pressed={!muted}
          className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer transition-colors whitespace-nowrap"
        >
          <span className="inline-flex items-center gap-2.5 truncate">
            {muted ? (
              <VolumeX className="w-4 h-4 text-slate-400 shrink-0 stroke-[1.75]" />
            ) : (
              <Volume2 className="w-4 h-4 text-[#1D4ED8] shrink-0 stroke-[1.75]" />
            )}
            <span>{muted ? 'Âm thanh đang tắt' : 'Âm thanh & TTS bật'}</span>
          </span>
          <span
            className={`text-[11px] font-mono font-bold ${
              muted ? 'text-slate-400' : 'text-emerald-700'
            }`}
          >
            {muted ? 'OFF' : 'ON'}
          </span>
        </button>

        <div
          className="pt-2.5 mt-1 border-t border-slate-100 flex items-center gap-2.5 px-1.5"
          data-testid="sidebar-student-badge"
        >
          <div
            className="w-9 h-9 rounded-xl bg-slate-900 text-white font-display font-bold text-xs flex items-center justify-center shrink-0 tracking-tight"
            aria-hidden="true"
          >
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div
              className="text-[13px] font-bold text-slate-900 truncate leading-tight"
              title={`${displayName} · Sinh viên`}
            >
              {displayName}
            </div>
            <div className="text-[11px] text-slate-500 truncate mt-0.5">Sinh viên</div>
          </div>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenEditName();
            }}
            aria-label="Đổi tên sinh viên"
            title="Đổi tên"
            data-testid="edit-student-name-btn"
            className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-blue-50 hover:border-blue-200 text-slate-500 hover:text-[#1D4ED8] flex items-center justify-center cursor-pointer transition-colors shrink-0"
          >
            <Pencil className="w-3.5 h-3.5 stroke-[1.8]" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-[#F8FAFC] text-slate-900 flex flex-col lg:flex-row">
      {/* Desktop Fixed Left Sidebar */}
      <aside
        className="hidden lg:flex lg:w-[264px] lg:shrink-0 lg:flex-col border-r border-slate-200/90 bg-white h-screen"
        aria-label="Thanh điều hướng bên trái"
      >
        {renderSidebarContent()}
      </aside>

      {/* Mobile Compact Sticky Top Bar (< 15% viewport height) */}
      <header className="lg:hidden sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-3.5 h-14 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Mở menu điều hướng"
            className="w-10 h-10 -ml-1 rounded-xl text-slate-700 hover:bg-slate-100 flex items-center justify-center cursor-pointer shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
          <AcademicLogoMark />
          <span className="font-display font-extrabold text-base tracking-tight text-slate-900 whitespace-nowrap truncate">
            NLNN ARENA
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
          className="w-10 h-10 rounded-xl border border-slate-200 bg-white text-slate-700 flex items-center justify-center cursor-pointer shrink-0"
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
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[276px] max-w-[84vw] h-full bg-white shadow-xl border-r border-slate-200">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Independent Scrolling Right Content Area */}
      <div className="flex-1 min-w-0 lg:h-screen lg:overflow-y-auto flex flex-col">
        <div className="flex-1 w-full max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 flex flex-col">
          {children}
        </div>
      </div>
    </div>
  );
};
