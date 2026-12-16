import React from 'react';
import { Flame, Pause, Volume2, VolumeX } from 'lucide-react';
import { ExamLevel } from '../types/game';
import { getComboAuraTier, isComboFireActive } from '../game/animations';

interface GameHudProps {
  modeTitle: string;
  level: ExamLevel;
  score: number;
  combo: number;
  progressText: string;
  lives?: number;
  maxLives?: number;
  timeText?: string;
  timeUrgent?: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
}

function HeartSocket({ filled }: { filled: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`w-5 h-5 sm:w-6 sm:h-6 transition-transform duration-150 ${
        filled ? 'scale-100' : 'scale-90 opacity-45'
      }`}
      aria-hidden="true"
    >
      <path
        d="M12 20.4l-1.45-1.32C5.4 14.36 2 11.28 2 7.5 2 4.42 4.42 2 7.5 2c1.74 0 3.41.81 4.5 2.09C13.09 2.81 14.76 2 16.5 2 19.58 2 22 4.42 22 7.5c0 3.78-3.4 6.86-8.55 11.54L12 20.4z"
        fill={filled ? '#DC2626' : '#E2E8F0'}
        stroke={filled ? '#991B1B' : '#94A3B8'}
        strokeWidth="1.6"
      />
      {filled && (
        <path
          d="M6.8 6.8c.5-1 1.5-1.6 2.6-1.6"
          fill="none"
          stroke="#FCA5A5"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

export const GameHud: React.FC<GameHudProps> = ({
  modeTitle,
  level,
  score,
  combo,
  progressText,
  lives,
  maxLives = 3,
  timeText,
  timeUrgent = false,
  muted,
  onToggleMute,
  onPause,
}) => {
  return (
    <div
      className="w-full bg-white border-b border-slate-200 px-3 sm:px-6 py-2.5 sm:py-3"
      data-testid="game-hud"
    >
      <div className="max-w-5xl mx-auto flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Tạm dừng trò chơi"
            className="w-10 h-10 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="font-display font-bold text-sm sm:text-base text-slate-900 truncate">
              {modeTitle}
            </div>
            <div className="text-xs text-slate-500 flex items-center gap-1.5 whitespace-nowrap">
              <span className="font-semibold text-blue-700">{level}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{progressText}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 sm:gap-5 shrink-0">
          {typeof lives === 'number' && (
            <div
              className="flex items-center gap-1"
              aria-label={`Còn ${lives} trên ${maxLives} mạng`}
              data-testid="hud-lives"
            >
              {Array.from({ length: maxLives }).map((_, idx) => (
                <HeartSocket key={idx} filled={idx < lives} />
              ))}
            </div>
          )}

          {timeText && (
            <div
              className={`text-right ${timeUrgent ? 'text-red-600' : 'text-slate-900'}`}
              data-testid="hud-timer"
            >
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 leading-none">
                Giờ
              </div>
              <div className="font-mono font-bold text-base sm:text-xl tabular-nums leading-tight">
                {timeText}
              </div>
            </div>
          )}

          {combo >= 2 && (
            <div
              data-testid="hud-combo-badge"
              data-combo={combo}
              data-fire-aura={isComboFireActive(combo) ? 'true' : 'false'}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-mono text-xs font-extrabold tabular-nums border transition-all ${
                getComboAuraTier(combo) === 'blazing'
                  ? 'combo-fire-aura bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 border-amber-300 text-white'
                  : isComboFireActive(combo)
                  ? 'combo-fire-aura bg-gradient-to-r from-amber-50 to-orange-100 border-amber-400 text-orange-800'
                  : 'bg-blue-50 border-blue-200 text-blue-800'
              }`}
              aria-label={`Chuỗi trả lời đúng liên tiếp x${combo}`}
            >
              {isComboFireActive(combo) && (
                <Flame
                  className={`w-3.5 h-3.5 shrink-0 ${
                    getComboAuraTier(combo) === 'blazing'
                      ? 'text-yellow-200 fill-yellow-200'
                      : 'text-orange-500 fill-amber-400'
                  }`}
                  aria-hidden="true"
                />
              )}
              <span>Combo x{combo}</span>
            </div>
          )}

          <div className="text-right" data-testid="hud-score">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 leading-none">
              Điểm
            </div>
            <div className="font-mono font-bold text-base sm:text-xl text-slate-900 tabular-nums leading-tight">
              {Math.round(score)}
            </div>
          </div>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={muted ? 'Bật âm thanh và giọng đọc' : 'Tắt âm thanh và giọng đọc'}
            className="w-10 h-10 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-slate-400" /> : <Volume2 className="w-4 h-4 text-blue-700" />}
          </button>
        </div>
      </div>
    </div>
  );
};
