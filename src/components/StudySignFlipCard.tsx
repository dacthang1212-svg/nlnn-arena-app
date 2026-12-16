import React from 'react';
import { BookMarked, CheckCircle2, RotateCw, Volume2 } from 'lucide-react';
import { COGNITIVE_LABELS, CognitiveLevel, SignMatchItem } from '../types/game';
import { GrammarTopicRef } from '../data/grammarKnowledge';
import { SignBoardCard } from './SignBoardCard';

interface StudySignFlipCardProps {
  item: SignMatchItem;
  index: number;
  flipped: boolean;
  speaking: boolean;
  grammarRef: GrammarTopicRef | null;
  cognitiveBadgeClass: string;
  onToggleFlip: () => void;
  onSpeak: (text: string) => void;
  onJumpToGrammar: (topicId: string) => void;
}

export const StudySignFlipCard: React.FC<StudySignFlipCardProps> = ({
  item,
  index,
  flipped,
  speaking,
  grammarRef,
  cognitiveBadgeClass,
  onToggleFlip,
  onSpeak,
  onJumpToGrammar,
}) => {
  const frontSpokenText = `${item.signHeadline}${item.signSubtext ? `. ${item.signSubtext}` : ''}`;

  return (
    <article
      className="flip-card-scene group"
      data-study-card="signs"
      data-testid="study-sign-flip-card"
      data-flipped={flipped ? 'true' : 'false'}
    >
      <div className={`flip-card-inner ${flipped ? 'is-flipped' : ''}`}>
        {/* FRONT FACE: Original PDF Sign Image + Pronunciation */}
        <div
          onClick={onToggleFlip}
          className="flip-card-face bg-white/95 border border-slate-200 hover:border-blue-300 rounded-2xl p-4 sm:p-5 shadow-[0_6px_20px_-10px_rgba(15,23,42,0.1)] hover:shadow-[0_14px_28px_-12px_rgba(37,99,235,0.18)] transition-shadow flex flex-col justify-between gap-3.5 cursor-pointer"
          aria-hidden={flipped}
        >
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-slate-500 bg-slate-100 px-2 py-1 rounded-lg tabular-nums">
                  #{index + 1}
                </span>
                <span
                  className={`text-xs font-semibold px-2.5 py-0.5 rounded-lg border ${cognitiveBadgeClass}`}
                >
                  {COGNITIVE_LABELS[item.cognitive as CognitiveLevel]}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSpeak(frontSpokenText);
                  }}
                  aria-label={`Nghe phát âm biển báo ${index + 1}`}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border transition-colors ${
                    speaking
                      ? 'bg-blue-700 border-blue-700 text-white'
                      : 'bg-blue-50 border-blue-200 text-blue-800 hover:bg-blue-100'
                  }`}
                >
                  <Volume2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Nghe</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleFlip();
                  }}
                  aria-label={`Lật thẻ biển báo ${index + 1} để xem nghĩa tiếng Việt`}
                  aria-pressed={flipped}
                  data-testid="flip-sign-card-btn"
                  className="min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900 transition-colors whitespace-nowrap"
                >
                  <RotateCw className="w-3.5 h-3.5 shrink-0" />
                  <span>Lật thẻ</span>
                </button>
              </div>
            </div>

            <SignBoardCard item={item} compact />
          </div>

          <div className="rounded-xl bg-gradient-to-r from-blue-50/80 to-indigo-50/70 border border-blue-100 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-blue-900">
            <span className="font-medium leading-snug">
              Chạm vào thẻ để lật 180° xem nghĩa tiếng Việt &amp; giải thích
            </span>
            <RotateCw className="w-3.5 h-3.5 text-blue-600 shrink-0 transition-transform duration-300 group-hover:rotate-90" />
          </div>
        </div>

        {/* BACK FACE: English Meaning + Vietnamese Explanation + Grammar Theory Link */}
        <div
          onClick={onToggleFlip}
          className="flip-card-face flip-card-back bg-gradient-to-br from-white via-emerald-50/45 to-blue-50/45 border-2 border-emerald-300/90 rounded-2xl p-4 sm:p-5 shadow-[0_12px_28px_-12px_rgba(16,185,129,0.24)] flex flex-col justify-between gap-3.5 cursor-pointer"
          aria-hidden={!flipped}
          data-study-answer={flipped ? 'visible' : 'hidden'}
        >
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-emerald-200/70">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-emerald-800 bg-emerald-100 px-2 py-1 rounded-lg tabular-nums">
                  #{index + 1} · Đáp án
                </span>
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  {item.signHeadline}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSpeak(item.spokenSentence);
                  }}
                  aria-label={`Nghe phát âm câu đáp án biển báo ${index + 1}`}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border transition-colors ${
                    speaking
                      ? 'bg-blue-700 border-blue-700 text-white'
                      : 'bg-white border-blue-200 text-blue-800 hover:bg-blue-50'
                  }`}
                >
                  <Volume2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Nghe câu chuẩn</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleFlip();
                  }}
                  aria-label={`Lật lại mặt trước biển báo ${index + 1}`}
                  className="min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-colors whitespace-nowrap"
                >
                  <RotateCw className="w-3.5 h-3.5 shrink-0 -scale-x-100" />
                  <span>Mặt trước</span>
                </button>
              </div>
            </div>

            <div className="rounded-xl bg-white/95 border border-emerald-200 px-3.5 py-3 space-y-2 shadow-2xs">
              <div className="flex items-start gap-2 text-sm sm:text-[15px] font-bold text-emerald-950 leading-snug">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{item.meaningEn}</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed pl-6">
                <span className="font-semibold text-slate-900">Giải thích:</span>{' '}
                {item.explanationVi}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-emerald-200/70">
            {grammarRef ? (
              <button
                type="button"
                data-grammar-jump={grammarRef.id}
                onClick={(e) => {
                  e.stopPropagation();
                  onJumpToGrammar(grammarRef.id);
                }}
                className="min-h-[32px] px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
              >
                <BookMarked className="w-3.5 h-3.5 shrink-0" />
                <span>Xem lý thuyết: {grammarRef.shortTitle}</span>
              </button>
            ) : (
              <span className="text-[11px] font-medium text-emerald-800">
                Biển báo chuẩn đề thi Part II · Bậc {item.level}
              </span>
            )}

            <span className="text-[11px] font-semibold text-slate-500">
              Bấm để lật lại ảnh gốc
            </span>
          </div>
        </div>
      </div>
    </article>
  );
};
