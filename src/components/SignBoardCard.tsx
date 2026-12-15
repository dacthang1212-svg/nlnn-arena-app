import React from 'react';
import { SignIconKey, SignMatchItem, SignVisualStyle } from '../types/game';

interface SignBoardCardProps {
  item: SignMatchItem;
  selected?: boolean;
  matched?: boolean;
  error?: boolean;
  compact?: boolean;
}

const STYLE_MAP: Record<
  SignVisualStyle,
  {
    outerBg: string;
    border: string;
    plateBg: string;
    badgeBg: string;
    titleColor: string;
    subColor: string;
    iconColor: string;
  }
> = {
  prohibition: {
    outerBg: 'bg-red-600',
    border: 'border-red-700',
    plateBg: 'bg-white',
    badgeBg: 'bg-red-50',
    titleColor: 'text-red-700',
    subColor: 'text-slate-700',
    iconColor: '#DC2626',
  },
  warning: {
    outerBg: 'bg-amber-400',
    border: 'border-amber-600',
    plateBg: 'bg-amber-50',
    badgeBg: 'bg-amber-400',
    titleColor: 'text-slate-950',
    subColor: 'text-slate-800',
    iconColor: '#0F172A',
  },
  notice: {
    outerBg: 'bg-blue-700',
    border: 'border-blue-800',
    plateBg: 'bg-white',
    badgeBg: 'bg-blue-50',
    titleColor: 'text-blue-900',
    subColor: 'text-slate-700',
    iconColor: '#1D4ED8',
  },
  discount: {
    outerBg: 'bg-orange-600',
    border: 'border-orange-700',
    plateBg: 'bg-orange-50',
    badgeBg: 'bg-white',
    titleColor: 'text-orange-800',
    subColor: 'text-orange-950',
    iconColor: '#C2410C',
  },
  schedule: {
    outerBg: 'bg-indigo-700',
    border: 'border-indigo-800',
    plateBg: 'bg-white',
    badgeBg: 'bg-indigo-50',
    titleColor: 'text-indigo-900',
    subColor: 'text-slate-700',
    iconColor: '#4338CA',
  },
  direction: {
    outerBg: 'bg-emerald-700',
    border: 'border-emerald-800',
    plateBg: 'bg-emerald-50',
    badgeBg: 'bg-white',
    titleColor: 'text-emerald-950',
    subColor: 'text-emerald-900',
    iconColor: '#047857',
  },
};

