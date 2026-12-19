import React, { useMemo } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Flag,
  Link2,
  MessageSquareText,
  Volume2,
} from 'lucide-react';
import { COGNITIVE_LABELS } from '../../types/game';
import { MockExamAnswer, MockExamQuestion } from '../../game/modesEngine';
import {
  COMM_OPTION_LETTERS,
  computeAnswerPairings,
} from '../../game/commMatching';

function formatWeightVi(weight: number): string {
  return `${weight.toString().replace('.', ',')}đ`;
}

export interface MockCommunicationPanelProps {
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

export const MockCommunicationPanel: React.FC<MockCommunicationPanelProps> = ({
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
  const lead = questions[0];

  const sharedOptions = useMemo(() => lead?.options ?? [], [lead?.options]);

  const answerPairings = useMemo(
    () => computeAnswerPairings(questions, answers),
    [questions, answers]
  );

  if (!lead) return null;

  const firstNum = questions[0].index + 1;
  const lastNum = questions[questions.length - 1].index + 1;

  const activeQuestion =
    questions.find((q) => q.index === activeQuestionIndex) ?? questions[0];
  const activeExamNum = activeQuestion.index + 1;

  const answeredInPart = questions.filter((q) => {
    const a = answers[q.id];
    return Boolean(a && a.kind === 'choice');
  }).length;

  const hasDuplicatePairing = Object.values(answerPairings).some(
    (pairedNums) => pairedNums.length > 1
  );

  const handleClickAnswerCard = (optionIndex: number) => {
    onSelectChoice(activeQuestion, optionIndex);
  };

  return (
    <section
      className="flex flex-col gap-4"
      data-testid="mock-comm-panel"
      data-part-key={lead.partKey}
      aria-label={`${lead.partLabel} từ câu ${firstNum} đến câu ${lastNum}`}
    >
      {/* Top Part Header Strip */}
      <div className="bg-white/95 backdrop-blur-md border border-white ring-1 ring-blue-100/90 rounded-2xl px-4 sm:px-5 py-3.5 shadow-[0_10px_24px_-16px_rgba(30,58,138,0.14)] space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-display font-extrabold text-sm text-[#1D4ED8]">
              <MessageSquareText className="w-4 h-4 shrink-0" />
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
                data-testid="comm-duplicate-notice"
              >
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Có đáp án đang ghép trùng</span>
              </span>
            )}
            <span
              className="font-mono text-xs text-slate-600 tabular-nums bg-blue-50/70 border border-blue-100 px-2.5 py-1 rounded-lg"
              data-testid="comm-part-progress"
            >
              Đã ghép{' '}
              <strong className="text-[#1D4ED8]">
                {answeredInPart}/{questions.length}
              </strong>
            </span>
          </div>
        </div>

        <p className="text-xs text-slate-500 leading-relaxed">
          Nối mỗi câu hỏi ở cột trái với 1 câu trả lời phù hợp ở cột phải (A–E). Bạn có thể bấm nhanh nút{' '}
          <strong className="font-mono text-slate-700">[A]–[E]</strong> ngay trên từng câu, hoặc chọn câu hỏi bên trái rồi bấm đáp án tương ứng bên phải (có thể đổi lại bất cứ lúc nào).
        </p>
      </div>

      {/* Authentic 2-Column Exam Matching Table */}
      <div
        className="grid grid-cols-1 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-4 items-start"
        data-testid="comm-matching-table"
      >
        {/* LEFT COLUMN: 5 Questions */}
        <div
          className="bg-white/95 backdrop-blur-md border border-white ring-1 ring-slate-200/85 rounded-2xl p-3.5 sm:p-4 shadow-[0_14px_32px_-18px_rgba(30,58,138,0.14)] space-y-3"
          data-testid="comm-questions-column"
        >
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <span className="font-display text-xs font-extrabold uppercase tracking-wider text-slate-700">
              Questions · Câu hỏi ({firstNum}–{lastNum})
            </span>
            <span className="text-[11px] font-semibold text-[#1D4ED8] bg-blue-50 border border-blue-200/70 px-2 py-0.5 rounded-md font-mono tabular-nums">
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
                chosenIdx !== null ? COMM_OPTION_LETTERS[chosenIdx] ?? null : null;
              const isFlagged = Boolean(flaggedIds[q.id]);

              return (
                <article
                  key={q.id}
                  id={`comm-question-${q.index}`}
                  data-testid={`comm-question-row-${examNum}`}
                  data-focused={isFocused ? 'true' : 'false'}
                  data-chosen-letter={chosenLetter ?? ''}
                  className={`rounded-xl border p-3.5 transition-all space-y-3 ${
                    isFocused
                      ? 'bg-blue-50/45 border-[#1D4ED8] ring-2 ring-[#1D4ED8]/15 shadow-[0_8px_20px_-14px_rgba(29,78,216,0.35)]'
                      : 'bg-white border-slate-200/90 hover:border-blue-200'
                  }`}
                >
                  {/* Top Row: Exam Number + Flag + Speak */}
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onFocusQuestion(q.index)}
                      aria-label={`Chọn Câu ${examNum} để nối đáp án: ${q.prompt}`}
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
                          <span>Đáp án {chosenLetter}</span>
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
                        data-testid={`comm-flag-${examNum}`}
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

                  {/* Question Prompt (clickable to focus for 2-column pairing) */}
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
                    aria-label={`Chọn nhanh đáp án A đến E cho Câu ${examNum}`}
                  >
                    <span className="w-full sm:w-auto text-[11px] font-medium text-slate-500 sm:mr-1">
                      Chọn nhanh:
                    </span>
                    {sharedOptions.map((optText, optIdx) => {
                      const letter = COMM_OPTION_LETTERS[optIdx];
                      const isSelected = chosenIdx === optIdx;
                      const pairedWith = answerPairings[optIdx] ?? [];
                      const isUsedElsewhere =
                        !isSelected && pairedWith.length > 0;

                      return (
                        <button
                          key={`${q.id}-quick-${letter}`}
                          type="button"
                          onClick={() => onSelectChoice(q, optIdx)}
                          aria-pressed={isSelected}
                          aria-label={`Câu ${examNum} chọn đáp án ${letter}: ${optText}`}
                          data-testid={`comm-q${examNum}-btn-${letter}`}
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

        {/* RIGHT COLUMN: 5 Shuffled Answers (A–E), Sticky on Desktop */}
        <div
          className="bg-white/95 backdrop-blur-md border border-white ring-1 ring-blue-100/90 rounded-2xl p-3.5 sm:p-4 shadow-[0_14px_32px_-18px_rgba(30,58,138,0.16)] space-y-3 md:sticky md:top-[84px]"
          data-testid="comm-answers-column"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <span className="font-display text-xs font-extrabold uppercase tracking-wider text-slate-700">
              Answers · Đáp án (A–E)
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
              <Link2 className="w-3 h-3 text-[#1D4ED8]" />
              <span>Bấm để ghép với Câu {activeExamNum}</span>
            </span>
          </div>

          <div className="space-y-2.5">
            {sharedOptions.map((optText, optIdx) => {
              const letter = COMM_OPTION_LETTERS[optIdx];
              const pairedNums = answerPairings[optIdx] ?? [];
              const isPairedWithActive = pairedNums.includes(activeExamNum);
              const isDuplicate = pairedNums.length > 1;
              const isPairedAny = pairedNums.length > 0;

              let cardClasses =
                'bg-slate-50/70 border-slate-200 hover:border-blue-300 hover:bg-blue-50/45 text-slate-900';
              if (isDuplicate) {
                cardClasses =
                  'bg-amber-50/75 border-amber-300 ring-1 ring-amber-300/60 text-slate-950 hover:border-amber-400';
              } else if (isPairedWithActive) {
                cardClasses =
                  'bg-blue-50/90 border-[#1D4ED8] ring-1 ring-[#1D4ED8]/50 text-slate-950 shadow-xs';
              } else if (isPairedAny) {
                cardClasses =
                  'bg-emerald-50/55 border-emerald-300/90 text-slate-900 hover:border-[#1D4ED8] hover:bg-blue-50/40';
              }

              return (
                <button
                  key={`${lead.partKey}-ans-${letter}`}
                  type="button"
                  onClick={() => handleClickAnswerCard(optIdx)}
                  data-testid={`comm-answer-card-${letter}`}
                  data-paired-questions={pairedNums.join(',')}
                  aria-pressed={isPairedWithActive}
                  aria-label={`Ghép đáp án ${letter} (${optText}) cho Câu ${activeExamNum}`}
                  className={`w-full min-h-[64px] px-3.5 py-3 rounded-xl border text-left flex items-start gap-3 transition-all cursor-pointer ${cardClasses}`}
                >
                  <span
                    className={`w-8 h-8 rounded-lg font-mono text-sm font-bold flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                      isDuplicate
                        ? 'bg-amber-500 text-white'
                        : isPairedWithActive
                        ? 'bg-[#1D4ED8] text-white'
                        : isPairedAny
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white border border-slate-200 text-slate-700'
                    }`}
                  >
                    {letter}
                  </span>

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="font-medium text-sm sm:text-[14.5px] leading-snug text-slate-900">
                      {optText}
                    </div>

                    {isPairedAny && (
                      <div className="flex flex-wrap items-center gap-1">
                        {pairedNums.map((num) => (
                          <span
                            key={`badge-${letter}-${num}`}
                            data-testid={`comm-answer-badge-${letter}`}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[11px] font-bold tabular-nums ${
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
                            (Ghép trùng — bấm câu khác để đổi)
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </button>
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
          data-testid="comm-prev-part-btn"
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
          data-testid="comm-next-part-btn"
          className="btn-3d btn-3d-blue w-full sm:w-auto min-h-[44px] sm:min-h-[42px] px-4 sm:px-5 py-2 rounded-xl text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer text-center"
        >
          <span>Sang {nextPartLabel}</span>
          <ArrowRight className="w-4 h-4 shrink-0" />
        </button>
      </div>
    </section>
  );
};
