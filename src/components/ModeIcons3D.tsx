import React from 'react';
import { MiniGameId } from '../types/game';

/** 3D Royal Blue Academic Crest with Metallic Gold Rim for Sidebar & Mobile Header */
export const AcademicLogo3D: React.FC<{ size?: 'sm' | 'md' }> = ({ size = 'md' }) => {
  const dim = size === 'sm' ? 'w-9 h-9' : 'w-11 h-11';
  return (
    <div
      className={`${dim} rounded-2xl p-[2px] bg-gradient-to-br from-amber-300 via-yellow-400 to-amber-600 shadow-[0_6px_14px_-4px_rgba(29,78,216,0.45),0_2px_6px_rgba(245,158,11,0.3)] shrink-0`}
      aria-hidden="true"
    >
      <div className="w-full h-full rounded-[14px] bg-gradient-to-br from-[#3B82F6] via-[#2563EB] to-[#1E3A8A] flex items-center justify-center relative overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/30 to-transparent pointer-events-none" />
        <svg viewBox="0 0 36 36" className="w-7 h-7 relative z-10">
          <defs>
            <linearGradient id="logoGold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="55%" stopColor="#FBBF24" />
              <stop offset="100%" stopColor="#D97706" />
            </linearGradient>
            <linearGradient id="logoCap" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#DBEAFE" />
            </linearGradient>
          </defs>
          <path
            d="M6.5 14L18 8.5L29.5 14L18 19.5L6.5 14Z"
            fill="url(#logoCap)"
            stroke="#1E3A8A"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          <path
            d="M11 16.8V22.8C11 24.8 14.1 26.5 18 26.5C21.9 26.5 25 24.8 25 22.8V16.8L18 20.1L11 16.8Z"
            fill="url(#logoCap)"
            fillOpacity="0.92"
            stroke="#1E40AF"
            strokeWidth="0.8"
            strokeLinejoin="round"
          />
          <path
            d="M27.5 15V23.2"
            stroke="url(#logoGold)"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
          <circle cx="27.5" cy="24.5" r="2.1" fill="url(#logoGold)" />
        </svg>
      </div>
    </div>
  );
};

/** Illustrated 3D Academic Student Avatar for Sidebar Profile Card */
export const StudentAvatar3D: React.FC<{ initials: string }> = ({ initials }) => (
  <div
    className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#2563EB] via-[#1D4ED8] to-[#1E3A8A] p-[1.5px] shadow-[0_4px_10px_-2px_rgba(29,78,216,0.38)] shrink-0"
    aria-hidden="true"
  >
    <div className="w-full h-full rounded-[10.5px] bg-gradient-to-b from-blue-500/20 to-indigo-950/20 flex items-center justify-center relative overflow-hidden">
      <div className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/25 to-transparent" />
      <svg viewBox="0 0 36 36" className="w-8 h-8 relative z-10">
        <defs>
          <linearGradient id="avatarSkin" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FEF3C7" />
            <stop offset="100%" stopColor="#FDE68A" />
          </linearGradient>
          <linearGradient id="avatarGown" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#93C5FD" />
            <stop offset="100%" stopColor="#60A5FA" />
          </linearGradient>
        </defs>
        <path d="M8 31C8.8 25.5 13 23 18 23C23 23 27.2 25.5 28 31Z" fill="url(#avatarGown)" />
        <circle cx="18" cy="15.5" r="5.6" fill="url(#avatarSkin)" />
        <path d="M11 11.2L18 8L25 11.2L18 14L11 11.2Z" fill="#0F172A" />
        <path d="M24 11.8V16.2" stroke="#FBBF24" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <span className="sr-only">{initials}</span>
    </div>
  </div>
);

