import React from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Flag,
  Headphones,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  VolumeX,
} from 'lucide-react';
import { COGNITIVE_LABELS } from '../../types/game';
import { MockExamAnswer, MockExamQuestion } from '../../game/modesEngine';
import {
  LISTENING_PLAYBACK_RATES,
  ListeningPlaybackRate,
  ListeningPlayerState,
} from '../../game/listeningPlayer';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

function formatWeightVi(weight: number): string {
  return `${weight.toString().replace('.', ',')}đ`;
}

export interface ListeningControlBarProps {
  title: string;
  contextVi?: string;
  playerState: ListeningPlayerState;
  sticky?: boolean;
  scopeLabel?: string;
  onTogglePlayPause: () => void;
  onPrevSegment: () => void;
  onNextSegment: () => void;
  onChangeRate: (rate: ListeningPlaybackRate) => void;
}

export const ListeningControlBar: React.FC<ListeningControlBarProps> = ({
  title,
  contextVi,
  playerState,
  sticky = true,
  scopeLabel = 'Giới hạn 2 lượt nghe cho toàn bộ bài nghe Part I',
  onTogglePlayPause,
  onPrevSegment,
  onNextSegment,
  onChangeRate,
}) => {
  const { status, playsUsed, maxPlays, currentSegmentIndex, totalSegments, rate } = playerState;
  const isPlaying = status === 'playing';
  const isPaused = status === 'paused';
  const isExhausted = status === 'exhausted';

  const canStepPrev = !isExhausted && currentSegmentIndex > 0;
  const canStepNext = !isExhausted && currentSegmentIndex < totalSegments - 1;

  const primaryLabel = isPlaying
    ? 'Tạm dừng'
    : isPaused
    ? 'Tiếp tục'
    : isExhausted
    ? `Đã hết ${maxPlays} lượt nghe`
    : playsUsed === 0
    ? `Phát bài nghe (Lần 1/${maxPlays})`
    : `Nghe lại lần cuối (Lần ${playsUsed + 1}/${maxPlays})`;

  const statusText = isPlaying
    ? 'Đang phát giọng đọc tiếng Anh chuẩn · Phím [M] tạm dừng'
    : isPaused
    ? 'Đang tạm dừng · Bấm Tiếp tục hoặc [M] để nghe tiếp'
    : isExhausted
    ? 'Bạn đã sử dụng hết 2 lượt nghe quy định cho phần này.'
    : 'Bấm Phát bài nghe hoặc phím [M] · Có thể chọn đáp án trong lúc đang nghe.';

  const compactPrimaryLabel = isPlaying
    ? 'Tạm dừng'
    : isPaused
    ? 'Tiếp tục'
    : isExhausted
    ? `Hết lượt`
    : playsUsed === 0
    ? `Phát (${playsUsed + 1}/${maxPlays})`
    : `Nghe lại`;

  return (
    <div
      data-testid="listening-audio-player"
      data-listening-status={status}
      data-listening-rate={String(rate)}
      className={`${
        sticky ? 'sticky top-[58px] sm:top-[70px] z-10' : ''
      } rounded-2xl border border-blue-200/95 bg-white/95 backdrop-blur-xl p-3 sm:p-5 space-y-2 sm:space-y-3.5 shadow-[0_14px_30px_-16px_rgba(29,78,216,0.24)] ring-1 ring-white`}
    >
      {/* Row 1: Compact Info + Play Counter */}
      <div className="flex items-center sm:items-start justify-between gap-2 sm:gap-3">
        <div className="flex items-center sm:items-start gap-2.5 sm:gap-3 min-w-0 flex-1">
          <div
            className={`w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl text-white flex items-center justify-center shrink-0 transition-transform ${
              isPlaying
                ? 'bg-gradient-to-br from-[#2563EB] to-indigo-600 shadow-[0_8px_18px_-5px_rgba(29,78,216,0.55)] scale-[1.03]'
                : 'bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] shadow-[0_8px_18px_-6px_rgba(29,78,216,0.45)]'
            }`}
          >
            <Headphones className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="hidden sm:flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]">
                Part I · Listening Audio
              </span>
              <span className="text-[11px] text-slate-400">•</span>
              <span className="text-[11px] font-medium text-slate-500">
                {scopeLabel}
              </span>
            </div>
            <h3 className="font-display text-sm sm:text-lg font-extrabold text-slate-900 leading-snug truncate">
              {title}
            </h3>
            {contextVi && (
              <p className="hidden sm:block text-xs text-slate-600 mt-0.5 leading-relaxed">
                {contextVi}
              </p>
            )}
          </div>
        </div>

        <div
          data-testid="listening-play-counter"
          className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl border font-mono text-[11px] sm:text-xs font-bold tabular-nums shrink-0 whitespace-nowrap ${
            isExhausted
              ? 'bg-red-50 border-red-200 text-red-700'
              : playsUsed > 0
              ? 'bg-blue-50 border-blue-200 text-[#1D4ED8]'
              : 'bg-slate-50 border-slate-200 text-slate-700'
          }`}
        >
          <span className="hidden sm:inline">Lượt nghe: </span>
          {playsUsed}/{maxPlays}
        </div>
      </div>

      {/* Row 2: Touch-Friendly Controls (Play/Pause + Prev/Next Sentence + Speed Selector) */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            data-testid="listening-play-btn"
            disabled={isExhausted}
            onClick={onTogglePlayPause}
            aria-label={primaryLabel}
            className={`min-h-[44px] sm:min-h-[42px] px-3.5 sm:px-5 py-2 rounded-xl font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 sm:gap-2 transition-all whitespace-nowrap ${
              isExhausted
                ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                : isPlaying
                ? 'bg-amber-500 hover:bg-amber-600 text-white shadow-[0_6px_16px_-6px_rgba(245,158,11,0.6)] cursor-pointer'
                : 'btn-3d btn-3d-blue text-white cursor-pointer'
            }`}
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-current shrink-0" />
            ) : isExhausted ? (
              <VolumeX className="w-4 h-4 shrink-0" />
            ) : (
              <Play className="w-4 h-4 fill-current shrink-0" />
            )}
            <span className="sm:hidden">{compactPrimaryLabel}</span>
            <span className="hidden sm:inline">{primaryLabel}</span>
          </button>

          <div
            className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50/90 p-0.5"
            role="group"
            aria-label="Điều hướng câu đọc"
          >
            <button
              type="button"
              data-testid="listening-prev-seg"
              disabled={!canStepPrev}
              onClick={onPrevSegment}
              aria-label="Lùi 1 câu"
              title="Lùi 1 câu"
              className="min-w-[42px] min-h-[42px] sm:min-w-0 sm:min-h-[36px] px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-white hover:text-[#1D4ED8] hover:shadow-2xs disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1 cursor-pointer transition-all whitespace-nowrap"
            >
              <SkipBack className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              <span className="hidden sm:inline">Lùi 1 câu</span>
            </button>
            <span className="w-px h-4 bg-slate-200" aria-hidden="true" />
            <button
              type="button"
              data-testid="listening-next-seg"
              disabled={!canStepNext}
              onClick={onNextSegment}
              aria-label="Tới 1 câu"
              title="Tới 1 câu"
              className="min-w-[42px] min-h-[42px] sm:min-w-0 sm:min-h-[36px] px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-white hover:text-[#1D4ED8] hover:shadow-2xs disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1 cursor-pointer transition-all whitespace-nowrap"
            >
              <span className="hidden sm:inline">Tới 1 câu</span>
              <SkipForward className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            </button>
          </div>
        </div>

        {/* Speed Selector (0.8x / 1.0x / 1.15x) */}
        <div
          className="inline-flex items-center gap-0.5 sm:gap-1 rounded-xl border border-slate-200 bg-slate-50/90 p-0.5 sm:p-1"
          role="group"
          aria-label="Tốc độ đọc bài nghe"
        >
          <span className="text-[11px] font-semibold text-slate-500 px-1.5 hidden md:inline">
            Tốc độ:
          </span>
          {LISTENING_PLAYBACK_RATES.map((r) => {
            const active = rate === r;
            const label = r === 1 ? '1.0x' : `${r}x`;
            return (
              <button
                key={r}
                type="button"
                disabled={isExhausted}
                aria-pressed={active}
                aria-label={`Tốc độ đọc ${label}`}
                data-testid={`listening-rate-${label}`}
                onClick={() => onChangeRate(r)}
                className={`min-h-[38px] sm:min-h-[30px] px-2 sm:px-2.5 py-1 rounded-lg font-mono text-[11.5px] sm:text-xs font-bold transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  active
                    ? 'bg-[#1D4ED8] text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-white hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Slim Segment Progress Track */}
      <div className="space-y-1 sm:space-y-1.5 pt-1 border-t border-slate-100">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="inline-flex items-center gap-2 min-w-0">
            {isPlaying && (
              <span className="flex items-end gap-0.5 h-3.5 shrink-0" aria-hidden="true">
                <span className="w-1 h-2 bg-[#2563EB] rounded-full animate-bounce" />
                <span
                  className="w-1 h-3.5 bg-[#1D4ED8] rounded-full animate-bounce"
                  style={{ animationDelay: '120ms' }}
                />
                <span
                  className="w-1 h-2.5 bg-sky-500 rounded-full animate-bounce"
                  style={{ animationDelay: '240ms' }}
                />
              </span>
            )}
            <span
              className={`font-medium truncate text-[11.5px] sm:text-xs ${
                isPlaying
                  ? 'text-[#1D4ED8] font-semibold'
                  : isPaused
                  ? 'text-amber-700 font-semibold'
                  : isExhausted
                  ? 'text-red-600'
                  : 'text-slate-500'
              }`}
            >
              <span className="sm:hidden">
                {isPlaying
                  ? 'Đang phát...'
                  : isPaused
                  ? 'Đang tạm dừng'
                  : isExhausted
                  ? 'Đã hết 2 lượt nghe'
                  : 'Chọn đáp án ngay khi nghe'}
              </span>
              <span className="hidden sm:inline">{statusText}</span>
            </span>
          </div>

          <span
            data-testid="listening-segment-progress"
            className="font-mono text-[11px] sm:text-xs font-bold text-slate-800 bg-blue-50/90 border border-blue-200/80 px-2 sm:px-2.5 py-0.5 rounded-lg tabular-nums shrink-0"
          >
            Câu {Math.min(currentSegmentIndex + 1, totalSegments)} / {totalSegments}
          </span>
        </div>

        <div
          className="flex items-center gap-1"
          role="progressbar"
          aria-label="Tiến độ đoạn đọc bài nghe"
          aria-valuemin={1}
          aria-valuemax={totalSegments}
          aria-valuenow={Math.min(currentSegmentIndex + 1, totalSegments)}
        >
          {Array.from({ length: totalSegments }).map((_, segIdx) => {
            const isPast = isExhausted || segIdx < currentSegmentIndex;
            const isCurrent =
              !isExhausted && segIdx === currentSegmentIndex && (isPlaying || isPaused);
            return (
              <div
                key={segIdx}
                className={`h-1.5 sm:h-2 flex-1 rounded-full transition-all duration-300 ${
                  isCurrent
                    ? isPlaying
                      ? 'bg-[#1D4ED8] ring-2 ring-blue-300/70'
                      : 'bg-amber-400 ring-2 ring-amber-200'
                    : isPast
                    ? 'bg-blue-400'
                    : 'bg-slate-200/90'
                }`}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface MockListeningGroupedViewProps {
  questions: MockExamQuestion[];
  activeQuestionIndex: number;
  answers: Record<string, MockExamAnswer>;
  flaggedIds: Record<string, boolean>;
  playerState: ListeningPlayerState;
  nextPartLabel: string;
  onFocusQuestion: (index: number) => void;
  onSelectChoice: (question: MockExamQuestion, optionIndex: number) => void;
  onToggleFlag: (questionId: string) => void;
  onTogglePlayPause: () => void;
  onPrevSegment: () => void;
  onNextSegment: () => void;
  onChangeRate: (rate: ListeningPlaybackRate) => void;
  onProceedToNextPart: () => void;
}

export const MockListeningGroupedView: React.FC<MockListeningGroupedViewProps> = ({
  questions,
  activeQuestionIndex,
  answers,
  flaggedIds,
  playerState,
  nextPartLabel,
  onFocusQuestion,
  onSelectChoice,
  onToggleFlag,
  onTogglePlayPause,
  onPrevSegment,
  onNextSegment,
  onChangeRate,
  onProceedToNextPart,
}) => {
  const lead = questions[0];
  if (!lead) return null;

  const answeredInPart = questions.filter((q) => {
    const a = answers[q.id];
    return Boolean(a) && (a.kind === 'choice' || a.words.length > 0);
  }).length;

  return (
    <section
      className="flex flex-col gap-4"
      data-testid="mock-listening-grouped-panel"
      aria-label="Part I Listening gồm 5 câu hỏi chung bài nghe"
    >
      {/* Single Sticky Audio Player for all 5 Part I Listening questions */}
      <ListeningControlBar
        title={lead.audioTitle ?? 'Part I Listening'}
        contextVi={lead.audioContextVi}
        playerState={playerState}
        sticky={true}
        scopeLabel="1 bài nghe chung cho Câu 1–5 · Giới hạn 2 lượt nghe"
        onTogglePlayPause={onTogglePlayPause}
        onPrevSegment={onPrevSegment}
        onNextSegment={onNextSegment}
        onChangeRate={onChangeRate}
      />

      {/* All 5 Listening Questions (1-5) rendered together on the same screen */}
      <div className="space-y-3.5">
        {questions.map((q) => {
          const ans = answers[q.id];
          const chosenIdx = ans && ans.kind === 'choice' ? ans.chosenIndex : null;
          const isFlagged = Boolean(flaggedIds[q.id]);
          const isFocused = activeQuestionIndex === q.index;
          const isAnswered = chosenIdx !== null;

          return (
            <article
              key={q.id}
              id={`listening-question-${q.index}`}
              data-testid={`listening-question-card-${q.index + 1}`}
              data-focused={isFocused ? 'true' : 'false'}
              onClick={() => onFocusQuestion(q.index)}
              className={`rounded-2xl bg-white/95 backdrop-blur-md border p-4 sm:p-5 transition-all shadow-[0_10px_24px_-16px_rgba(30,58,138,0.14)] ${
                isFocused
                  ? 'border-blue-300 ring-2 ring-[#1D4ED8]/20'
                  : isAnswered
                  ? 'border-emerald-200/90 ring-1 ring-white'
                  : 'border-white ring-1 ring-slate-200/80 hover:border-blue-200'
              }`}
            >
              {/* Question Header Row */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span
                    className={`font-mono font-bold px-2.5 py-1 rounded-lg tabular-nums ${
                      isFocused
                        ? 'bg-[#1D4ED8] text-white'
                        : isAnswered
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-slate-100 text-slate-900'
                    }`}
                  >
                    Câu {q.index + 1}
                  </span>
                  <span className="font-semibold text-slate-700">
                    Mức độ: {COGNITIVE_LABELS[q.cognitive]}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono font-bold text-amber-800 bg-amber-50 border border-amber-200/80 px-2 py-0.5 rounded-md tabular-nums">
                    +{formatWeightVi(q.weight)}
                  </span>
                  {isAnswered && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                      <CheckCircle2 className="w-3 h-3" />
                      Đã chọn
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onFocusQuestion(q.index);
                    onToggleFlag(q.id);
                  }}
                  aria-pressed={isFlagged}
                  aria-label={`Đánh dấu xem lại câu ${q.index + 1}`}
                  data-testid={`listening-flag-${q.index + 1}`}
                  className={`min-h-[34px] px-3 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                    isFlagged
                      ? 'bg-amber-50 border-amber-300 text-amber-900'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span>{isFlagged ? 'Đã đánh dấu' : 'Xem lại'}</span>
                </button>
              </div>

              {/* Statement Prompt */}
              <h3 className="font-display text-base sm:text-[17px] font-bold text-slate-900 leading-snug mt-3.5 mb-3.5">
                {q.prompt}
              </h3>

              {/* True / False Options */}
              {q.options && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {q.options.map((opt, optIdx) => {
                    const isSelected = chosenIdx === optIdx;
                    return (
                      <button
                        key={`${q.id}-opt-${optIdx}`}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectChoice(q, optIdx);
                        }}
                        aria-pressed={isSelected}
                        aria-label={`Câu ${q.index + 1} - Đáp án ${OPTION_LETTERS[optIdx]}: ${opt}`}
                        data-testid={`listening-q${q.index + 1}-opt-${optIdx}`}
                        className={`min-h-[50px] px-3.5 py-2.5 rounded-xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-blue-50 border-[#1D4ED8] text-slate-950 ring-1 ring-[#1D4ED8] shadow-2xs'
                            : 'bg-slate-50/75 border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 text-slate-900'
                        }`}
                      >
                        <span
                          className={`w-7 h-7 rounded-lg font-mono text-xs font-bold flex items-center justify-center shrink-0 ${
                            isSelected
                              ? 'bg-[#1D4ED8] text-white'
                              : 'bg-white border border-slate-200 text-slate-700'
                          }`}
                        >
                          {OPTION_LETTERS[optIdx]}
                        </span>
                        <span className="font-semibold text-sm leading-snug">{opt}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* Footer CTA to proceed cleanly to Part II (auto-stops audio) */}
      <div className="bg-white/95 backdrop-blur-md border border-white ring-1 ring-slate-200/80 rounded-2xl px-4 sm:px-5 py-3.5 shadow-[0_10px_24px_-16px_rgba(30,58,138,0.12)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="text-xs sm:text-sm text-slate-600">
          Hoàn thành Part I:{' '}
          <strong className="font-mono text-[#1D4ED8] tabular-nums">
            {answeredInPart}/{questions.length}
          </strong>{' '}
          câu{' '}
          <span className="hidden md:inline text-slate-400">
            · [M]: Phát/Tạm dừng · [A/B]: Chọn đáp án câu đang chọn
          </span>
        </div>

        <button
          type="button"
          onClick={onProceedToNextPart}
          data-testid="listening-next-part-btn"
          className="btn-3d btn-3d-blue w-full sm:w-auto min-h-[44px] sm:min-h-[42px] px-4 sm:px-5 py-2 rounded-xl text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer text-center"
        >
          <span>Sang {nextPartLabel}</span>
          <ArrowRight className="w-4 h-4 shrink-0" />
        </button>
      </div>
    </section>
  );
};
