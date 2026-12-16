import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Lightbulb,
  RotateCcw,
  SkipForward,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  AttemptRecord,
  COGNITIVE_LABELS,
  CognitiveFilter,
  ExamLevel,
  ScrambleQuestion,
} from '../../types/game';
import {
  calculateScrambleScore,
  checkScrambleAnswer,
  createScrambledTiles,
  shuffleArray,
  tokenizeSentence,
  WordTile,
} from '../../game/engine';
import { FloatingPopupSpec, isComboFireActive } from '../../game/animations';
import { playClickSfx, playCorrectSfx, playWrongSfx, speakEnglish, stopSpeech } from '../../game/sound';
import { FloatingPopupLayer } from '../FloatingPopupLayer';
import { GameHud } from '../GameHud';

interface SentenceScrambleGameProps {
  questions: ScrambleQuestion[];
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

const SCRAMBLE_TIME_LIMIT = 25;
const TOTAL_SCRAMBLE_ROUNDS = 8;

export const SentenceScrambleGame: React.FC<SentenceScrambleGameProps> = ({
  questions,
  level,
  paused,
  muted,
  onToggleMute,
  onPause,
  onFinish,
}) => {
  const sessionQuestions = useMemo(
    () => shuffleArray(questions).slice(0, Math.min(TOTAL_SCRAMBLE_ROUNDS, questions.length)),
    [questions]
  );

  const [currentIdx, setCurrentIdx] = useState(0);
  const [bankTiles, setBankTiles] = useState<WordTile[]>([]);
  const [selectedTiles, setSelectedTiles] = useState<WordTile[]>([]);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [timeLeft, setTimeLeft] = useState(SCRAMBLE_TIME_LIMIT);
  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  const [wrongShake, setWrongShake] = useState(false);
  const [wrongMessage, setWrongMessage] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    status: 'correct' | 'timeout' | 'skipped';
    earnedPoints: number;
  } | null>(null);

  const startedAtRef = useRef<number>(Date.now());
  const timeLeftRef = useRef<number>(SCRAMBLE_TIME_LIMIT);
  const barRef = useRef<HTMLDivElement | null>(null);
  const finishedRef = useRef(false);

  const currentQuestion = sessionQuestions[currentIdx];

  useEffect(() => {
    if (!currentQuestion) return;
    setBankTiles(createScrambledTiles(currentQuestion.targetSentence));
    setSelectedTiles([]);
    setHintsUsed(0);
    setWrongMessage(null);
    timeLeftRef.current = SCRAMBLE_TIME_LIMIT;
    setTimeLeft(SCRAMBLE_TIME_LIMIT);
  }, [currentQuestion]);

  useEffect(() => {
    return () => {
      stopSpeech();
    };
  }, []);

