import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, Clock, Volume2, XCircle } from 'lucide-react';
import {
  AttemptRecord,
  COGNITIVE_LABELS,
  CognitiveFilter,
  ExamLevel,
  McqQuestion,
} from '../../types/game';
import { FloatingPopupSpec, isComboFireActive } from '../../game/animations';
import { calculateSpeedQuizScore, formatPromptForSpeech, shuffleArray } from '../../game/engine';
import { resolveBlankSlotValues, splitPromptByBlanks } from '../../game/blankRenderer';
import { playCorrectSfx, playWrongSfx, speakEnglish, stopSpeech } from '../../game/sound';
import { FloatingPopupLayer } from '../FloatingPopupLayer';
import { GameHud } from '../GameHud';

interface SpeedQuizGameProps {
  questions: McqQuestion[];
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

const QUESTION_TIME_LIMIT = 12;
const TARGET_QUESTION_COUNT = 15;
const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export const SpeedQuizGame: React.FC<SpeedQuizGameProps> = ({
  questions,
  level,
  paused,
  muted,
  onToggleMute,
  onPause,
  onFinish,
}) => {
  const sessionQuestions = useMemo(
    () => shuffleArray(questions).slice(0, Math.min(TARGET_QUESTION_COUNT, questions.length)),
    [questions]
  );

  const [currentIdx, setCurrentIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [timeLeft, setTimeLeft] = useState(QUESTION_TIME_LIMIT);
  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  const [feedback, setFeedback] = useState<{
    status: 'correct' | 'wrong' | 'timeout';
    chosenIndex: number | null;
    earnedPoints: number;
  } | null>(null);

  const startedAtRef = useRef<number>(Date.now());
  const timeLeftRef = useRef<number>(QUESTION_TIME_LIMIT);
  const barRef = useRef<HTMLDivElement | null>(null);
  const finishedRef = useRef(false);

  const currentQuestion = sessionQuestions[currentIdx];

  useEffect(() => {
    return () => {
      stopSpeech();
    };
  }, []);

  const advanceQuestion = useCallback(
    (nextAttempts: AttemptRecord[], nextScore: number, nextBestCombo: number) => {
      if (finishedRef.current) return;
      if (currentIdx + 1 >= sessionQuestions.length) {
        finishedRef.current = true;
        onFinish({
          score: nextScore,
          bestCombo: nextBestCombo,
          attempts: nextAttempts,
          durationSec: (Date.now() - startedAtRef.current) / 1000,
          completedReason: 'finished',
        });
        return;
      }
      setFeedback(null);
      timeLeftRef.current = QUESTION_TIME_LIMIT;
      setTimeLeft(QUESTION_TIME_LIMIT);
      setCurrentIdx((prev) => prev + 1);
    },
    [currentIdx, onFinish, sessionQuestions.length]
  );

  const recordAnswer = useCallback(
    (chosenIndex: number | null, isTimeout = false) => {
      if (feedback || !currentQuestion || finishedRef.current) return;

      const isCorrect = !isTimeout && chosenIndex === currentQuestion.answerIndex;
      const nextCombo = isCorrect ? combo + 1 : 0;
      const nextBestCombo = Math.max(bestCombo, nextCombo);
      const earnedPoints = isCorrect
        ? calculateSpeedQuizScore(timeLeftRef.current, QUESTION_TIME_LIMIT, nextCombo)
        : 0;
      const nextScore = score + earnedPoints;

      const userAnswer =
        isTimeout || chosenIndex === null
          ? 'Hết giờ (Chưa chọn)'
          : `${OPTION_LETTERS[chosenIndex]}. ${currentQuestion.options[chosenIndex]}`;

      const attempt: AttemptRecord = {
        id: currentQuestion.id,
        cognitive: currentQuestion.cognitive,
        isCorrect,
        questionText: currentQuestion.prompt,
        userAnswer,
        correctAnswer: `${OPTION_LETTERS[currentQuestion.answerIndex]}. ${currentQuestion.options[currentQuestion.answerIndex]}`,
        spokenSentence: currentQuestion.fullSentence,
        explanationVi: currentQuestion.explanationVi,
      };
      const nextAttempts = [...attempts, attempt];

      setAttempts(nextAttempts);
      setScore(nextScore);
      setCombo(nextCombo);
      setBestCombo(nextBestCombo);
      setFeedback({
        status: isTimeout ? 'timeout' : isCorrect ? 'correct' : 'wrong',
        chosenIndex,
        earnedPoints,
      });

      if (isCorrect) {
        playCorrectSfx(muted, nextCombo);
        speakEnglish(currentQuestion.fullSentence, muted);
      } else {
        playWrongSfx(muted);
      }
    },
    [attempts, bestCombo, combo, currentQuestion, feedback, muted, score]
  );

  useEffect(() => {
    if (paused || feedback || !currentQuestion) return;

    let rafId = 0;
    let lastTime = performance.now();
    let lastDisplayTenths = Math.ceil(timeLeftRef.current * 10);

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      timeLeftRef.current = Math.max(0, timeLeftRef.current - dt);
      const ratio = timeLeftRef.current / QUESTION_TIME_LIMIT;
      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${ratio.toFixed(4)})`;
      }

      const tenths = Math.ceil(timeLeftRef.current * 10);
      if (tenths !== lastDisplayTenths) {
        lastDisplayTenths = tenths;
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
    advanceQuestion(attempts, score, bestCombo);
  }, [advanceQuestion, attempts, bestCombo, feedback, score]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (paused || !currentQuestion) return;
      const key = e.key.toLowerCase();
      if (key === 'm') {
        e.preventDefault();
        speakEnglish(
          feedback ? currentQuestion.fullSentence : formatPromptForSpeech(currentQuestion.prompt),
          false,
          true
        );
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
  }, [currentQuestion, feedback, handleManualNext, paused, recordAnswer]);

  if (!currentQuestion) return null;

  const isUrgent = timeLeft <= 3.5;
  const promptParts = splitPromptByBlanks(currentQuestion.prompt);
  const blankCount = Math.max(0, promptParts.length - 1);
  const blankSlotValues = feedback
    ? resolveBlankSlotValues(currentQuestion.options[currentQuestion.answerIndex], blankCount)
    : resolveBlankSlotValues(null, blankCount);

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB]">
      <GameHud
        modeTitle="Đố vui tốc độ"
        level={level}
        score={score}
        combo={combo}
        progressText={`Câu ${currentIdx + 1}/${sessionQuestions.length}`}
        timeText={`${timeLeft.toFixed(1)}s`}
        timeUrgent={isUrgent}
        muted={muted}
        onToggleMute={onToggleMute}
        onPause={onPause}
      />

      <main className="flex-1 w-full max-w-3xl mx-auto px-3 sm:px-6 py-5 sm:py-8 flex flex-col justify-center">
        <div className="mb-5">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-700">{currentQuestion.topic}</span>
              <span aria-hidden="true">·</span>
              <span>Mức độ: {COGNITIVE_LABELS[currentQuestion.cognitive]}</span>
            </div>
            <div
              className={`flex items-center gap-1 font-mono font-bold tabular-nums ${
                isUrgent ? 'text-red-600' : 'text-slate-700'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>{timeLeft.toFixed(1)}s</span>
              {isUrgent && !feedback && <span className="font-sans text-[11px] ml-1">Sắp hết giờ</span>}
            </div>
          </div>

          <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
            <div
              ref={barRef}
              className={`h-full w-full origin-left transition-colors duration-200 ${
                timeLeft <= 2.5
                  ? 'bg-red-600'
                  : timeLeft <= 5
                  ? 'bg-amber-500'
                  : 'bg-blue-600'
              }`}
              style={{ transform: `scaleX(${(timeLeft / QUESTION_TIME_LIMIT).toFixed(4)})` }}
            />
          </div>
        </div>

        <section
          key={`sq-card-${currentIdx}-${feedback ? feedback.status : 'idle'}`}
          data-feedback-flash={
            feedback
              ? feedback.status === 'correct'
                ? 'success'
                : 'error'
              : 'idle'
          }
          className={`relative bg-white border-2 rounded-2xl p-5 sm:p-8 shadow-xs transition-colors ${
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
                        id: `sq-pts-${currentIdx}`,
                        text: `+${feedback.earnedPoints} điểm`,
                        tone: 'score',
                        align: 'center',
                      },
                      ...(isComboFireActive(combo)
                        ? [
                            {
                              id: `sq-combo-${currentIdx}`,
                              text: `🔥 COMBO x${combo}!`,
                              tone: 'combo' as const,
                              align: 'center' as const,
                            },
                          ]
                        : []),
                    ] as FloatingPopupSpec[])
                  : [
                      {
                        id: `sq-err-${currentIdx}`,
                        text: feedback.status === 'timeout' ? 'HẾT GIỜ!' : 'CHƯA CHÍNH XÁC!',
                        tone: 'danger',
                        align: 'center',
                      },
                    ]
                : []
            }
          />
          <div className="flex items-start justify-between gap-3 mb-6">
            <h2 className="font-display text-lg sm:text-2xl font-bold text-slate-900 leading-snug text-balance break-words">
              {blankCount > 0 ? (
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
              onClick={() =>
                speakEnglish(
                  feedback
                    ? currentQuestion.fullSentence
                    : formatPromptForSpeech(currentQuestion.prompt),
                  false,
                  true
                )
              }
              aria-label={feedback ? 'Nghe phát âm câu hoàn chỉnh' : 'Nghe phát âm câu hỏi'}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 text-xs font-semibold cursor-pointer transition-colors shrink-0 whitespace-nowrap"
            >
              <Volume2 className="w-4 h-4 text-blue-700" />
              <span className="hidden sm:inline">{feedback ? 'Nghe câu chuẩn' : 'Nghe câu hỏi'}</span>
              <span className="sm:hidden">Nghe</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {currentQuestion.options.map((opt, idx) => {
              const isCorrectOption = idx === currentQuestion.answerIndex;
              const isChosen = feedback?.chosenIndex === idx;

              let buttonStyle =
                'bg-slate-50 border-slate-200 hover:border-blue-400 hover:bg-blue-50/50 text-slate-900';

              if (feedback) {
                if (isCorrectOption) {
                  buttonStyle = 'bg-emerald-50 border-emerald-500 text-emerald-950 ring-1 ring-emerald-500';
                } else if (isChosen) {
                  buttonStyle = 'bg-red-50 border-red-400 text-red-900 animate-shake';
                } else {
                  buttonStyle = 'bg-slate-50 border-slate-200 text-slate-400 opacity-65';
                }
              }

              return (
                <button
                  key={`${currentQuestion.id}-opt-${idx}`}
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
                  <span className="font-semibold text-base leading-snug">{opt}</span>
                </button>
              );
            })}
          </div>

          {feedback && (
            <div
              className={`mt-6 pt-4 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-pop-in ${
                feedback.status === 'correct' ? 'border-emerald-100' : 'border-red-100'
              }`}
              data-testid="speedquiz-feedback"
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
                      ? `Chính xác! +${feedback.earnedPoints} điểm tốc độ`
                      : feedback.status === 'timeout'
                      ? `Hết giờ! Đáp án đúng: ${OPTION_LETTERS[currentQuestion.answerIndex]}. ${currentQuestion.options[currentQuestion.answerIndex]}`
                      : `Chưa chính xác! Đáp án đúng: ${OPTION_LETTERS[currentQuestion.answerIndex]}. ${currentQuestion.options[currentQuestion.answerIndex]}`}
                  </p>
                  <p className="text-slate-600 text-xs sm:text-sm mt-0.5">
                    {currentQuestion.explanationVi}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleManualNext}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-blue-700 hover:bg-blue-800 text-white cursor-pointer whitespace-nowrap shadow-xs"
                >
                  {currentIdx + 1 >= sessionQuestions.length ? 'Xem kết quả' : 'Câu tiếp theo'}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
};
