import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpenText,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flag,
  LayoutList,
  Square,
  Volume2,
} from 'lucide-react';
import { COGNITIVE_LABELS } from '../../types/game';
import { MockExamAnswer, MockExamQuestion } from '../../game/modesEngine';
import {
  formatPart5PromptForDisplay,
  getClozeFilledWord,
  parseClozePassage,
} from '../../game/clozeParser';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

function formatWeightVi(weight: number): string {
  return `${weight.toString().replace('.', ',')}đ`;
}

export interface MockReading4PanelProps {
  questions: MockExamQuestion[];
  activeQuestionIndex: number;
  answers: Record<string, MockExamAnswer>;
  flaggedIds: Record<string, boolean>;
  prevPartLabel: string;
  nextPartLabel: string;
  onFocusQuestion: (index: number) => void;
  onSelectBlank: (index: number) => void;
  onSelectChoice: (question: MockExamQuestion, optionIndex: number) => void;
  onToggleFlag: (questionId: string) => void;
  onSpeakQuestion: (question: MockExamQuestion) => void;
  onGoToPrevPart: () => void;
  onGoToNextPart: () => void;
  onGoPrevSingle: () => void;
  onGoNextSingle: () => void;
}

export const MockReading4Panel: React.FC<MockReading4PanelProps> = ({
  questions,
  activeQuestionIndex,
  answers,
  flaggedIds,
  prevPartLabel,
  nextPartLabel,
  onFocusQuestion,
  onSelectBlank,
  onSelectChoice,
  onToggleFlag,
  onSpeakQuestion,
  onGoToPrevPart,
  onGoToNextPart,
  onGoPrevSingle,
  onGoNextSingle,
}) => {
  const [viewMode, setViewMode] = useState<'all' | 'single'>('all');
  const [passageCollapsedOnMobile, setPassageCollapsedOnMobile] = useState(false);

  const lead = questions[0];

  const parsedPassage = useMemo(
    () => parseClozePassage(lead?.passageText ?? '', questions),
    [lead?.passageText, questions]
  );

  if (!lead) return null;

  const firstNum = questions[0].index + 1;
  const lastNum = questions[questions.length - 1].index + 1;

  const answeredInPart = questions.filter((q) => {
    const a = answers[q.id];
    return Boolean(a) && (a.kind === 'choice' || a.words.length > 0);
  }).length;

  const activeQuestion =
    questions.find((q) => q.index === activeQuestionIndex) ?? questions[0];
  const visibleQuestions = viewMode === 'all' ? questions : [activeQuestion];

  const handleBlankClick = (questionIndex: number) => {
    onSelectBlank(questionIndex);
    window.requestAnimationFrame(() => {
      const card = document.getElementById(`reading4-question-${questionIndex}`);
      if (card) {
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  };

  return (
    <section
      className="flex flex-col gap-4"
      data-testid="mock-reading4-panel"
      data-view-mode={viewMode}
      data-has-blanks={parsedPassage.hasBlanks ? 'true' : 'false'}
      aria-label={`Part V Reading 4 từ câu ${firstNum} đến câu ${lastNum}`}
    >
      {/* Top Part V Header & View Mode Toggle */}
      <div className="bg-white/95 backdrop-blur-md border border-white ring-1 ring-blue-100/90 rounded-2xl px-4 sm:px-5 py-3 shadow-[0_10px_24px_-16px_rgba(30,58,138,0.14)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-display font-extrabold text-sm text-[#1D4ED8]">
            PART V. READING 4 · {parsedPassage.hasBlanks ? 'Đọc điền từ' : 'Đọc hiểu'}
          </span>
          <span className="font-mono font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md tabular-nums">
            Câu {firstNum}–{lastNum}
          </span>
          <span className="font-mono font-bold text-amber-800 bg-amber-50 border border-amber-200/80 px-2 py-0.5 rounded-md tabular-nums">
            +{formatWeightVi(lead.weight)}/câu
          </span>
          <span className="font-mono text-slate-600 tabular-nums">
            Đã làm <strong className="text-[#1D4ED8]">{answeredInPart}/{questions.length}</strong>
          </span>
        </div>

        {/* Toggle between All 5 questions and Single-question focus mode */}
        <div
          className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50/90 p-0.5"
          role="group"
          aria-label="Chế độ hiển thị câu hỏi Part V"
        >
          <button
            type="button"
            data-testid="reading4-view-all"
            aria-pressed={viewMode === 'all'}
            onClick={() => setViewMode('all')}
            className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
              viewMode === 'all'
                ? 'bg-[#1D4ED8] text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white'
            }`}
          >
            <LayoutList className="w-3.5 h-3.5" />
            <span>Cả 5 câu</span>
          </button>
          <button
            type="button"
            data-testid="reading4-view-single"
            aria-pressed={viewMode === 'single'}
            onClick={() => setViewMode('single')}
            className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
              viewMode === 'single'
                ? 'bg-[#1D4ED8] text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white'
            }`}
          >
            <Square className="w-3.5 h-3.5" />
            <span>Từng câu</span>
          </button>
        </div>
      </div>

      {/* Responsive 2-Column Split on Wide Screens (Sticky Passage Left + Questions Right); Stacked on Narrow Screens */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)] gap-4 items-start">
        {/* LEFT COLUMN: Sticky Interactive Passage (height-capped & collapsible on mobile) */}
        <div
          data-testid="reading-passage-box"
          className="xl:sticky xl:top-[76px] xl:max-h-[calc(100vh-108px)] xl:overflow-y-auto rounded-2xl bg-white/95 backdrop-blur-md border border-white ring-1 ring-blue-100/95 p-4 sm:p-5 shadow-[0_14px_32px_-16px_rgba(30,58,138,0.16)] space-y-3"
        >
          <div className="flex items-start justify-between gap-2 pb-2.5 sm:pb-3 border-b border-slate-100">
            <div className="space-y-1 min-w-0 flex-1">
              <div className="flex items-center gap-2 text-[#1D4ED8]">
                <BookOpenText className="w-4 h-4 shrink-0" />
                <h2 className="font-display font-extrabold text-[15px] sm:text-[17px] text-slate-900 leading-snug">
                  {lead.passageTitle}
                </h2>
              </div>
              {lead.passageInstructionEn && !passageCollapsedOnMobile && (
                <p className="text-xs italic text-slate-500 leading-relaxed">
                  {lead.passageInstructionEn}
                </p>
              )}
            </div>

            <button
              type="button"
              data-testid="reading4-passage-toggle"
              aria-expanded={!passageCollapsedOnMobile}
              onClick={() => setPassageCollapsedOnMobile((prev) => !prev)}
              className="xl:hidden min-h-[36px] px-2.5 py-1 rounded-lg border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-[#1D4ED8] text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors whitespace-nowrap"
            >
              <span>{passageCollapsedOnMobile ? 'Mở đoạn văn' : 'Thu gọn'}</span>
              {passageCollapsedOnMobile ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronUp className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          {/* Passage Content: Real-time Cloze Blanks (height-bounded on mobile, full on xl+) */}
          <div
            className={`${
              passageCollapsedOnMobile ? 'hidden xl:block' : 'block'
            } space-y-3.5 max-h-[240px] sm:max-h-[300px] xl:max-h-none overflow-y-auto xl:overflow-visible pr-1 xl:pr-0`}
          >
            {parsedPassage.hasBlanks ? (
              parsedPassage.paragraphs.map((tokens, pIdx) => (
                <p
                  key={pIdx}
                  className="text-[14.5px] sm:text-[15px] leading-[2] sm:leading-[2.05] text-slate-800 tracking-[0.005em] break-words"
                >
                  {tokens.map((token, tIdx) => {
                    if (token.type === 'text') {
                      return <React.Fragment key={tIdx}>{token.text}</React.Fragment>;
                    }

                    const targetQuestion = questions[token.localIndex];
                    const filledWord = targetQuestion
                      ? getClozeFilledWord(targetQuestion, answers[targetQuestion.id])
                      : null;
                    const isFocused = token.questionIndex === activeQuestionIndex;
                    const isFilled = filledWord !== null;

                    return (
                      <button
                        key={`${token.questionId}-${tIdx}`}
                        type="button"
                        id={`cloze-blank-btn-${token.questionIndex}`}
                        data-testid={`cloze-blank-${token.displayNumber}`}
                        data-filled={isFilled ? 'true' : 'false'}
                        data-active={isFocused ? 'true' : 'false'}
                        onClick={() => handleBlankClick(token.questionIndex)}
                        aria-label={
                          isFilled
                            ? `Chỗ trống câu ${token.displayNumber}: đã điền ${filledWord}`
                            : `Chỗ trống câu ${token.displayNumber}: chưa điền`
                        }
                        title={`Bấm để chuyển tới Câu ${token.displayNumber}`}
                        className={`inline-flex items-baseline gap-1 mx-0.5 sm:mx-1 px-2 py-0.5 rounded-lg align-baseline transition-all cursor-pointer leading-snug ${
                          isFilled
                            ? isFocused
                              ? 'bg-blue-100 text-[#1E3A8A] border-2 border-[#1D4ED8] ring-2 ring-blue-300/70 shadow-xs font-bold'
                              : 'bg-blue-50/95 text-[#1D4ED8] border border-blue-300/95 hover:bg-blue-100 hover:border-blue-500 font-semibold'
                            : isFocused
                            ? 'bg-blue-50/90 text-[#1D4ED8] border-2 border-dashed border-[#1D4ED8] ring-2 ring-blue-300/60 font-mono text-[13px] font-bold'
                            : 'bg-slate-50/90 text-slate-600 border border-dashed border-slate-400/90 hover:border-blue-400 hover:bg-blue-50/50 hover:text-[#1D4ED8] font-mono text-[13px] font-semibold'
                        }`}
                      >
                        <span
                          className={`font-mono text-[11.5px] font-bold ${
                            isFilled ? 'text-[#1D4ED8]/80' : ''
                          }`}
                        >
                          ({token.displayNumber})
                        </span>
                        <span>{isFilled ? filledWord : '_____'}</span>
                      </button>
                    );
                  })}
                </p>
              ))
            ) : (
              parsedPassage.paragraphs.map((tokens, pIdx) => (
                <p key={pIdx} className="text-[14.5px] sm:text-[15px] leading-7 text-slate-800">
                  {tokens.map((t) => (t.type === 'text' ? t.text : t.raw)).join('')}
                </p>
              ))
            )}
          </div>

          {parsedPassage.hasBlanks && passageCollapsedOnMobile && (
            <div className="xl:hidden flex flex-wrap items-center gap-1.5 pt-0.5">
              {questions.map((q) => {
                const examNum = q.index + 1;
                const filledWord = getClozeFilledWord(q, answers[q.id]);
                const isFocused = q.index === activeQuestionIndex;
                return (
                  <button
                    key={`mini-blank-${q.id}`}
                    type="button"
                    onClick={() => handleBlankClick(q.index)}
                    className={`px-2 py-1 rounded-lg font-mono text-xs border cursor-pointer transition-colors ${
                      filledWord
                        ? 'bg-blue-50 text-[#1D4ED8] border-blue-300 font-bold'
                        : isFocused
                        ? 'bg-blue-50/70 text-[#1D4ED8] border-dashed border-[#1D4ED8]'
                        : 'bg-slate-50 text-slate-500 border-dashed border-slate-300'
                    }`}
                  >
                    ({examNum}) {filledWord ?? '___'}
                  </button>
                );
              })}
            </div>
          )}

          {parsedPassage.hasBlanks && !passageCollapsedOnMobile && (
            <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-slate-500">
              <span>Bấm trực tiếp vào chỗ trống trên đoạn văn để nhảy tới câu hỏi tương ứng.</span>
              <span className="inline-flex items-center gap-2 shrink-0">
                <span className="inline-flex items-center gap-1">
                  <span className="w-3 h-2.5 rounded-xs border border-dashed border-slate-400 bg-slate-50 inline-block" />
                  Chưa điền
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-3 h-2.5 rounded-xs border border-blue-300 bg-blue-100 inline-block" />
                  Đã điền
                </span>
              </span>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: 5 Part V Questions (All or Single) */}
        <div className="flex flex-col gap-3.5 min-w-0">
          {visibleQuestions.map((q) => {
            const localIndex = questions.findIndex((item) => item.id === q.id);
            const examNum = q.index + 1;
            const ans = answers[q.id];
            const chosenIdx = ans && ans.kind === 'choice' ? ans.chosenIndex : null;
            const isAnswered = chosenIdx !== null;
            const isFlagged = Boolean(flaggedIds[q.id]);
            const isFocused = q.index === activeQuestionIndex;
            const formattedPrompt = formatPart5PromptForDisplay(
              q.prompt,
              Math.max(0, localIndex),
              examNum
            );
            const allOptionsShort =
              (q.options?.length ?? 0) > 0 &&
              (q.options ?? []).every((opt) => opt.trim().length <= 22);

            return (
              <article
                key={q.id}
                id={`reading4-question-${q.index}`}
                data-testid={`reading4-question-card-${examNum}`}
                data-focused={isFocused ? 'true' : 'false'}
                onClick={() => onFocusQuestion(q.index)}
                className={`rounded-2xl bg-white/95 backdrop-blur-md border p-4 sm:p-5 transition-all shadow-[0_10px_24px_-16px_rgba(30,58,138,0.14)] ${
                  isFocused
                    ? 'border-[#1D4ED8] ring-2 ring-[#1D4ED8]/20'
                    : isAnswered
                    ? 'border-emerald-200/90 ring-1 ring-white'
                    : 'border-white ring-1 ring-slate-200/80 hover:border-blue-200'
                }`}
              >
                {/* Card Meta Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                    <span
                      className={`font-mono font-bold px-2.5 py-0.5 rounded-lg tabular-nums ${
                        isFocused
                          ? 'bg-[#1D4ED8] text-white'
                          : isAnswered
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-slate-100 text-slate-900'
                      }`}
                    >
                      Câu {examNum}
                    </span>
                    <span className="font-medium text-slate-600">
                      {COGNITIVE_LABELS[q.cognitive]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono font-bold text-amber-800 bg-amber-50 border border-amber-200/80 px-1.5 py-0.5 rounded-md tabular-nums">
                      +{formatWeightVi(q.weight)}
                    </span>
                    {isAnswered && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-md">
                        <CheckCircle2 className="w-3 h-3" />
                        Đã chọn
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onFocusQuestion(q.index);
                        onToggleFlag(q.id);
                      }}
                      aria-pressed={isFlagged}
                      aria-label={`Đánh dấu xem lại câu ${examNum}`}
                      data-testid={`reading4-flag-${examNum}`}
                      className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                        isFlagged
                          ? 'bg-amber-50 border-amber-300 text-amber-900'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>{isFlagged ? 'Đã đánh dấu' : 'Xem lại'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSpeakQuestion(q);
                      }}
                      aria-label={`Nghe phát âm câu ${examNum}`}
                      title="Nghe phát âm câu này"
                      className="w-8 h-8 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[#1D4ED8] flex items-center justify-center cursor-pointer transition-colors shrink-0"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Question Prompt */}
                <h3 className="font-display text-sm sm:text-[15.5px] font-bold text-slate-900 leading-snug mt-3 mb-3">
                  {formattedPrompt}
                </h3>

                {/* Options */}
                {q.options && (
                  <div
                    className={`grid grid-cols-1 ${
                      allOptionsShort ? 'sm:grid-cols-2' : 'sm:grid-cols-1'
                    } gap-2`}
                  >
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
                          aria-label={`Câu ${examNum} - Đáp án ${OPTION_LETTERS[optIdx]}: ${opt}`}
                          data-testid={`reading4-q${examNum}-opt-${optIdx}`}
                          className={`min-h-[46px] px-3 py-2 rounded-xl border text-left flex items-center gap-2.5 transition-all cursor-pointer ${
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

          {/* Part V Footer Navigation */}
          <div className="bg-white/95 backdrop-blur-md border border-white ring-1 ring-slate-200/80 rounded-2xl px-3.5 sm:px-4 py-3 shadow-[0_10px_24px_-16px_rgba(30,58,138,0.12)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            {viewMode === 'single' ? (
              <>
                <button
                  type="button"
                  onClick={onGoPrevSingle}
                  className="w-full sm:w-auto min-h-[42px] sm:min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4 shrink-0" />
                  <span>Câu trước</span>
                </button>
                <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums text-center">
                  Câu {activeQuestion.index + 1} ({firstNum}–{lastNum})
                </span>
                <button
                  type="button"
                  onClick={onGoNextSingle}
                  className="btn-3d btn-3d-blue w-full sm:w-auto min-h-[42px] sm:min-h-[40px] px-4 py-2 rounded-xl text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>Câu tiếp theo</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onGoToPrevPart}
                  className="w-full sm:w-auto min-h-[42px] sm:min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer text-center"
                >
                  <ArrowLeft className="w-4 h-4 shrink-0" />
                  <span>Về {prevPartLabel}</span>
                </button>
                <button
                  type="button"
                  onClick={onGoToNextPart}
                  data-testid="reading4-next-part-btn"
                  className="btn-3d btn-3d-blue w-full sm:w-auto min-h-[42px] sm:min-h-[40px] px-4 py-2 rounded-xl text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer text-center"
                >
                  <span>Sang {nextPartLabel}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
