import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flag,
  Pause,
  RotateCcw,
  Send,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AttemptRecord,
  COGNITIVE_LABELS,
  ExamLevel,
  MockPartBreakdown,
  QuestionBank,
} from '../../types/game';
import { createScrambledTiles, WordTile } from '../../game/engine';
import {
  generateMockExamPaper,
  gradeMockExam,
  MockExamAnswer,
  MockExamQuestion,
} from '../../game/modesEngine';
import { playClickSfx, playVictorySfx, speakEnglish, stopSpeech } from '../../game/sound';
import { SignBoardCard } from '../SignBoardCard';

interface MockExamGameProps {
  bank: QuestionBank;
  level: ExamLevel;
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
    examScore10: number;
    examPassed: boolean;
    partBreakdown: MockPartBreakdown[];
  }) => void;
}

const EXAM_DURATION_SEC = 60 * 60; // 60 minutes
const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

function createSeededRng(seedStr: string): () => number {
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i += 1) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  let state = hash >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const MockExamGame: React.FC<MockExamGameProps> = ({
  bank,
  level,
  paused,
  muted,
  onToggleMute,
  onPause,
  onFinish,
}) => {
  const paper: MockExamQuestion[] = useMemo(
    () => generateMockExamPaper(bank, level),
    [bank, level]
  );

  // Pre-build deterministic scrambled word tiles for every Part VII-VIII writing question
  const scrambleTileMap = useMemo(() => {
    const map: Record<string, WordTile[]> = {};
    for (const q of paper) {
      if (q.kind === 'scramble' && q.scrambleTarget) {
        map[q.id] = createScrambledTiles(q.scrambleTarget, createSeededRng(q.id));
      }
    }
    return map;
  }, [paper]);

  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, MockExamAnswer>>({});
  const [scrambleTileSelections, setScrambleTileSelections] = useState<Record<string, WordTile[]>>(
    {}
  );
  const [flaggedIds, setFlaggedIds] = useState<Record<string, boolean>>({});
  const [timeLeftSec, setTimeLeftSec] = useState(EXAM_DURATION_SEC);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const startedAtRef = useRef<number>(Date.now());
  const timeLeftRef = useRef<number>(EXAM_DURATION_SEC);
  const answersRef = useRef<Record<string, MockExamAnswer>>({});
  const finishedRef = useRef(false);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    return () => stopSpeech();
  }, []);

  const currentQuestion = paper[currentIdx];

  const answeredCount = useMemo(() => {
    let count = 0;
    for (const q of paper) {
      const a = answers[q.id];
      if (!a) continue;
      if (a.kind === 'choice') count += 1;
      else if (a.kind === 'scramble' && a.words.length > 0) count += 1;
    }
    return count;
  }, [answers, paper]);

  const submitExam = useCallback(
    (reason: 'finished' | 'timeout') => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      stopSpeech();

      const graded = gradeMockExam(paper, answersRef.current);
      // Calculate best streak across sequential correct answers
      let streak = 0;
      let bestCombo = 0;
      for (const att of graded.attempts) {
        if (att.isCorrect) {
          streak += 1;
          bestCombo = Math.max(bestCombo, streak);
        } else {
          streak = 0;
        }
      }

      if (graded.examPassed) {
        playVictorySfx(muted);
      }

      onFinish({
        score: graded.scorePoints,
        bestCombo,
        attempts: graded.attempts,
        durationSec: Math.max(1, (Date.now() - startedAtRef.current) / 1000),
        completedReason: reason,
        examScore10: graded.examScore10,
        examPassed: graded.examPassed,
        partBreakdown: graded.partBreakdown,
      });
    },
    [muted, onFinish, paper]
  );

  // 60-minute countdown timer
  useEffect(() => {
    if (paused || finishedRef.current) return;
    const intervalId = window.setInterval(() => {
      timeLeftRef.current = Math.max(0, timeLeftRef.current - 1);
      setTimeLeftSec(timeLeftRef.current);
      if (timeLeftRef.current <= 0) {
        window.clearInterval(intervalId);
        submitExam('timeout');
      }
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [paused, submitExam]);

  const handleSelectChoice = useCallback(
    (optionIndex: number) => {
      if (!currentQuestion || currentQuestion.kind === 'scramble') return;
      playClickSfx(muted);
      setAnswers((prev) => ({
        ...prev,
        [currentQuestion.id]: { kind: 'choice', chosenIndex: optionIndex },
      }));
    },
    [currentQuestion, muted]
  );

  const handlePickScrambleTile = useCallback(
    (tile: WordTile) => {
      if (!currentQuestion || currentQuestion.kind !== 'scramble') return;
      playClickSfx(muted);
      setScrambleTileSelections((prev) => {
        const existing = prev[currentQuestion.id] ?? [];
        if (existing.some((t) => t.id === tile.id)) return prev;
        const nextTiles = [...existing, tile];
        setAnswers((ansPrev) => ({
          ...ansPrev,
          [currentQuestion.id]: {
            kind: 'scramble',
            words: nextTiles.map((t) => t.word),
          },
        }));
        return { ...prev, [currentQuestion.id]: nextTiles };
      });
    },
    [currentQuestion, muted]
  );

  const handleRemoveScrambleTile = useCallback(
    (tile: WordTile) => {
      if (!currentQuestion || currentQuestion.kind !== 'scramble') return;
      playClickSfx(muted);
      setScrambleTileSelections((prev) => {
        const existing = prev[currentQuestion.id] ?? [];
        const nextTiles = existing.filter((t) => t.id !== tile.id);
        setAnswers((ansPrev) => {
          const copy = { ...ansPrev };
          if (nextTiles.length === 0) {
            delete copy[currentQuestion.id];
          } else {
            copy[currentQuestion.id] = {
              kind: 'scramble',
              words: nextTiles.map((t) => t.word),
            };
          }
          return copy;
        });
        return { ...prev, [currentQuestion.id]: nextTiles };
      });
    },
    [currentQuestion, muted]
  );

  const handleClearScramble = useCallback(() => {
    if (!currentQuestion || currentQuestion.kind !== 'scramble') return;
    playClickSfx(muted);
    setScrambleTileSelections((prev) => ({ ...prev, [currentQuestion.id]: [] }));
    setAnswers((prev) => {
      const copy = { ...prev };
      delete copy[currentQuestion.id];
      return copy;
    });
  }, [currentQuestion, muted]);

  const handleToggleFlag = () => {
    if (!currentQuestion) return;
    setFlaggedIds((prev) => ({
      ...prev,
      [currentQuestion.id]: !prev[currentQuestion.id],
    }));
  };

  const handleSpeakCurrent = useCallback(() => {
    if (!currentQuestion) return;
    speakEnglish(currentQuestion.spokenPrompt, false, true);
  }, [currentQuestion]);

  const handleGoNext = useCallback(() => {
    stopSpeech();
    if (currentIdx + 1 < paper.length) {
      setCurrentIdx((prev) => prev + 1);
    } else {
      setConfirmOpen(true);
    }
  }, [currentIdx, paper.length]);

  const handleGoPrev = useCallback(() => {
    stopSpeech();
    if (currentIdx > 0) {
      setCurrentIdx((prev) => prev - 1);
    }
  }, [currentIdx]);

  // Keyboard shortcuts: A/B/C/D answer, M speak TTS, Enter next, Arrows navigate
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (paused || confirmOpen) return;
      const key = e.key.toLowerCase();
      if (key === 'm') {
        e.preventDefault();
        handleSpeakCurrent();
        return;
      }
      if (key === 'enter') {
        e.preventDefault();
        handleGoNext();
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleGoNext();
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleGoPrev();
        return;
      }
      if (currentQuestion && currentQuestion.kind !== 'scramble') {
        if (key === 'a' || key === '1') handleSelectChoice(0);
        else if (key === 'b' || key === '2') handleSelectChoice(1);
        else if (key === 'c' || key === '3') handleSelectChoice(2);
        else if (key === 'd' || key === '4') handleSelectChoice(3);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    confirmOpen,
    currentQuestion,
    handleGoNext,
    handleGoPrev,
    handleSelectChoice,
    handleSpeakCurrent,
    paused,
  ]);

  if (!currentQuestion) return null;

  const currentAnswer = answers[currentQuestion.id];
  const chosenOptionIdx =
    currentAnswer && currentAnswer.kind === 'choice' ? currentAnswer.chosenIndex : null;
  const selectedTiles = scrambleTileSelections[currentQuestion.id] ?? [];
  const allTiles = scrambleTileMap[currentQuestion.id] ?? [];
  const selectedTileIds = new Set(selectedTiles.map((t) => t.id));
  const remainingTiles = allTiles.filter((t) => !selectedTileIds.has(t.id));

  const isUrgent = timeLeftSec <= 300;
  const isWarning = timeLeftSec <= 600 && !isUrgent;
  const promptParts = currentQuestion.prompt.split('_____');

  const sectionGroups = [
    { key: 'signs', title: 'Part II · Biển báo (1–5)', start: 0, end: 5 },
    { key: 'mcq', title: 'Part III · Ngữ pháp – Từ vựng (6–30)', start: 5, end: 30 },
    { key: 'communication', title: 'Part VI–VII · Giao tiếp (31–40)', start: 30, end: 40 },
    { key: 'scramble', title: 'Part VII–VIII · Viết câu (41–50)', start: 40, end: 50 },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]" data-testid="mock-exam-room">
      {/* Exam Top Bar */}
      <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-3 sm:px-6 py-2.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onPause}
              aria-label="Tạm dừng bài thi thử"
              className="w-10 h-10 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
            >
              <Pause className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="font-display font-bold text-sm sm:text-base text-slate-900 truncate">
                Thi thử chuẩn cấu trúc · Bậc {level}
              </div>
              <div className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap">
                Đã làm {answeredCount}/{paper.length} câu · Thang điểm 10
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div
              className={`px-3 py-1.5 rounded-xl border font-mono font-bold text-sm sm:text-base tabular-nums inline-flex items-center gap-1.5 ${
                isUrgent
                  ? 'bg-red-50 border-red-200 text-red-700'
                  : isWarning
                  ? 'bg-amber-50 border-amber-200 text-amber-800'
                  : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
              data-testid="mock-exam-timer"
            >
              <Clock className="w-4 h-4 shrink-0" />
              <span>{formatClock(timeLeftSec)}</span>
            </div>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
              className="w-10 h-10 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 flex items-center justify-center shrink-0 cursor-pointer"
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-slate-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#1D4ED8]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              data-testid="mock-exam-submit-open"
              className="min-h-[40px] px-3.5 sm:px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-800 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Nộp bài</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main 2-column Exam Workspace */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 py-5 grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-5 items-start">
        {/* Active Question Card */}
        <section
          className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col gap-5"
          data-testid="mock-exam-question-card"
        >
          {/* Meta Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-mono font-bold text-slate-900 bg-slate-100 px-2.5 py-1 rounded-lg tabular-nums">
                Câu {currentIdx + 1}/{paper.length}
              </span>
              <span className="font-semibold text-[#1D4ED8]">{currentQuestion.partLabel}</span>
              <span aria-hidden="true">·</span>
              <span>Mức độ: {COGNITIVE_LABELS[currentQuestion.cognitive]}</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleToggleFlag}
                aria-pressed={Boolean(flaggedIds[currentQuestion.id])}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  flaggedIds[currentQuestion.id]
                    ? 'bg-amber-50 border-amber-300 text-amber-900'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Flag className="w-3.5 h-3.5" />
                <span>{flaggedIds[currentQuestion.id] ? 'Đã đánh dấu' : 'Xem lại'}</span>
              </button>

              <button
                type="button"
                onClick={handleSpeakCurrent}
                aria-label="Nghe phát âm câu hỏi hiện tại"
                className="min-h-[36px] px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[#1D4ED8] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Nghe phát âm (M)</span>
              </button>
            </div>
          </div>

          {/* Signboard Visual for Part II */}
          {currentQuestion.kind === 'signs' && currentQuestion.signItem && (
            <div className="max-w-md">
              <SignBoardCard item={currentQuestion.signItem} />
            </div>
          )}

          {/* Question Prompt */}
          <div>
            <div className="text-xs font-medium text-slate-500 mb-1.5">{currentQuestion.topic}</div>
            <h2 className="font-display text-lg sm:text-2xl font-bold text-slate-900 leading-snug text-balance">
              {currentQuestion.kind === 'mcq' && promptParts.length > 1 ? (
                promptParts.map((part, pIdx) => (
                  <React.Fragment key={pIdx}>
                    {part}
                    {pIdx < promptParts.length - 1 && (
                      <span className="inline-block px-2.5 py-0.5 mx-1 rounded-md border-b-2 border-blue-500 bg-blue-50 text-blue-800 font-mono text-base sm:text-xl align-baseline">
                        {chosenOptionIdx !== null && currentQuestion.options
                          ? currentQuestion.options[chosenOptionIdx]
                          : '______'}
                      </span>
                    )}
                  </React.Fragment>
                ))
              ) : (
                currentQuestion.prompt
              )}
            </h2>
          </div>

          {/* Choice Options (Part II, III, VI-VII) */}
          {currentQuestion.kind !== 'scramble' && currentQuestion.options && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {currentQuestion.options.map((opt, optIdx) => {
                const isSelected = chosenOptionIdx === optIdx;
                return (
                  <button
                    key={`${currentQuestion.id}-opt-${optIdx}`}
                    type="button"
                    onClick={() => handleSelectChoice(optIdx)}
                    aria-pressed={isSelected}
                    aria-label={`Đáp án ${OPTION_LETTERS[optIdx]}: ${opt}`}
                    className={`min-h-[58px] px-4 py-3.5 rounded-xl border text-left flex items-center gap-3.5 transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-blue-50 border-[#1D4ED8] text-slate-950 ring-1 ring-[#1D4ED8]'
                        : 'bg-slate-50/70 border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 text-slate-900'
                    }`}
                  >
                    <span
                      className={`w-8 h-8 rounded-lg font-mono text-sm font-bold flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-[#1D4ED8] text-white'
                          : 'bg-white border border-slate-200 text-slate-700'
                      }`}
                    >
                      {OPTION_LETTERS[optIdx]}
                    </span>
                    <span className="font-medium text-sm sm:text-[15px] leading-snug">{opt}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Sentence Builder (Part VII-VIII) */}
          {currentQuestion.kind === 'scramble' && (
            <div className="space-y-4">
              <div
                className="min-h-[84px] rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-3.5 flex flex-wrap items-center gap-2"
                data-testid="mock-scramble-tray"
              >
                {selectedTiles.length === 0 ? (
                  <span className="text-sm text-slate-400">
                    Bấm lần lượt vào các thẻ từ bên dưới để ghép thành câu hoàn chỉnh...
                  </span>
                ) : (
                  selectedTiles.map((tile) => (
                    <button
                      key={`mock-placed-${tile.id}`}
                      type="button"
                      onClick={() => handleRemoveScrambleTile(tile)}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#1D4ED8] hover:bg-blue-800 text-white font-semibold text-sm cursor-pointer transition-colors"
                    >
                      {tile.word}
                    </button>
                  ))
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-slate-500">Các thẻ từ cho sẵn</span>
                  {selectedTiles.length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearScramble}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Xóa xếp lại
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-2" data-testid="mock-scramble-bank">
                  {remainingTiles.map((tile) => (
                    <button
                      key={`mock-bank-${tile.id}`}
                      type="button"
                      onClick={() => handlePickScrambleTile(tile)}
                      className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:border-[#1D4ED8] hover:bg-blue-50/40 text-slate-900 font-semibold text-sm cursor-pointer transition-colors"
                    >
                      {tile.word}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Manual Prev / Next Navigation Footer */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={handleGoPrev}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Câu trước</span>
            </button>

            <span className="hidden sm:inline text-xs text-slate-400">
              [Enter]: Tiếp tục · [A/B/C/D]: Đáp án · [M]: Nghe phát âm
            </span>

            <button
              type="button"
              onClick={handleGoNext}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-800 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <span>{currentIdx + 1 >= paper.length ? 'Hoàn tất & Nộp bài' : 'Câu tiếp theo'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>

        {/* Right 50-Question Map Panel */}
        <aside
          className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4 lg:sticky lg:top-[76px]"
          aria-label="Danh sách 50 câu hỏi đề thi thử"
          data-testid="mock-exam-navigator"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-slate-900">Phiếu trả lời (50 câu)</h3>
            <span className="font-mono text-xs font-bold text-[#1D4ED8] tabular-nums">
              {answeredCount}/{paper.length}
            </span>
          </div>

          <div className="space-y-3.5 max-h-[55vh] lg:max-h-[58vh] overflow-y-auto pr-1">
            {sectionGroups.map((group) => (
              <div key={group.key}>
                <div className="text-[11px] font-semibold text-slate-500 mb-1.5">{group.title}</div>
                <div className="grid grid-cols-5 gap-1.5">
                  {paper.slice(group.start, group.end).map((q) => {
                    const isCurrent = q.index === currentIdx;
                    const ans = answers[q.id];
                    const isAnswered =
                      Boolean(ans) && (ans.kind === 'choice' || ans.words.length > 0);
                    const isFlagged = Boolean(flaggedIds[q.id]);

                    let cellStyle =
                      'bg-slate-50 border-slate-200 text-slate-600 hover:border-slate-400';
                    if (isCurrent) {
                      cellStyle = 'bg-[#1D4ED8] border-[#1D4ED8] text-white font-bold';
                    } else if (isFlagged) {
                      cellStyle = 'bg-amber-50 border-amber-400 text-amber-900 font-bold';
                    } else if (isAnswered) {
                      cellStyle = 'bg-emerald-50 border-emerald-400 text-emerald-900 font-semibold';
                    }

                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => {
                          stopSpeech();
                          setCurrentIdx(q.index);
                        }}
                        aria-label={`Đi tới câu ${q.index + 1}`}
                        className={`h-8 rounded-lg border font-mono text-xs tabular-nums flex items-center justify-center cursor-pointer transition-colors ${cellStyle}`}
                      >
                        {q.index + 1}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block" /> Đã làm
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-400 inline-block" /> Xem lại
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-slate-200 inline-block" /> Chưa làm
            </span>
          </div>

          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>Nộp bài &amp; Chấm điểm</span>
          </button>
        </aside>
      </main>

      {/* In-app Submit Confirmation Modal */}
      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="submit-exam-title"
          data-testid="mock-exam-confirm-dialog"
        >
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 shadow-xl space-y-4 animate-pop-in">
            <h2
              id="submit-exam-title"
              className="font-display text-xl font-bold text-slate-900"
            >
              Xác nhận nộp bài thi thử?
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Bạn đã hoàn thành{' '}
              <strong className="font-mono text-slate-900">
                {answeredCount}/{paper.length}
              </strong>{' '}
              câu hỏi (còn{' '}
              <strong className="font-mono text-amber-700">
                {paper.length - answeredCount}
              </strong>{' '}
              câu chưa trả lời). Hệ thống sẽ chấm điểm thang 10 và hiển thị chi tiết đáp án + giải thích tiếng Việt ngay sau khi nộp.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold cursor-pointer"
              >
                Tiếp tục làm bài
              </button>
              <button
                type="button"
                data-testid="mock-exam-confirm-submit"
                onClick={() => submitExam('finished')}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer"
              >
                Chấm điểm ngay
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
