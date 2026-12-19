import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Flag,
  Image as ImageIcon,
  Link2,
  Volume2,
  ZoomIn,
} from 'lucide-react';
import { COGNITIVE_LABELS, SignMatchItem } from '../../types/game';
import { MockExamAnswer, MockExamQuestion } from '../../game/modesEngine';
import {
  computeSignPairings,
  SIGN_OPTION_LETTERS,
} from '../../game/signMatching';
import { SignBoardCard, SignImageLightbox } from '../SignBoardCard';

function formatWeightVi(weight: number): string {
  return `${weight.toString().replace('.', ',')}đ`;
}

export interface MockSignsPanelProps {
  questions: MockExamQuestion[];
  activeQuestionIndex: number;
  answers: Record<string, MockExamAnswer>;
  flaggedIds: Record<string, boolean>;
  prevPartLabel: string;
  nextPartLabel: string;
  onFocusQuestion: (index: number) => void;
  onSelectChoice: (question: MockExamQuestion, optionIndex: number) => void;
  onToggleFlag: (questionId: string) => void;
  onSpeakQuestion: (question: MockExamQuestion) => void;
  onGoToPrevPart: () => void;
  onGoToNextPart: () => void;
}

export const MockSignsPanel: React.FC<MockSignsPanelProps> = ({
  questions,
  activeQuestionIndex,
  answers,
  flaggedIds,
  prevPartLabel,
  nextPartLabel,
  onFocusQuestion,
  onSelectChoice,
  onToggleFlag,
  onSpeakQuestion,
  onGoToPrevPart,
  onGoToNextPart,
}) => {
  const [zoomedSign, setZoomedSign] = useState<SignMatchItem | null>(null);

  const lead = questions[0];

  const sharedSigns = useMemo(() => lead?.signOptions ?? [], [lead?.signOptions]);

  const signPairings = useMemo(
    () => computeSignPairings(questions, answers),
    [questions, answers]
  );

  if (!lead || sharedSigns.length === 0) return null;

  const firstNum = questions[0].index + 1;
  const lastNum = questions[questions.length - 1].index + 1;

  const activeQuestion =
    questions.find((q) => q.index === activeQuestionIndex) ?? questions[0];
  const activeExamNum = activeQuestion.index + 1;

  const answeredInPart = questions.filter((q) => {
    const a = answers[q.id];
    return Boolean(a && a.kind === 'choice');
  }).length;

  const hasDuplicatePairing = Object.values(signPairings).some(
    (pairedNums) => pairedNums.length > 1
  );

  const handleSelectSignCard = (optionIndex: number) => {
    onSelectChoice(activeQuestion, optionIndex);
  };

  return (
    <section
      className="flex flex-col gap-4"
      data-testid="mock-signs-panel"
      data-part-key={lead.partKey}
      aria-label={`${lead.partLabel} từ câu ${firstNum} đến câu ${lastNum}`}
    >
      {/* Top Part II Header Strip */}
      <div className="bg-white/95 backdrop-blur-md border border-white ring-1 ring-blue-100/90 rounded-2xl px-4 sm:px-5 py-3.5 shadow-[0_10px_24px_-16px_rgba(30,58,138,0.14)] space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-display font-extrabold text-sm text-[#1D4ED8]">
              <ImageIcon className="w-4 h-4 shrink-0" />
              <span>{lead.partLabel}</span>
            </span>
            <span className="font-mono font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md tabular-nums">
              Câu {firstNum}–{lastNum}
            </span>
            <span className="font-mono font-bold text-amber-800 bg-amber-50 border border-amber-200/80 px-2 py-0.5 rounded-md tabular-nums">
              +{formatWeightVi(lead.weight)}/câu
            </span>
            <span className="text-slate-500">
              Mức độ: <strong className="text-slate-700">{COGNITIVE_LABELS[lead.cognitive]}</strong>
            </span>
          </div>

          <div className="flex items-center gap-2">
            {hasDuplicatePairing && (
              <span
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md"
                data-testid="signs-duplicate-notice"
              >
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Có biển báo đang ghép trùng</span>
              </span>
            )}
            <span
              className="font-mono text-xs text-slate-600 tabular-nums bg-blue-50/70 border border-blue-100 px-2.5 py-1 rounded-lg whitespace-nowrap"
              data-testid="signs-part-progress"
            >
              Đã ghép{' '}
              <strong className="text-[#1D4ED8]">
                {answeredInPart}/{questions.length}
              </strong>
            </span>
          </div>
        </div>

        <p className="text-xs text-slate-500 leading-relaxed">
          Đọc 5 câu mô tả ở cột trái và nối với biển báo / thông báo phù hợp{' '}
          <strong className="font-mono text-slate-700">(A–E)</strong> ở cột phải. Bấm nhanh{' '}
          <strong className="font-mono text-slate-700">[A]–[E]</strong> trên từng câu hoặc chọn câu bên trái rồi bấm thẻ biển báo bên phải; bấm biểu tượng phóng to trên ảnh để xem rõ chữ.
        </p>
      </div>

      {/* Authentic 2-Column Exam Matching Table (Questions Left · Notices A–E Right) */}
      <div
        className="grid grid-cols-1 md:grid-cols-[minmax(0,1.02fr)_minmax(0,1.18fr)] gap-4 items-start"
        data-testid="signs-matching-table"
      >
        {/* LEFT COLUMN: 5 Descriptions (Câu 6–10), Sticky on Desktop */}
        <div
          className="bg-white/95 backdrop-blur-md border border-white ring-1 ring-slate-200/85 rounded-2xl p-3.5 sm:p-4 shadow-[0_14px_32px_-18px_rgba(30,58,138,0.14)] space-y-3 md:sticky md:top-[84px]"
          data-testid="signs-questions-column"
        >
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <span className="font-display text-xs font-extrabold uppercase tracking-wider text-slate-700">
              Questions · Câu mô tả ({firstNum}–{lastNum})
            </span>
            <span className="text-[11px] font-semibold text-[#1D4ED8] bg-blue-50 border border-blue-200/70 px-2 py-0.5 rounded-md font-mono tabular-nums whitespace-nowrap shrink-0">
              Đang chọn: Câu {activeExamNum}
            </span>
          </div>

          <div className="space-y-2.5">
            {questions.map((q) => {
              const examNum = q.index + 1;
              const isFocused = q.index === activeQuestion.index;
              const ans = answers[q.id];
              const chosenIdx = ans && ans.kind === 'choice' ? ans.chosenIndex : null;
              const chosenLetter =
                chosenIdx !== null ? SIGN_OPTION_LETTERS[chosenIdx] ?? null : null;
              const isFlagged = Boolean(flaggedIds[q.id]);

              return (
                <article
                  key={q.id}
                  id={`sign-question-${q.index}`}
                  data-testid={`sign-question-row-${examNum}`}
                  data-focused={isFocused ? 'true' : 'false'}
                  data-chosen-letter={chosenLetter ?? ''}
                  className={`rounded-xl border p-3.5 transition-all space-y-3 ${
                    isFocused
                      ? 'bg-blue-50/45 border-[#1D4ED8] ring-2 ring-[#1D4ED8]/15 shadow-[0_8px_20px_-14px_rgba(29,78,216,0.35)]'
                      : 'bg-white border-slate-200/90 hover:border-blue-200'
                  }`}
                >
                  {/* Row Header: Exam Number + Status + Flag + Speak */}
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onFocusQuestion(q.index)}
                      aria-label={`Chọn Câu ${examNum} để nối biển báo: ${q.prompt}`}
                      className="flex items-center gap-2 text-left cursor-pointer group min-w-0"
                    >
                      <span
                        className={`font-mono font-bold text-xs px-2.5 py-1 rounded-lg tabular-nums shrink-0 transition-colors ${
                          isFocused
                            ? 'bg-[#1D4ED8] text-white'
                            : chosenLetter
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                            : 'bg-slate-100 text-slate-800 group-hover:bg-blue-100 group-hover:text-[#1D4ED8]'
                        }`}
                      >
                        Câu {examNum}
                      </span>

                      {chosenLetter ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md font-mono shrink-0">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Biển báo {chosenLetter}</span>
                        </span>
                      ) : (
                        <span className="text-[11px] font-medium text-slate-400">
                          Chưa ghép
                        </span>
                      )}
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleFlag(q.id)}
                        aria-pressed={isFlagged}
                        aria-label={
                          isFlagged
                            ? `Bỏ đánh dấu xem lại câu ${examNum}`
                            : `Đánh dấu xem lại câu ${examNum}`
                        }
                        data-testid={`sign-flag-${examNum}`}
                        className={`min-h-[30px] px-2 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                          isFlagged
                            ? 'bg-amber-50 border-amber-300 text-amber-900'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <Flag className="w-3 h-3" />
                        <span className="hidden sm:inline">
                          {isFlagged ? 'Đã đánh dấu' : 'Xem lại'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onSpeakQuestion(q)}
                        aria-label={`Nghe phát âm câu ${examNum}`}
                        className="w-7 h-7 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[#1D4ED8] flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Description Text (clickable to focus) */}
                  <button
                    type="button"
                    onClick={() => onFocusQuestion(q.index)}
                    className="w-full text-left cursor-pointer block"
                  >
                    <p className="font-display font-bold text-sm sm:text-[15px] text-slate-900 leading-snug">
                      {q.prompt}
                    </p>
                  </button>

                  {/* Quick-Pick [A] [B] [C] [D] [E] Buttons (44px+ touch targets on mobile) */}
                  <div
                    className="flex flex-wrap items-center gap-1.5 pt-0.5"
                    role="group"
                    aria-label={`Chọn nhanh biển báo A đến E cho Câu ${examNum}`}
                  >
                    <span className="w-full sm:w-auto text-[11px] font-medium text-slate-500 sm:mr-1">
                      Chọn nhanh:
                    </span>
                    {sharedSigns.map((sign, optIdx) => {
                      const letter = SIGN_OPTION_LETTERS[optIdx];
                      const isSelected = chosenIdx === optIdx;
                      const pairedWith = signPairings[optIdx] ?? [];
                      const isUsedElsewhere = !isSelected && pairedWith.length > 0;

                      return (
                        <button
                          key={`${q.id}-quick-${letter}`}
                          type="button"
                          onClick={() => onSelectChoice(q, optIdx)}
                          aria-pressed={isSelected}
                          aria-label={`Câu ${examNum} chọn biển báo ${letter}: ${sign.signHeadline}`}
                          data-testid={`sign-q${examNum}-btn-${letter}`}
                          className={`min-w-[44px] min-h-[44px] sm:min-w-[38px] sm:min-h-[36px] px-2.5 rounded-lg border font-mono text-xs font-bold inline-flex items-center justify-center cursor-pointer transition-all ${
                            isSelected
                              ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white shadow-[0_3px_10px_-3px_rgba(29,78,216,0.55)]'
                              : isUsedElsewhere
                              ? 'bg-slate-100/90 border-slate-200 text-slate-500 hover:border-blue-300 hover:bg-blue-50/70 hover:text-[#1D4ED8]'
                              : 'bg-white border-slate-200 text-slate-700 hover:border-blue-300 hover:bg-blue-50/60 hover:text-[#1D4ED8]'
                          }`}
                        >
                          {letter}
                        </button>
                      );
                    })}
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {/* RIGHT COLUMN: 5 Shuffled Sign / Notice Cards (A–E) */}
        <div
          className="bg-white/95 backdrop-blur-md border border-white ring-1 ring-blue-100/90 rounded-2xl p-3.5 sm:p-4 shadow-[0_14px_32px_-18px_rgba(30,58,138,0.16)] space-y-3"
          data-testid="signs-notices-column"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <span className="font-display text-xs font-extrabold uppercase tracking-wider text-slate-700">
              Notices · Biển báo (A–E)
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md whitespace-nowrap shrink-0">
              <Link2 className="w-3 h-3 text-[#1D4ED8]" />
              <span>Bấm thẻ để ghép với Câu {activeExamNum}</span>
            </span>
          </div>

          <div className="space-y-3">
            {sharedSigns.map((sign, optIdx) => {
              const letter = SIGN_OPTION_LETTERS[optIdx];
              const pairedNums = signPairings[optIdx] ?? [];
              const isPairedWithActive = pairedNums.includes(activeExamNum);
              const isDuplicate = pairedNums.length > 1;
              const isPairedAny = pairedNums.length > 0;

              let cardClasses =
                'bg-slate-50/75 border-slate-200 hover:border-blue-300 hover:bg-blue-50/35';
              if (isDuplicate) {
                cardClasses =
                  'bg-amber-50/75 border-amber-300 ring-1 ring-amber-300/60 hover:border-amber-400';
              } else if (isPairedWithActive) {
                cardClasses =
                  'bg-blue-50/85 border-[#1D4ED8] ring-1 ring-[#1D4ED8]/45 shadow-xs';
              } else if (isPairedAny) {
                cardClasses =
                  'bg-emerald-50/55 border-emerald-300/90 hover:border-[#1D4ED8] hover:bg-blue-50/35';
              }

              return (
                <article
                  key={`${lead.partKey}-notice-${letter}-${sign.id}`}
                  data-testid={`sign-answer-card-${letter}`}
                  data-paired-questions={pairedNums.join(',')}
                  className={`rounded-xl border p-2.5 sm:p-3 transition-all space-y-2.5 ${cardClasses}`}
                >
                  {/* Top Bar: Letter Badge + Paired Question Pill(s) + Zoom Button (Sibling, never nested!) */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-lg font-mono text-sm font-bold flex items-center justify-center shrink-0 transition-colors ${
                          isDuplicate
                            ? 'bg-amber-500 text-white'
                            : isPairedWithActive
                            ? 'bg-[#1D4ED8] text-white'
                            : isPairedAny
                            ? 'bg-emerald-600 text-white'
                            : 'bg-white border border-slate-200 text-slate-800'
                        }`}
                      >
                        {letter}
                      </span>

                      {isPairedAny ? (
                        <div className="flex flex-wrap items-center gap-1">
                          {pairedNums.map((num) => (
                            <span
                              key={`sign-badge-${letter}-${num}`}
                              data-testid={`sign-answer-badge-${letter}`}
                              className={`inline-flex items-center px-2 py-0.5 rounded-md font-mono text-[11px] font-bold tabular-nums ${
                                isDuplicate
                                  ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                  : num === activeExamNum
                                  ? 'bg-[#1D4ED8] text-white'
                                  : 'bg-emerald-100 text-emerald-900 border border-emerald-200'
                              }`}
                            >
                              Câu {num}
                            </span>
                          ))}
                          {isDuplicate && (
                            <span className="text-[10.5px] font-semibold text-amber-800 ml-0.5">
                              (Ghép trùng)
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-[11px] font-medium text-slate-400">
                          Chưa nối
                        </span>
                      )}
                    </div>

                    {sign.imageUrl && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setZoomedSign(sign);
                        }}
                        data-testid={`sign-zoom-btn-${letter}`}
                        aria-label={`Phóng to biển báo ${letter}: ${sign.signHeadline}`}
                        className="min-h-[38px] sm:min-h-[32px] px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-blue-50 hover:border-blue-300 hover:text-[#1D4ED8] text-slate-700 text-xs sm:text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors shrink-0 shadow-2xs"
                      >
                        <ZoomIn className="w-3.5 h-3.5 shrink-0" />
                        <span>Phóng to</span>
                      </button>
                    )}
                  </div>

                  {/* Clickable Sign/Notice Body for 2-Column Pairing */}
                  <button
                    type="button"
                    onClick={() => handleSelectSignCard(optIdx)}
                    data-testid={`sign-select-btn-${letter}`}
                    aria-pressed={isPairedWithActive}
                    aria-label={`Ghép biển báo ${letter} (${sign.signHeadline}) cho Câu ${activeExamNum}`}
                    className="w-full block text-left cursor-pointer rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
                  >
                    {sign.imageUrl ? (
                      <div className="w-full rounded-xl bg-white border border-slate-200/85 p-2.5 sm:p-3 min-h-[112px] flex items-center justify-center shadow-2xs hover:border-blue-300 transition-colors">
                        <img
                          src={sign.imageUrl}
                          alt={`Biển báo ${letter}: ${sign.signHeadline}${
                            sign.signSubtext ? ` — ${sign.signSubtext}` : ''
                          }`}
                          loading="lazy"
                          className="max-h-[136px] max-w-full w-auto h-auto object-contain rounded-md select-none"
                        />
                      </div>
                    ) : (
                      <SignBoardCard
                        item={sign}
                        compact
                        zoomable={false}
                        selected={isPairedWithActive}
                        matched={isPairedAny && !isPairedWithActive && !isDuplicate}
                      />
                    )}
                  </button>
                </article>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Part Navigation Footer */}
      <div className="bg-white/95 backdrop-blur-md border border-white ring-1 ring-slate-200/80 rounded-2xl px-3.5 sm:px-5 py-3 shadow-[0_10px_24px_-16px_rgba(30,58,138,0.12)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={onGoToPrevPart}
          data-testid="signs-prev-part-btn"
          className="w-full sm:w-auto min-h-[44px] sm:min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer text-center"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span>Về {prevPartLabel}</span>
        </button>

        <span className="hidden xl:inline text-xs text-slate-400">
          [A/B/C/D/E]: Ghép nhanh cho Câu {activeExamNum} · [←/→]: Chuyển câu
        </span>

        <button
          type="button"
          onClick={onGoToNextPart}
          data-testid="signs-next-part-btn"
          className="btn-3d btn-3d-blue w-full sm:w-auto min-h-[44px] sm:min-h-[42px] px-4 sm:px-5 py-2 rounded-xl text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer text-center"
        >
          <span>Sang {nextPartLabel}</span>
          <ArrowRight className="w-4 h-4 shrink-0" />
        </button>
      </div>

      {/* Original Sign Image Zoom Lightbox (preserves all selected answers when closed) */}
      {zoomedSign && (
        <SignImageLightbox
          item={zoomedSign}
          onClose={() => setZoomedSign(null)}
        />
      )}
    </section>
  );
};