function SignSvgIcon({ icon, color }: { icon: SignIconKey; color: string }) {
  switch (icon) {
    case 'no-phone':
      return (
        <svg viewBox="0 0 28 28" className="w-6 h-6 shrink-0" aria-hidden="true">
          <rect x="9" y="5" width="10" height="18" rx="2" fill="none" stroke={color} strokeWidth="2" />
          <circle cx="14" cy="19.5" r="1" fill={color} />
          <circle cx="14" cy="14" r="12" fill="none" stroke={color} strokeWidth="2.2" />
          <line x1="6" y1="6" x2="22" y2="22" stroke={color} strokeWidth="2.2" />
        </svg>
      );
    case 'no-food':
      return (
        <svg viewBox="0 0 28 28" className="w-6 h-6 shrink-0" aria-hidden="true">
          <path d="M9 14h10l-1 7h-8l-1-7zM11 10h6" fill="none" stroke={color} strokeWidth="1.9" strokeLinecap="round" />
          <circle cx="14" cy="14" r="12" fill="none" stroke={color} strokeWidth="2.2" />
          <line x1="6" y1="6" x2="22" y2="22" stroke={color} strokeWidth="2.2" />
        </svg>
      );
    case 'no-photo':
      return (
        <svg viewBox="0 0 28 28" className="w-6 h-6 shrink-0" aria-hidden="true">
          <rect x="7" y="10" width="14" height="10" rx="2" fill="none" stroke={color} strokeWidth="1.9" />
          <circle cx="14" cy="15" r="2.5" fill="none" stroke={color} strokeWidth="1.8" />
          <circle cx="14" cy="14" r="12" fill="none" stroke={color} strokeWidth="2.2" />
          <line x1="6" y1="6" x2="22" y2="22" stroke={color} strokeWidth="2.2" />
        </svg>
      );
    case 'no-smoking':
      return (
        <svg viewBox="0 0 28 28" className="w-6 h-6 shrink-0" aria-hidden="true">
          <rect x="6" y="14" width="14" height="3.5" rx="0.8" fill="none" stroke={color} strokeWidth="1.8" />
          <circle cx="14" cy="14" r="12" fill="none" stroke={color} strokeWidth="2.2" />
          <line x1="6" y1="6" x2="22" y2="22" stroke={color} strokeWidth="2.2" />
        </svg>
      );
    case 'no-parking':
      return (
        <svg viewBox="0 0 28 28" className="w-6 h-6 shrink-0" aria-hidden="true">
          <circle cx="14" cy="14" r="12" fill="none" stroke={color} strokeWidth="2.2" />
          <text x="14" y="19" textAnchor="middle" fontSize="13" fontWeight="800" fill={color}>
            P
          </text>
          <line x1="6" y1="6" x2="22" y2="22" stroke={color} strokeWidth="2.2" />
        </svg>
      );
    case 'warning':
      return (
        <svg viewBox="0 0 28 28" className="w-6 h-6 shrink-0" aria-hidden="true">
          <path d="M14 3L26 24H2L14 3Z" fill="none" stroke={color} strokeWidth="2.2" strokeLinejoin="round" />
          <line x1="14" y1="10" x2="14" y2="17" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="14" cy="20.8" r="1.4" fill={color} />
        </svg>
      );
    case 'clock':
      return (
        <svg viewBox="0 0 28 28" className="w-6 h-6 shrink-0" aria-hidden="true">
          <circle cx="14" cy="14" r="10.5" fill="none" stroke={color} strokeWidth="2.2" />
          <path d="M14 8v6l4 2.5" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'sale':
      return (
        <svg viewBox="0 0 28 28" className="w-6 h-6 shrink-0" aria-hidden="true">
          <path d="M4 14l9-9h10v10l-9 9L4 14z" fill="none" stroke={color} strokeWidth="2.1" strokeLinejoin="round" />
          <circle cx="18.5" cy="9.5" r="1.7" fill={color} />
        </svg>
      );
    case 'exit':
      return (
        <svg viewBox="0 0 28 28" className="w-6 h-6 shrink-0" aria-hidden="true">
          <path d="M5 4h11v20H5z" fill="none" stroke={color} strokeWidth="2" />
          <path d="M13 14h10m-3.5-3.5L23 14l-3.5 3.5" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'book':
      return (
        <svg viewBox="0 0 28 28" className="w-6 h-6 shrink-0" aria-hidden="true">
          <path d="M4 6h8a3 3 0 0 1 2 1 3 3 0 0 1 2-1h8v16h-8a3 3 0 0 0-2 1 3 3 0 0 0-2-1H4V6z" fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" />
          <line x1="14" y1="7" x2="14" y2="23" stroke={color} strokeWidth="1.8" />
        </svg>
      );
    case 'wifi':
      return (
        <svg viewBox="0 0 28 28" className="w-6 h-6 shrink-0" aria-hidden="true">
          <path d="M4 11a14 14 0 0 1 20 0M8 15a8.5 8.5 0 0 1 12 0M11.5 19a3.5 3.5 0 0 1 5 0" fill="none" stroke={color} strokeWidth="2.1" strokeLinecap="round" />
          <circle cx="14" cy="22.5" r="1.5" fill={color} />
        </svg>
      );
    case 'ticket':
      return (
        <svg viewBox="0 0 28 28" className="w-6 h-6 shrink-0" aria-hidden="true">
          <path d="M4 9h20v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4V9z" fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" />
          <line x1="11" y1="9" x2="11" y2="19" stroke={color} strokeWidth="1.8" strokeDasharray="2 2" />
        </svg>
      );
    case 'bus':
      return (
        <svg viewBox="0 0 28 28" className="w-6 h-6 shrink-0" aria-hidden="true">
          <rect x="6" y="5" width="16" height="15" rx="3" fill="none" stroke={color} strokeWidth="2" />
          <line x1="6" y1="13" x2="22" y2="13" stroke={color} strokeWidth="1.8" />
          <circle cx="9.5" cy="17" r="1.2" fill={color} />
          <circle cx="18.5" cy="17" r="1.2" fill={color} />
          <path d="M8 20v3M20 20v3" stroke={color} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'lock':
      return (
        <svg viewBox="0 0 28 28" className="w-6 h-6 shrink-0" aria-hidden="true">
          <rect x="6" y="12" width="16" height="11" rx="2" fill="none" stroke={color} strokeWidth="2" />
          <path d="M9.5 12V9a4.5 4.5 0 0 1 9 0v3" fill="none" stroke={color} strokeWidth="2" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 28 28" className="w-6 h-6 shrink-0" aria-hidden="true">
          <circle cx="14" cy="14" r="10.5" fill="none" stroke={color} strokeWidth="2.1" />
          <line x1="14" y1="12.5" x2="14" y2="19" stroke={color} strokeWidth="2.3" strokeLinecap="round" />
          <circle cx="14" cy="9" r="1.4" fill={color} />
        </svg>
      );
  }
}

export const SignBoardCard: React.FC<SignBoardCardProps> = ({
  item,
  selected = false,
  matched = false,
  error = false,
  compact = false,
}) => {
  const theme = STYLE_MAP[item.signStyle] ?? STYLE_MAP.notice;

  return (
    <div
      className={`min-h-[76px] rounded-xl p-1 border-2 flex transition-all duration-150 ${theme.outerBg} ${
        error
          ? 'border-red-900 ring-2 ring-red-400 animate-shake'
          : matched
          ? 'border-emerald-500 opacity-80'
          : selected
          ? 'border-slate-950 ring-2 ring-blue-500 scale-[1.01]'
          : theme.border
      }`}
    >
      <div
        className={`rounded-lg flex-1 ${theme.plateBg} ${
          compact ? 'px-2.5 py-2' : 'px-3 py-2.5'
        } flex items-center gap-3`}
      >
        <div
          className={`w-10 h-10 rounded-lg ${theme.badgeBg} flex items-center justify-center shrink-0`}
        >
          <SignSvgIcon icon={item.icon} color={theme.iconColor} />
        </div>
        <div className="min-w-0 text-left flex-1 pr-10">
          <div
            className={`font-display font-extrabold tracking-tight leading-tight text-sm sm:text-[15px] ${theme.titleColor}`}
          >
            {item.signHeadline}
          </div>
          <div className={`text-xs font-semibold mt-0.5 leading-snug ${theme.subColor}`}>
            {item.signSubtext}
          </div>
        </div>
      </div>
    </div>
  );
};
