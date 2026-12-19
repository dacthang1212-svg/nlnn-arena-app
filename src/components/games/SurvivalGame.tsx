import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Flame,
  Flag,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  AttemptRecord,
  COGNITIVE_LABELS,
  CognitiveFilter,
  ExamLevel,
  QuestionBank,
} from '../../types/game';
import {
  buildSurvivalDeck,
  calculateSurvivalScore,
  getSurvivalSpeedMultiplier,
  getSurvivalTimeLimit,
  SurvivalQuestion,
} from '../../game/modesEngine';
import { resolveBlankSlotValues, splitPromptByBlanks } from '../../game/blankRenderer';
import { FloatingPopupSpec, isComboFireActive } from '../../game/animations';
import { playCorrectSfx, playWrongSfx, speakEnglish, stopSpeech } from '../../game/sound';
import { FloatingPopupLayer } from '../FloatingPopupLayer';
import { GameHud } from '../GameHud';
import { SignBoardCard } from '../SignBoardCard';

interface SurvivalGameProps {
  bank: QuestionBank;
  level: ExamLevel;
  cognitiveFilter: CognitiveFilter;
  paused: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onFinish: (result: {
    score: number;
    bestCombo: number;
    attempts: AttemptRecord[];
    durationSec: number;
    completedReason: 'finished' | 'lives' | 'timeout';
  }) => void;
}