/** Crisp 3D Layered Tactile Mode Illustrations for the 6 Bento Cards */
export const ModeIcon3D: React.FC<{ mode: MiniGameId }> = ({ mode }) => {
  switch (mode) {
    case 'bossBattle':
      // 01. 3D Warrior Boss Head + Dual Mini HP Bars (Red & Green) underneath
      return (
        <div
          className="w-16 h-16 rounded-2xl bg-gradient-to-br from-rose-50 via-orange-50 to-amber-50 border border-rose-200/80 shadow-[inset_0_2px_4px_rgba(255,255,255,0.9),0_6px_14px_-6px_rgba(244,63,94,0.28)] flex flex-col items-center justify-center p-1.5 shrink-0"
          aria-hidden="true"
        >
          <svg viewBox="0 0 56 56" className="w-full h-full">
            <defs>
              <linearGradient id="bossHelm" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FB7185" />
                <stop offset="55%" stopColor="#E11D48" />
                <stop offset="100%" stopColor="#881337" />
              </linearGradient>
              <linearGradient id="bossGold" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="100%" stopColor="#D97706" />
              </linearGradient>
            </defs>
            {/* Golden warrior horns */}
            <path d="M14 21C9.5 16 10 9.5 15.5 7.5C14 11.5 15.5 14.5 18.5 16Z" fill="url(#bossGold)" />
            <path d="M42 21C46.5 16 46 9.5 40.5 7.5C42 11.5 40.5 14.5 37.5 16Z" fill="url(#bossGold)" />
            {/* 3D Armored Helmet */}
            <path
              d="M28 9L40 15.5V27.5C40 33.8 34.8 38.2 28 40C21.2 38.2 16 33.8 16 27.5V15.5L28 9Z"
              fill="url(#bossHelm)"
              stroke="#9F1239"
              strokeWidth="1.2"
            />
            {/* Top specular sheen */}
            <path d="M28 10.5L38 16V20L28 15L18 20V16L28 10.5Z" fill="#FFFFFF" fillOpacity="0.22" />
            {/* Crown crest */}
            <path d="M28 11.5L30.5 19.5H25.5L28 11.5Z" fill="url(#bossGold)" />
            {/* Visor & Glowing Eyes */}
            <path d="M19.5 23.5H36.5L34.5 30.5H21.5L19.5 23.5Z" fill="#1E1B4B" />
            <path d="M22.2 26.2L26.2 27.4L22.6 28.4Z" fill="#FDE047" />
            <path d="M33.8 26.2L29.8 27.4L33.4 28.4Z" fill="#FDE047" />
            {/* Mini Dual HP Bars underneath (Green Student HP + Red Boss HP) */}
            <rect x="6" y="44" width="20" height="4.5" rx="2.25" fill="#E2E8F0" />
            <rect x="6" y="44" width="16.5" height="4.5" rx="2.25" fill="#10B981" />
            <rect x="30" y="44" width="20" height="4.5" rx="2.25" fill="#E2E8F0" />
            <rect x="30" y="44" width="13.5" height="4.5" rx="2.25" fill="#EF4444" />
          </svg>
        </div>
      );

    case 'speedQuiz':
      // 02. 3D Royal Blue Stopwatch with glossy face & golden crown
      return (
        <div
          className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-50 via-sky-50 to-indigo-50 border border-blue-200/80 shadow-[inset_0_2px_4px_rgba(255,255,255,0.9),0_6px_14px_-6px_rgba(37,99,235,0.28)] flex items-center justify-center p-1.5 shrink-0"
          aria-hidden="true"
        >
          <svg viewBox="0 0 56 56" className="w-full h-full">
            <defs>
              <linearGradient id="watchBody" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#60A5FA" />
                <stop offset="50%" stopColor="#2563EB" />
                <stop offset="100%" stopColor="#1E3A8A" />
              </linearGradient>
              <linearGradient id="watchDial" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="100%" stopColor="#EFF6FF" />
              </linearGradient>
            </defs>
            {/* Top plunger & side pusher */}
            <rect x="23" y="6" width="10" height="4.5" rx="2" fill="#F59E0B" />
            <rect x="26" y="10" width="4" height="4" fill="#1D4ED8" />
            <rect x="39.5" y="12.5" width="5.5" height="3.5" rx="1.2" transform="rotate(35 39.5 12.5)" fill="#3B82F6" />
            {/* Outer 3D metallic case */}
            <circle cx="28" cy="31" r="18.5" fill="url(#watchBody)" />
            <circle cx="28" cy="31" r="14.5" fill="url(#watchDial)" stroke="#BFDBFE" strokeWidth="1.2" />
            {/* Speed arc */}
            <path d="M28 19.5A11.5 11.5 0 0 1 38.8 27" fill="none" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" />
            {/* Hands */}
            <path d="M28 31V22.5" stroke="#1E3A8A" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M28 31L34.5 34.5" stroke="#EF4444" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="28" cy="31" r="2.6" fill="#1D4ED8" />
            {/* Specular gloss */}
            <path d="M17 25A13 13 0 0 1 28 17" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
          </svg>
        </div>
      );

    case 'fastMatch':
      // 03. 3D Red Triangle Road Sign + Traffic Light + Dialogue Speech Bubble
      return (
        <div
          className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-50 via-teal-50 to-cyan-50 border border-emerald-200/80 shadow-[inset_0_2px_4px_rgba(255,255,255,0.9),0_6px_14px_-6px_rgba(16,185,129,0.28)] flex items-center justify-center p-1.5 shrink-0"
          aria-hidden="true"
        >
          <svg viewBox="0 0 56 56" className="w-full h-full">
            <defs>
              <linearGradient id="triRed" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FB7185" />
                <stop offset="100%" stopColor="#DC2626" />
              </linearGradient>
              <linearGradient id="bubbleGreen" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#34D399" />
                <stop offset="100%" stopColor="#059669" />
              </linearGradient>
            </defs>
            {/* 3D Red Warning Triangle Sign (top-left) */}
            <path
              d="M21 9L34 31H8L21 9Z"
              fill="url(#triRed)"
              stroke="#B91C1C"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path d="M21 14.5L29.5 28.5H12.5L21 14.5Z" fill="#FFFBEB" />
            <rect x="20" y="19" width="2.2" height="5.5" rx="1.1" fill="#DC2626" />
            <circle cx="21.1" cy="26.6" r="1.2" fill="#DC2626" />
            {/* Mini 3D Traffic Light (top-right) */}
            <rect x="37" y="9" width="11.5" height="23" rx="4" fill="#1E293B" stroke="#475569" strokeWidth="1" />
            <circle cx="42.75" cy="14.5" r="2.3" fill="#EF4444" />
            <circle cx="42.75" cy="20.5" r="2.3" fill="#FBBF24" />
            <circle cx="42.75" cy="26.5" r="2.3" fill="#10B981" />
            {/* 3D Speech Bubble (bottom) */}
            <path
              d="M20 35C20 32.8 21.8 31 24 31H44C46.2 31 48 32.8 48 35V43C48 45.2 46.2 47 44 47H31L25 51V47H24C21.8 47 20 45.2 20 43V35Z"
              fill="url(#bubbleGreen)"
            />
            <circle cx="29" cy="39" r="1.8" fill="#FFFFFF" />
            <circle cx="34.5" cy="39" r="1.8" fill="#FFFFFF" />
            <circle cx="40" cy="39" r="1.8" fill="#FFFFFF" />
          </svg>
        </div>
      );

    case 'scramble':
      // 04. 3D Colorful Letter Blocks (A, B, C)
      return (
        <div
          className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-50 via-violet-50 to-purple-50 border border-indigo-200/80 shadow-[inset_0_2px_4px_rgba(255,255,255,0.9),0_6px_14px_-6px_rgba(99,102,241,0.28)] flex items-center justify-center p-1.5 shrink-0"
          aria-hidden="true"
        >
          <svg viewBox="0 0 56 56" className="w-full h-full">
            <defs>
              <linearGradient id="blkIndigo" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#818CF8" />
                <stop offset="100%" stopColor="#4338CA" />
              </linearGradient>
              <linearGradient id="blkAmber" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FCD34D" />
                <stop offset="100%" stopColor="#D97706" />
              </linearGradient>
              <linearGradient id="blkSky" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#38BDF8" />
                <stop offset="100%" stopColor="#0284C7" />
              </linearGradient>
            </defs>
            {/* Top block A */}
            <rect x="17" y="7" width="22" height="20" rx="5" fill="#312E81" />
            <rect x="17" y="5.5" width="22" height="19" rx="5" fill="url(#blkIndigo)" />
            <text x="28" y="19.5" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="800" fontFamily="sans-serif">A</text>
            {/* Bottom-left block B */}
            <rect x="6.5" y="29.5" width="20.5" height="20" rx="5" fill="#92400E" />
            <rect x="6.5" y="28" width="20.5" height="19" rx="5" fill="url(#blkAmber)" />
            <text x="16.8" y="42" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="800" fontFamily="sans-serif">B</text>
            {/* Bottom-right block C */}
            <rect x="29" y="29.5" width="20.5" height="20" rx="5" fill="#075985" />
            <rect x="29" y="28" width="20.5" height="19" rx="5" fill="url(#blkSky)" />
            <text x="39.3" y="42" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="800" fontFamily="sans-serif">C</text>
          </svg>
        </div>
      );

    case 'mockExam':
      // 05. 3D EXAM Paper Sheet with Emerald Checkmark & Mini Golden Clock
      return (
        <div
          className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-50 via-yellow-50 to-orange-50 border border-amber-300/80 shadow-[inset_0_2px_4px_rgba(255,255,255,0.9),0_6px_14px_-6px_rgba(217,119,6,0.3)] flex items-center justify-center p-1.5 shrink-0"
          aria-hidden="true"
        >
          <svg viewBox="0 0 56 56" className="w-full h-full">
            <defs>
              <linearGradient id="examPaper" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="100%" stopColor="#FEF3C7" />
              </linearGradient>
              <linearGradient id="examHeader" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#2563EB" />
                <stop offset="100%" stopColor="#1D4ED8" />
              </linearGradient>
            </defs>
            {/* Back paper shadow */}
            <rect x="11" y="9" width="30" height="39" rx="5" fill="#FDE68A" />
            {/* Front 3D Exam Sheet */}
            <rect x="8" y="6.5" width="31" height="40" rx="5" fill="url(#examPaper)" stroke="#F59E0B" strokeWidth="1.2" />
            <rect x="12" y="10.5" width="23" height="7" rx="2.5" fill="url(#examHeader)" />
            <text x="23.5" y="15.8" textAnchor="middle" fill="#FFFFFF" fontSize="6" fontWeight="800" fontFamily="sans-serif">EXAM</text>
            {/* Lines */}
            <rect x="12" y="21.5" width="17" height="2.4" rx="1.2" fill="#94A3B8" />
            <rect x="12" y="27" width="14" height="2.4" rx="1.2" fill="#CBD5E1" />
            <rect x="12" y="32.5" width="12" height="2.4" rx="1.2" fill="#CBD5E1" />
            {/* Emerald Checkmark Seal */}
            <circle cx="38" cy="39" r="9.5" fill="#10B981" stroke="#FFFFFF" strokeWidth="2" />
            <path d="M33.8 39.2L36.8 42.2L42.5 36.2" fill="none" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            {/* Mini Golden Clock (top-right) */}
            <circle cx="42" cy="15.5" r="7.5" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="1.6" />
            <circle cx="42" cy="15.5" r="5" fill="#FFFBEB" />
            <path d="M42 12.6V15.5L44.2 16.8" fill="none" stroke="#B45309" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </div>
      );

    case 'survival':
      // 06. 3D Blazing Flame + Heart "❤️ x3" Badge
      return (
        <div
          className="w-16 h-16 rounded-2xl bg-gradient-to-br from-orange-50 via-amber-50 to-rose-50 border border-orange-200/80 shadow-[inset_0_2px_4px_rgba(255,255,255,0.9),0_6px_14px_-6px_rgba(234,88,12,0.3)] flex items-center justify-center p-1.5 shrink-0"
          aria-hidden="true"
        >
          <svg viewBox="0 0 56 56" className="w-full h-full">
            <defs>
              <linearGradient id="flameOuter" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FB923C" />
                <stop offset="55%" stopColor="#EA580C" />
                <stop offset="100%" stopColor="#DC2626" />
              </linearGradient>
              <linearGradient id="flameCore" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="100%" stopColor="#F59E0B" />
              </linearGradient>
            </defs>
            {/* Outer 3D Flame */}
            <path
              d="M27.5 6C27.5 6 38.5 14.5 38.5 26C38.5 34.5 33.2 41 25.5 41C17.8 41 12.5 34.8 12.5 27C12.5 21.5 16 17.5 18 15.5C18 19.5 20.5 21 21.5 20C21.5 14 27.5 6 27.5 6Z"
              fill="url(#flameOuter)"
            />
            {/* Bright Inner Core */}
            <path
              d="M26 19C26 19 32 24.5 32 30.2C32 34.8 29.1 38 25.5 38C21.9 38 19 34.8 19 30.5C19 27.5 21 25.2 22.5 24C22.5 26 24 27 24.5 26.2C24.5 23 26 19 26 19Z"
              fill="url(#flameCore)"
            />
            {/* Bottom-right Heart x3 Badge */}
            <rect x="24" y="36.5" width="27" height="14" rx="7" fill="#FFFFFF" stroke="#FDA4AF" strokeWidth="1.3" />
            <path
              d="M32.5 46.8L31.7 46.1C29.4 44.1 28 42.9 28 41.3C28 40 29 39 30.3 39C31 39 31.8 39.4 32.5 40C33.2 39.4 34 39 34.7 39C36 39 37 40 37 41.3C37 42.9 35.6 44.1 33.3 46.1L32.5 46.8Z"
              fill="#E11D48"
            />
            <text x="43" y="46.2" textAnchor="middle" fill="#BE123C" fontSize="8.5" fontWeight="800" fontFamily="monospace">x3</text>
          </svg>
        </div>
      );
  }
};
