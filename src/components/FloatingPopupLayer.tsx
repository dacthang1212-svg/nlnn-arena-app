import React from 'react';
import { FloatingPopupSpec, FloatingPopupTone } from '../game/animations';

interface FloatingPopupLayerProps {
  items: FloatingPopupSpec[];
  className?: string;
}

const TONE_STYLES: Record<FloatingPopupTone, string> = {
  score:
    'bg-emerald-600 text-white border border-emerald-300/80 shadow-[0_8px_20px_-4px_rgba(16,185,129,0.55)]',
  crit:
    'bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white border border-amber-200/90 shadow-[0_10px_24px_-4px_rgba(245,158,11,0.62)]',
  damage:
    'bg-rose-600 text-white border border-rose-300/80 shadow-[0_8px_20px_-4px_rgba(225,29,72,0.52)]',
  heal:
    'bg-gradient-to-r from-emerald-500 to-teal-500 text-white border border-emerald-200/90 shadow-[0_8px_20px_-4px_rgba(16,185,129,0.52)]',
  danger:
    'bg-red-600 text-white border border-red-300/80 shadow-[0_8px_20px_-4px_rgba(220,38,38,0.55)]',
  combo:
    'bg-gradient-to-r from-orange-500 to-amber-500 text-white border border-yellow-200/90 shadow-[0_8px_20px_-4px_rgba(249,115,22,0.55)]',
};

export const FloatingPopupLayer: React.FC<FloatingPopupLayerProps> = ({
  items,
  className = '',
}) => {
  if (items.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className={`pointer-events-none absolute inset-x-0 -top-3 z-30 flex flex-col items-center gap-1.5 ${className}`}
    >
      {items.map((item, idx) => {
        const alignClass =
          item.align === 'left'
            ? 'self-start ml-3'
            : item.align === 'right'
            ? 'self-end mr-3'
            : 'self-center';

        return (
          <div
            key={item.id}
            data-testid="floating-popup"
            data-popup-tone={item.tone}
            style={{ animationDelay: `${idx * 90}ms` }}
            className={`animate-float-popup px-3 py-1 rounded-full font-display font-extrabold text-xs sm:text-sm tracking-tight whitespace-nowrap ${alignClass} ${TONE_STYLES[item.tone]}`}
          >
            {item.text}
          </div>
        );
      })}
    </div>
  );
};