const MAX_LIVES = 3;
const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export const SurvivalGame: React.FC<SurvivalGameProps> = ({
  bank,
  level,
  cognitiveFilter,
  paused,
  muted,
  onToggleMute,
  onPause,
  onFinish,
}) => {
  const initialDeck = useMemo(
    () => buildSurvivalDeck(bank, level, cognitiveFilter),
    [bank, level, cognitiveFilter]
  );

  const [deck, setDeck] = useState<SurvivalQuestion[]>(initialDeck);
  const [deckPos, setDeckPos] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [lives, setLives] = useState(MAX_LIVES);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [timeLeft, setTimeLeft] = useState(getSurvivalTimeLimit(0));
  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  const [feedback, setFeedback] = useState<{
    status: 'correct' | 'wrong' | 'timeout';
    chosenIndex: number | null;
    earnedPoints: number;
  } | null>(null);

  const startedAtRef = useRef<number>(Date.now());
  const timeLeftRef = useRef<number>(getSurvivalTimeLimit(0));
  const maxTimeRef = useRef<number>(getSurvivalTimeLimit(0));
  const barRef = useRef<HTMLDivElement | null>(null);
  const finishedRef = useRef(false);

  const currentQuestion = deck[deckPos];
  const currentMaxTime = getSurvivalTimeLimit(answeredCount);
  const speedMultiplier = getSurvivalSpeedMultiplier(answeredCount);

  useEffect(() => {
    return () => stopSpeech();
  }, []);

  const finishSurvival = useCallback(
    (
      reason: 'finished' | 'lives',
      finalScore: number,
      finalBestCombo: number,
      finalAttempts: AttemptRecord[]
    ) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      stopSpeech();
      onFinish({
        score: finalScore,
        bestCombo: finalBestCombo,
        attempts: finalAttempts,
        durationSec: (Date.now() - startedAtRef.current) / 1000,
        completedReason: reason,
      });
    },
    [onFinish]
  );

  const recordAnswer = useCallback(
    (chosenIndex: number | null, isTimeout = false) => {
      if (feedback || !currentQuestion || finishedRef.current) return;

      const isCorrect = !isTimeout && chosenIndex === currentQuestion.answerIndex;
      const nextCombo = isCorrect ? combo + 1 : 0;
      const nextBestCombo = Math.max(bestCombo, nextCombo);
      const earnedPoints = isCorrect
        ? calculateSurvivalScore(timeLeftRef.current, maxTimeRef.current, nextCombo, answeredCount)
        : 0;
      const nextScore = score + earnedPoints;
      const nextLives = isCorrect ? lives : Math.max(0, lives - 1);

      const userAnswer =
        isTimeout || chosenIndex === null
          ? 'Hết giờ (Chưa chọn)'
          : `${OPTION_LETTERS[chosenIndex]}. ${currentQuestion.options[chosenIndex]}`;

      const questionDisplay =
        currentQuestion.sourceKind === 'signs' && currentQuestion.signItem
          ? `[Biển báo] ${currentQuestion.signItem.signHeadline} — ${currentQuestion.signItem.signSubtext}`
          : currentQuestion.prompt;

      const attempt: AttemptRecord = {
        id: `${currentQuestion.id}-${answeredCount}`,
        cognitive: currentQuestion.cognitive,
        isCorrect,
        questionText: questionDisplay,
        userAnswer,
        correctAnswer: `${OPTION_LETTERS[currentQuestion.answerIndex]}. ${currentQuestion.options[currentQuestion.answerIndex]}`,
        spokenSentence: currentQuestion.spokenSentence,
        explanationVi: currentQuestion.explanationVi,
        partLabel: currentQuestion.partLabel,
      };

      const nextAttempts = [...attempts, attempt];
      setAttempts(nextAttempts);
      setScore(nextScore);
      setCombo(nextCombo);
      setBestCombo(nextBestCombo);
      setLives(nextLives);
      setFeedback({
        status: isTimeout ? 'timeout' : isCorrect ? 'correct' : 'wrong',
        chosenIndex,
        earnedPoints,
      });

      if (isCorrect) {
        playCorrectSfx(muted, nextCombo);
        speakEnglish(currentQuestion.spokenSentence, muted);
      } else {
        playWrongSfx(muted);
      }
    },
    [answeredCount, attempts, bestCombo, combo, currentQuestion, feedback, lives, muted, score]
  );

  // Per-question escalating countdown timer (pauses cleanly while showing feedback)
  useEffect(() => {
    if (paused || feedback || !currentQuestion || finishedRef.current) return;

    let rafId = 0;
    let lastTime = performance.now();
    let lastTenths = Math.ceil(timeLeftRef.current * 10);

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      timeLeftRef.current = Math.max(0, timeLeftRef.current - dt);
      const ratio = timeLeftRef.current / Math.max(1, maxTimeRef.current);
      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${ratio.toFixed(4)})`;
      }

      const tenths = Math.ceil(timeLeftRef.current * 10);
      if (tenths !== lastTenths) {
        lastTenths = tenths;
        setTimeLeft(tenths / 10);
      }

      if (timeLeftRef.current <= 0) {
        recordAnswer(null, true);
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [currentQuestion, feedback, paused, recordAnswer]);

  const handleManualNext = useCallback(() => {
    if (!feedback) return;
    stopSpeech();

    if (lives <= 0) {
      finishSurvival('lives', score, bestCombo, attempts);
      return;
    }

    const nextAnswered = answeredCount + 1;
    const nextMaxTime = getSurvivalTimeLimit(nextAnswered);
    maxTimeRef.current = nextMaxTime;
    timeLeftRef.current = nextMaxTime;
    setTimeLeft(nextMaxTime);
    setAnsweredCount(nextAnswered);
    setFeedback(null);

    if (deckPos + 1 >= deck.length) {
      // Unlimited loop: seamlessly reshuffle a fresh cycle
      const freshDeck = buildSurvivalDeck(bank, level, cognitiveFilter);
      setDeck(freshDeck);
      setDeckPos(0);
    } else {
      setDeckPos((prev) => prev + 1);
    }
  }, [
    answeredCount,
    attempts,
    bank,
    bestCombo,
    cognitiveFilter,
    deck.length,
    deckPos,
    feedback,
    finishSurvival,
    level,
    lives,
    score,
  ]);

  const handleSpeakCurrent = useCallback(() => {
    if (!currentQuestion) return;
    speakEnglish(
      feedback ? currentQuestion.spokenSentence : currentQuestion.spokenPrompt,
      false,
      true
    );
  }, [currentQuestion, feedback]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (paused) return;
      const key = e.key.toLowerCase();
      if (key === 'm') {
        e.preventDefault();
        handleSpeakCurrent();
        return;
      }
      if (feedback && (key === 'enter' || key === ' ')) {
        e.preventDefault();
        handleManualNext();
        return;
      }
      if (!feedback) {
        if (key === '1' || key === 'a') recordAnswer(0);
        else if (key === '2' || key === 'b') recordAnswer(1);
        else if (key === '3' || key === 'c') recordAnswer(2);
        else if (key === '4' || key === 'd') recordAnswer(3);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [feedback, handleManualNext, handleSpeakCurrent, paused, recordAnswer]);

  if (!currentQuestion) return null;

  const isUrgent = timeLeft <= 3.5;
  const promptParts = splitPromptByBlanks(currentQuestion.prompt);
  const blankCount = Math.max(0, promptParts.length - 1);
  const blankSlotValues = feedback
    ? resolveBlankSlotValues(currentQuestion.options[currentQuestion.answerIndex], blankCount)
    : resolveBlankSlotValues(null, blankCount);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]" data-testid="survival-arena">
      <GameHud
        modeTitle="Thử thách sinh tồn"
        level={level}
        score={score}
        combo={combo}
        progressText={`Câu #${answeredCount + 1} · Tốc độ ${speedMultiplier.toFixed(1)}x`}
        lives={lives}
        maxLives={MAX_LIVES}
        timeText={`${timeLeft.toFixed(1)}s`}
        timeUrgent={isUrgent}
        muted={muted}
        onToggleMute={onToggleMute}
        onPause={onPause}
      />

      <main className="flex-1 w-full max-w-3xl mx-auto px-3 sm:px-6 py-5 sm:py-7 flex flex-col justify-center gap-4">
        {/* Speed & Streak Telemetry Strip */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 mb-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-700">{currentQuestion.partLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{currentQuestion.topic}</span>
              <span aria-hidden="true">·</span>
              <span>Mức độ: {COGNITIVE_LABELS[currentQuestion.cognitive]}</span>
            </div>

            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1 font-mono font-bold text-rose-600 tabular-nums">
                <Flame className="w-3.5 h-3.5" />
                {speedMultiplier.toFixed(1)}x ({currentMaxTime.toFixed(1)}s/câu)
              </span>
              <span
                className={`inline-flex items-center gap-1 font-mono font-bold tabular-nums ${
                  isUrgent ? 'text-red-600' : 'text-slate-700'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                {timeLeft.toFixed(1)}s
              </span>
            </div>
          </div>

          <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
            <div
              ref={barRef}
              className={`h-full w-full origin-left transition-colors duration-200 ${
                timeLeft <= 3 ? 'bg-red-600' : timeLeft <= 6 ? 'bg-amber-500' : 'bg-[#1D4ED8]'
              }`}
              style={{ transform: `scaleX(${(timeLeft / Math.max(1, currentMaxTime)).toFixed(4)})` }}
            />
          </div>
        </div>

        {/* Question Card */}
        <section
          key={`surv-card-${answeredCount}-${feedback ? feedback.status : 'idle'}`}
          data-feedback-flash={
            feedback
              ? feedback.status === 'correct'
                ? 'success'
                : 'error'
              : 'idle'
          }
          className={`relative bg-white border-2 rounded-2xl p-5 sm:p-8 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors ${
            feedback?.status === 'correct'
              ? 'border-emerald-400 animate-card-flash-success'
              : feedback
              ? 'border-red-400 animate-card-shake-error'
              : 'border-slate-200'
          }`}
        >
          <FloatingPopupLayer
            items={
              feedback
                ? feedback.status === 'correct'
                  ? ([
                      {
                        id: `surv-pts-${answeredCount}`,
                        text: `+${feedback.earnedPoints} điểm`,
                        tone: 'score',
                        align: 'center',
                      },
                      ...(isComboFireActive(combo)
                        ? [
                            {
                              id: `surv-combo-${answeredCount}`,
                              text: `🔥 COMBO x${combo}!`,
                              tone: 'combo' as const,
                              align: 'center' as const,
                            },
                          ]
                        : []),
                    ] as FloatingPopupSpec[])
                  : [
                      {
                        id: `surv-err-${answeredCount}`,
                        text: feedback.status === 'timeout' ? 'HẾT GIỜ · -1 MẠNG' : 'SAI RỒI · -1 MẠNG',
                        tone: 'danger',
                        align: 'center',
                      },
                    ]
                : []
            }
          />
          {currentQuestion.sourceKind === 'signs' && currentQuestion.signItem && (
            <div className="mb-5 max-w-md">
              <SignBoardCard item={currentQuestion.signItem} />
            </div>
          )}

          <div className="flex items-start justify-between gap-3 mb-6">
            <h2 className="font-display text-lg sm:text-2xl font-bold text-slate-900 leading-snug text-balance break-words">
              {currentQuestion.sourceKind === 'mcq' && blankCount > 0 ? (
                promptParts.map((part, pIdx) => {
                  const filledValue = blankSlotValues[pIdx] ?? null;
                  return (
                    <React.Fragment key={pIdx}>
                      {part}
                      {pIdx < blankCount && (
                        <span
                          data-blank-slot={pIdx}
                          className={`inline-block max-w-full break-words px-2 sm:px-2.5 py-0.5 mx-0.5 sm:mx-1 rounded-md border-b-2 font-mono text-[15px] sm:text-xl align-baseline ${
                            feedback?.status === 'correct'
                              ? 'bg-emerald-50 border-emerald-600 text-emerald-800'
                              : feedback
                              ? 'bg-red-50 border-red-600 text-red-800'
                              : 'bg-blue-50 border-blue-500 text-blue-700'
                          }`}
                        >
                          {filledValue ?? '______'}
                        </span>
                      )}
                    </React.Fragment>
                  );
                })
              ) : (
                currentQuestion.prompt
              )}
            </h2>

            <button
              type="button"
              onClick={handleSpeakCurrent}
              aria-label={feedback ? 'Nghe phát âm câu hoàn chỉnh' : 'Nghe phát âm câu hỏi'}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[#1D4ED8] text-xs font-semibold cursor-pointer transition-colors shrink-0 whitespace-nowrap"
            >
              <Volume2 className="w-4 h-4" />
              <span className="hidden sm:inline">{feedback ? 'Nghe câu chuẩn' : 'Nghe câu hỏi'}</span>
              <span className="sm:hidden">Nghe</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {currentQuestion.options.map((opt, idx) => {
              const isCorrectOption = idx === currentQuestion.answerIndex;
              const isChosen = feedback?.chosenIndex === idx;

              let buttonStyle =
                'bg-slate-50/70 border-slate-200 hover:border-blue-400 hover:bg-blue-50/50 text-slate-900';

              if (feedback) {
                if (isCorrectOption) {
                  buttonStyle =
                    'bg-emerald-50 border-emerald-500 text-emerald-950 ring-1 ring-emerald-500';
                } else if (isChosen) {
                  buttonStyle = 'bg-red-50 border-red-400 text-red-900 animate-shake';
                } else {
                  buttonStyle = 'bg-slate-50 border-slate-200 text-slate-400 opacity-65';
                }
              }

              return (
                <button
                  key={`${currentQuestion.id}-${answeredCount}-opt-${idx}`}
                  type="button"
                  disabled={Boolean(feedback)}
                  onClick={() => recordAnswer(idx)}
                  aria-label={`Đáp án ${OPTION_LETTERS[idx]}: ${opt}`}
                  className={`min-h-[58px] px-4 py-3.5 rounded-xl border text-left flex items-center gap-3.5 transition-all duration-150 cursor-pointer disabled:cursor-default ${buttonStyle}`}
                >
                  <span
                    className={`w-8 h-8 rounded-lg font-mono text-sm font-bold flex items-center justify-center shrink-0 ${
                      feedback && isCorrectOption
                        ? 'bg-emerald-600 text-white'
                        : feedback && isChosen
                        ? 'bg-red-600 text-white'
                        : 'bg-white border border-slate-200 text-slate-700'
                    }`}
                  >
                    {OPTION_LETTERS[idx]}
                  </span>
                  <span className="font-semibold text-sm sm:text-[15px] leading-snug">{opt}</span>
                </button>
              );
            })}
          </div>

          {/* Feedback & Manual Next Bar */}
          {feedback && (
            <div
              className={`mt-6 pt-4 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-pop-in ${
                feedback.status === 'correct' ? 'border-emerald-100' : 'border-red-100'
              }`}
              data-testid="survival-feedback"
            >
              <div className="flex items-start gap-2.5">
                {feedback.status === 'correct' ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                )}
                <div className="text-sm">
                  <p
                    className={`font-semibold ${
                      feedback.status === 'correct' ? 'text-emerald-800' : 'text-red-800'
                    }`}
                  >
                    {feedback.status === 'correct'
                      ? `Chính xác! +${feedback.earnedPoints} điểm sinh tồn${
                          combo > 1 ? ` · Combo x${combo}` : ''
                        }`
                      : feedback.status === 'timeout'
                      ? `Hết giờ (-1 mạng)! Đáp án đúng: ${OPTION_LETTERS[currentQuestion.answerIndex]}. ${currentQuestion.options[currentQuestion.answerIndex]}`
                      : `Sai rồi (-1 mạng)! Đáp án đúng: ${OPTION_LETTERS[currentQuestion.answerIndex]}. ${currentQuestion.options[currentQuestion.answerIndex]}`}
                  </p>
                  <p className="text-slate-600 text-xs sm:text-sm mt-0.5">
                    {currentQuestion.explanationVi}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleManualNext}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-xl bg-[#1D4ED8] hover:bg-blue-800 text-white cursor-pointer whitespace-nowrap shadow-xs shrink-0"
              >
                <span>{lives <= 0 ? 'Xem kết quả' : 'Câu tiếp theo'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </section>

        {/* Bottom Shortcut Hint + Optional Bank & Save Score */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 px-1">
          <span>[Enter]: Tiếp tục · [A/B/C/D]: Đáp án · [M]: Nghe phát âm · [Esc]: Tạm dừng</span>
          {attempts.length > 0 && lives > 0 && (
            <button
              type="button"
              onClick={() => finishSurvival('finished', score, bestCombo, attempts)}
              className="inline-flex items-center gap-1.5 font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              <Flag className="w-3.5 h-3.5" />
              Dừng &amp; Lưu kỷ lục ({score} điểm)
            </button>
          )}
        </div>
      </main>
    </div>
  );
};