  const moveNext = useCallback(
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
      setCurrentIdx((prev) => prev + 1);
    },
    [currentIdx, onFinish, sessionQuestions.length]
  );

  const finalizeRound = useCallback(
    (status: 'correct' | 'timeout' | 'skipped', builtSentence: string) => {
      if (feedback || !currentQuestion || finishedRef.current) return;
      const isCorrect = status === 'correct';
      const nextCombo = isCorrect ? combo + 1 : 0;
      const nextBestCombo = Math.max(bestCombo, nextCombo);
      const earnedPoints = isCorrect
        ? calculateScrambleScore(timeLeftRef.current, SCRAMBLE_TIME_LIMIT, hintsUsed)
        : 0;
      const nextScore = score + earnedPoints;

      const record: AttemptRecord = {
        id: currentQuestion.id,
        cognitive: currentQuestion.cognitive,
        isCorrect,
        questionText: `Xếp câu: "${currentQuestion.hintVi}"`,
        userAnswer:
          builtSentence.trim().length > 0
            ? builtSentence
            : status === 'timeout'
            ? 'Hết giờ (Chưa hoàn thành)'
            : 'Đã bỏ qua',
        correctAnswer: currentQuestion.targetSentence,
        spokenSentence: currentQuestion.targetSentence,
        explanationVi: currentQuestion.explanationVi,
      };
      const nextAttempts = [...attempts, record];

      setAttempts(nextAttempts);
      setScore(nextScore);
      setCombo(nextCombo);
      setBestCombo(nextBestCombo);
      setFeedback({ status, earnedPoints });

      if (isCorrect) {
        playCorrectSfx(muted, nextCombo);
        speakEnglish(currentQuestion.targetSentence, muted);
      } else {
        playWrongSfx(muted);
      }
    },
    [attempts, bestCombo, combo, currentQuestion, feedback, hintsUsed, muted, score]
  );

  useEffect(() => {
    if (paused || feedback || !currentQuestion) return;

    let rafId = 0;
    let lastTime = performance.now();
    let lastWhole = Math.ceil(timeLeftRef.current);

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      timeLeftRef.current = Math.max(0, timeLeftRef.current - dt);
      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${(timeLeftRef.current / SCRAMBLE_TIME_LIMIT).toFixed(4)})`;
      }

      const whole = Math.ceil(timeLeftRef.current);
      if (whole !== lastWhole) {
        lastWhole = whole;
        setTimeLeft(whole);
      }

      if (timeLeftRef.current <= 0) {
        finalizeRound(
          'timeout',
          selectedTiles.map((t) => t.word).join(' ')
        );
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [currentQuestion, feedback, finalizeRound, paused, selectedTiles]);

  const handleCheckAnswer = useCallback(
    (tilesToCheck: WordTile[] = selectedTiles) => {
      if (!currentQuestion || feedback || tilesToCheck.length === 0) return;
      const words = tilesToCheck.map((t) => t.word);
      if (checkScrambleAnswer(words, currentQuestion.targetSentence)) {
        setWrongMessage(null);
        finalizeRound('correct', words.join(' '));
      } else {
        playWrongSfx(muted);
        setWrongShake(true);
        setWrongMessage('Thứ tự từ chưa đúng, hãy bấm vào từ để sắp xếp lại nhé!');
        window.setTimeout(() => setWrongShake(false), 360);
      }
    },
    [currentQuestion, feedback, finalizeRound, muted, selectedTiles]
  );

  const handlePickFromBank = (tile: WordTile) => {
    if (paused || feedback) return;
    playClickSfx(muted);
    setWrongMessage(null);
    const nextBank = bankTiles.filter((t) => t.id !== tile.id);
    const nextSelected = [...selectedTiles, tile];
    setBankTiles(nextBank);
    setSelectedTiles(nextSelected);

    if (nextBank.length === 0 && currentQuestion) {
      const words = nextSelected.map((t) => t.word);
      if (checkScrambleAnswer(words, currentQuestion.targetSentence)) {
        finalizeRound('correct', words.join(' '));
      }
    }
  };

  const handleRemoveFromTray = (tile: WordTile) => {
    if (paused || feedback) return;
    playClickSfx(muted);
    setWrongMessage(null);
    setSelectedTiles((prev) => prev.filter((t) => t.id !== tile.id));
    setBankTiles((prev) => [...prev, tile]);
  };

  const handleClearTray = () => {
    if (paused || feedback || selectedTiles.length === 0) return;
    playClickSfx(muted);
    setWrongMessage(null);
    setBankTiles((prev) => [...prev, ...selectedTiles]);
    setSelectedTiles([]);
  };

  const handleHint = () => {
    if (paused || feedback || !currentQuestion) return;
    const targetWords = tokenizeSentence(currentQuestion.targetSentence);

    let matchLen = 0;
    while (
      matchLen < selectedTiles.length &&
      matchLen < targetWords.length &&
      selectedTiles[matchLen].word.toLowerCase() === targetWords[matchLen].toLowerCase()
    ) {
      matchLen += 1;
    }

    if (matchLen >= targetWords.length) return;

    const neededWord = targetWords[matchLen];
    const keptPrefix = selectedTiles.slice(0, matchLen);
    const returnedSuffix = selectedTiles.slice(matchLen);
    const combinedBank = [...bankTiles, ...returnedSuffix];

    const matchIdx = combinedBank.findIndex(
      (t) => t.word.toLowerCase() === neededWord.toLowerCase()
    );
    if (matchIdx === -1) return;

    const pickedTile = combinedBank[matchIdx];
    const nextBank = combinedBank.filter((_, idx) => idx !== matchIdx);
    const nextSelected = [...keptPrefix, pickedTile];

    playClickSfx(muted);
    setHintsUsed((prev) => prev + 1);
    setWrongMessage(null);
    setBankTiles(nextBank);
    setSelectedTiles(nextSelected);

    if (nextBank.length === 0 && checkScrambleAnswer(nextSelected.map((t) => t.word), currentQuestion.targetSentence)) {
      finalizeRound('correct', nextSelected.map((t) => t.word).join(' '));
    }
  };

  const handleManualNext = useCallback(() => {
    if (!feedback) return;
    stopSpeech();
    moveNext(attempts, score, bestCombo);
  }, [attempts, bestCombo, feedback, moveNext, score]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (paused || !currentQuestion) return;
      const key = e.key.toLowerCase();
      if (key === 'm') {
        e.preventDefault();
        speakEnglish(currentQuestion.targetSentence, false, true);
        return;
      }
      if (!feedback) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleManualNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentQuestion, feedback, handleManualNext, paused]);

  if (!currentQuestion) return null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB]">
      <GameHud
        modeTitle="Xếp câu tốc độ"
        level={level}
        score={score}
        combo={combo}
        progressText={`Câu ${currentIdx + 1}/${sessionQuestions.length}`}
        timeText={`${timeLeft}s`}
        timeUrgent={timeLeft <= 6}
        muted={muted}
        onToggleMute={onToggleMute}
        onPause={onPause}
      />

      <main className="flex-1 w-full max-w-3xl mx-auto px-3 sm:px-6 py-5 sm:py-8 flex flex-col justify-center gap-4">
        <div>
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-700">Part VII-VIII · Viết câu</span>
              <span aria-hidden="true">·</span>
              <span>Mức độ: {COGNITIVE_LABELS[currentQuestion.cognitive]}</span>
            </div>
            <span className={`font-mono font-bold tabular-nums ${timeLeft <= 6 ? 'text-red-600' : 'text-slate-700'}`}>
              Còn {timeLeft} giây
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
            <div
              ref={barRef}
              className={`h-full w-full origin-left transition-colors ${
                timeLeft <= 6 ? 'bg-red-600' : timeLeft <= 12 ? 'bg-amber-500' : 'bg-blue-600'
              }`}
              style={{ transform: `scaleX(${(timeLeft / SCRAMBLE_TIME_LIMIT).toFixed(4)})` }}
            />
          </div>
        </div>

        <section
          data-feedback-flash={
            wrongShake || feedback?.status === 'timeout'
              ? 'error'
              : feedback?.status === 'correct'
              ? 'success'
              : 'idle'
          }
          className={`relative bg-white border-2 rounded-2xl p-5 sm:p-7 shadow-xs transition-colors ${
            wrongShake || feedback?.status === 'timeout'
              ? 'border-red-400 animate-card-shake-error'
              : feedback?.status === 'correct'
              ? 'border-emerald-400 animate-card-flash-success'
              : 'border-slate-200'
          }`}
        >
          <FloatingPopupLayer
            items={
              feedback?.status === 'correct'
                ? ([
                    {
                      id: `scr-pts-${currentIdx}`,
                      text: `+${feedback.earnedPoints} điểm`,
                      tone: 'score',
                      align: 'center',
                    },
                    ...(isComboFireActive(combo)
                      ? [
                          {
                            id: `scr-combo-${currentIdx}`,
                            text: `🔥 COMBO x${combo}!`,
                            tone: 'combo' as const,
                            align: 'center' as const,
                          },
                        ]
                      : []),
                  ] as FloatingPopupSpec[])
                : feedback?.status === 'timeout'
                ? [
                    {
                      id: `scr-to-${currentIdx}`,
                      text: 'HẾT GIỜ!',
                      tone: 'danger',
                      align: 'center',
                    },
                  ]
                : []
            }
          />
          <div className="mb-5 flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-medium text-slate-500 mb-1">Gợi ý nghĩa tiếng Việt</div>
              <h2 className="font-display text-lg sm:text-2xl font-bold text-slate-900">
                “{currentQuestion.hintVi}”
              </h2>
            </div>
            <button
              type="button"
              onClick={() => speakEnglish(currentQuestion.targetSentence, false, true)}
              aria-label="Nghe phát âm mẫu câu tiếng Anh"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 text-xs font-semibold cursor-pointer transition-colors shrink-0 whitespace-nowrap"
            >
              <Volume2 className="w-4 h-4 text-blue-700" />
              <span className="hidden sm:inline">Nghe mẫu câu</span>
              <span className="sm:hidden">Nghe</span>
            </button>
          </div>

          <div
            className={`min-h-[92px] rounded-xl border-2 border-dashed p-3.5 sm:p-4 flex flex-wrap items-center gap-2 transition-colors ${
              wrongShake
                ? 'border-red-400 bg-red-50/60 animate-shake'
                : feedback?.status === 'correct'
                ? 'border-emerald-500 bg-emerald-50/70'
                : 'border-slate-300 bg-slate-50'
            }`}
            aria-label="Khung ghép câu"
            data-testid="scramble-tray"
          >
            {selectedTiles.length === 0 ? (
              <span className="text-sm text-slate-400">
                Bấm lần lượt vào các thẻ từ bên dưới để ghép thành câu tiếng Anh hoàn chỉnh...
              </span>
            ) : (
              selectedTiles.map((tile) => (
                <button
                  key={`placed-${tile.id}`}
                  type="button"
                  disabled={Boolean(feedback)}
                  onClick={() => handleRemoveFromTray(tile)}
                  className={`min-h-[42px] px-3.5 py-2 rounded-lg font-semibold text-sm sm:text-base shadow-xs transition-transform active:scale-95 cursor-pointer disabled:cursor-default ${
                    feedback?.status === 'correct'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-blue-700 hover:bg-blue-800 text-white'
                  }`}
                >
                  {tile.word}
                </button>
              ))
            )}
          </div>

          {wrongMessage && !feedback && (
            <p className="text-xs sm:text-sm font-medium text-red-600 mt-2.5">{wrongMessage}</p>
          )}

          <div className="mt-5">
            <div className="text-xs font-medium text-slate-500 mb-2.5">Các thẻ từ bị xáo trộn</div>
            <div className="flex flex-wrap gap-2.5 min-h-[52px]" data-testid="scramble-bank">
              {bankTiles.map((tile) => (
                <button
                  key={`bank-${tile.id}`}
                  type="button"
                  disabled={Boolean(feedback)}
                  onClick={() => handlePickFromBank(tile)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:border-blue-500 hover:bg-blue-50/50 text-slate-900 font-semibold text-sm sm:text-base shadow-xs transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                >
                  {tile.word}
                </button>
              ))}
            </div>
          </div>

          {!feedback ? (
            <div className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleClearTray}
                  disabled={selectedTiles.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-45 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Xóa hết
                </button>
                <button
                  type="button"
                  onClick={handleHint}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg border border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100 cursor-pointer whitespace-nowrap"
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  Gợi ý từ kế
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    finalizeRound('skipped', selectedTiles.map((t) => t.word).join(' '))
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  Bỏ qua
                </button>
                <button
                  type="button"
                  disabled={selectedTiles.length === 0}
                  onClick={() => handleCheckAnswer()}
                  className="px-5 py-2.5 text-sm font-semibold rounded-xl bg-blue-700 hover:bg-blue-800 text-white disabled:opacity-45 cursor-pointer transition-colors whitespace-nowrap"
                >
                  Kiểm tra câu
                </button>
              </div>
            </div>
          ) : (
            <div
              className={`mt-6 pt-4 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-pop-in ${
                feedback.status === 'correct' ? 'border-emerald-100' : 'border-red-100'
              }`}
              data-testid="scramble-feedback"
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
                      ? `Hoàn hảo! +${feedback.earnedPoints} điểm`
                      : `Câu đúng: "${currentQuestion.targetSentence}"`}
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
