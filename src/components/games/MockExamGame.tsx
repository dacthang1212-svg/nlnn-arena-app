import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpenText,
  CheckCircle2,
  Clock,
  Flag,
  Headphones,
  Pause,
  Play,
  RotateCcw,
  Send,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AttemptRecord,
  COGNITIVE_LABELS,
  ExamLevel,
  MockPartBreakdown,
  MockSkillBreakdown,
  MockSkillKey,
  QuestionBank,
} from '../../types/game';
import { createScrambledTiles, WordTile } from '../../game/engine';
import {
  FIVE_SKILL_TIME_GUIDE,
  generateMockExamPaper,
  gradeMockExam,
  MAX_LISTENING_PLAYS,
  MOCK_EXAM_SPECS,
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
    skillBreakdown: MockSkillBreakdown[];
  }) => void;
}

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

function formatWeightVi(weight: number): string {
  return `${weight.toString().replace('.', ',')}đ`;
}

function renderClozePassage(passage: string, activeBlankNumber: number | null) {
  const paragraphs = passage.split('\n\n');
  return paragraphs.map((para, pIdx) => {
    const tokens = para.split(/(\(\d+\)\s*_{3,})/g);
    return (
      <p key={pIdx} className="text-[14.5px] sm:text-[15px] leading-7 text-slate-800">
        {tokens.map((token, tIdx) => {
          const match = token.match(/^\((\d+)\)\s*_{3,}$/);
          if (!match) return <React.Fragment key={tIdx}>{token}</React.Fragment>;
          const num = Number(match[1]);
          const isActive = activeBlankNumber === num;
          return (
            <span
              key={tIdx}
              className={`inline-flex items-center gap-1 mx-1 px-2 py-0.5 rounded-md font-mono text-xs sm:text-[13px] font-bold align-baseline border ${
                isActive
                  ? 'bg-[#1D4ED8] text-white border-[#1D4ED8] shadow-xs'
                  : 'bg-blue-50 text-[#1D4ED8] border-blue-200'
              }`}
            >
              ({num}) _____
            </span>
          );
        })}
      </p>
    );
  });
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
  const examSpec = MOCK_EXAM_SPECS[level];

  const paper: MockExamQuestion[] = useMemo(
    () => generateMockExamPaper(bank, level),
    [bank, level]
  );

  // Pre-build deterministic scrambled word tiles for every Part VII / VIII writing question
  const scrambleTileMap = useMemo(() => {
    const map: Record<string, WordTile[]> = {};
    for (const q of paper) {
      if (q.kind === 'scramble' && q.scrambleTarget) {
        map[q.id] = createScrambledTiles(q.scrambleTarget, createSeededRng(q.id));
      }
    }
    return map;
  }, [paper]);

  // Dynamically build 7 (A1) or 8 (A2) part groups for the right-side answer sheet
  const sectionGroups = useMemo(() => {
    const groups: {
      key: string;
      title: string;
      weight: number;
      start: number;
      end: number;
    }[] = [];
    for (let i = 0; i < paper.length; i += 1) {
      const q = paper[i];
      const last = groups[groups.length - 1];
      if (last && last.key === q.partKey) {
        last.end = i + 1;
      } else {
        groups.push({
          key: q.partKey,
          title: q.partShortTitle,
          weight: q.weight,
          start: i,
          end: i + 1,
        });
      }
    }
    return groups;
  }, [paper]);

  // First question index per skill for quick navigation via the 5-Skill Time Bar
  const skillFirstIndex = useMemo(() => {
    const map: Partial<Record<MockSkillKey, number>> = {};
    for (const q of paper) {
      if (map[q.skillKey] === undefined) {
        map[q.skillKey] = q.index;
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
  const [listeningPlayCounts, setListeningPlayCounts] = useState<Record<string, number>>({});
  const [isListeningPlaying, setIsListeningPlaying] = useState(false);
  const [timeLeftSec, setTimeLeftSec] = useState(examSpec.durationSec);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const startedAtRef = useRef<number>(Date.now());
  const timeLeftRef = useRef<number>(examSpec.durationSec);
  const answersRef = useRef<Record<string, MockExamAnswer>>({});
  const finishedRef = useRef(false);
  const listenFallbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  const stopListeningAudio = useCallback(() => {
    if (listenFallbackTimerRef.current !== null) {
      window.clearTimeout(listenFallbackTimerRef.current);
      listenFallbackTimerRef.current = null;
    }
    stopSpeech();
    setIsListeningPlaying(false);
  }, []);

  useEffect(() => {
    return () => {
      stopListeningAudio();
    };
  }, [stopListeningAudio]);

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

  const skillProgressMap = useMemo(() => {
    const map: Record<MockSkillKey, { answered: number; total: number }> = {
      listening: { answered: 0, total: 0 },
      reading: { answered: 0, total: 0 },
      vocabGrammar: { answered: 0, total: 0 },
      communication: { answered: 0, total: 0 },
      writing: { answered: 0, total: 0 },
    };
    for (const q of paper) {
      map[q.skillKey].total += 1;
      const a = answers[q.id];
      if (a && (a.kind === 'choice' || a.words.length > 0)) {
        map[q.skillKey].answered += 1;
      }
    }
    return map;
  }, [answers, paper]);

  const submitExam = useCallback(
    (reason: 'finished' | 'timeout') => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      stopListeningAudio();

      const graded = gradeMockExam(paper, answersRef.current);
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
        skillBreakdown: graded.skillBreakdown,
      });
    },
    [muted, onFinish, paper, stopListeningAudio]
  );

  // Dynamic countdown timer (60 min for A1 / 75 min for A2)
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
      const maxOpts = currentQuestion.options?.length ?? 0;
      if (optionIndex < 0 || optionIndex >= maxOpts) return;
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

  const handlePlayListening = useCallback(() => {
    if (!currentQuestion || currentQuestion.kind !== 'listening') return;
    const used = listeningPlayCounts[currentQuestion.id] ?? 0;
    if (used >= MAX_LISTENING_PLAYS) return;

    if (isListeningPlaying) {
      stopListeningAudio();
      return;
    }

    setListeningPlayCounts((prev) => ({
      ...prev,
      [currentQuestion.id]: Math.min(MAX_LISTENING_PLAYS, (prev[currentQuestion.id] ?? 0) + 1),
    }));
    setIsListeningPlaying(true);

    if (listenFallbackTimerRef.current !== null) {
      window.clearTimeout(listenFallbackTimerRef.current);
    }
    // Fallback auto-reset if headless browser speechSynthesis never fires onend
    listenFallbackTimerRef.current = window.setTimeout(() => {
      setIsListeningPlaying(false);
      listenFallbackTimerRef.current = null;
    }, 35000);

    speakEnglish(currentQuestion.audioScript ?? currentQuestion.spokenPrompt, false, true, {
      rate: 0.9,
      onStart: () => setIsListeningPlaying(true),
      onEnd: () => {
        if (listenFallbackTimerRef.current !== null) {
          window.clearTimeout(listenFallbackTimerRef.current);
          listenFallbackTimerRef.current = null;
        }
        setIsListeningPlaying(false);
      },
    });
  }, [currentQuestion, isListeningPlaying, listeningPlayCounts, stopListeningAudio]);

  const handleSpeakCurrent = useCallback(() => {
    if (!currentQuestion) return;
    if (currentQuestion.kind === 'listening') {
      handlePlayListening();
      return;
    }
    speakEnglish(currentQuestion.spokenPrompt, false, true);
  }, [currentQuestion, handlePlayListening]);

  const handleJumpToIndex = useCallback(
    (targetIdx: number) => {
      stopListeningAudio();
      setCurrentIdx(Math.max(0, Math.min(paper.length - 1, targetIdx)));
    },
    [paper.length, stopListeningAudio]
  );

  const handleGoNext = useCallback(() => {
    stopListeningAudio();
    if (currentIdx + 1 < paper.length) {
      setCurrentIdx((prev) => prev + 1);
    } else {
      setConfirmOpen(true);
    }
  }, [currentIdx, paper.length, stopListeningAudio]);

  const handleGoPrev = useCallback(() => {
    stopListeningAudio();
    if (currentIdx > 0) {
      setCurrentIdx((prev) => prev - 1);
    }
  }, [currentIdx, stopListeningAudio]);

  // Keyboard shortcuts: A/B/C/D answer, M speak TTS (respects Listening 2-play limit), Enter next, Arrows navigate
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

  const listeningPlaysUsed = listeningPlayCounts[currentQuestion.id] ?? 0;
  const listeningExhausted =
    currentQuestion.kind === 'listening' &&
    listeningPlaysUsed >= MAX_LISTENING_PLAYS &&
    !isListeningPlaying;

  // Detect active blank number (1..5) for Part V Reading 4 cloze highlighting
  const activeBlankMatch =
    currentQuestion.kind === 'reading4' ? currentQuestion.prompt.match(/\((\d+)\)/) : null;
  const activeBlankNum = activeBlankMatch ? Number(activeBlankMatch[1]) : null;

  return (
    <div className="min-h-screen flex flex-col bg-daylight-glass" data-testid="mock-exam-room">
      {/* Exam Top Bar */}
      <header className="sticky top-0 z-20 bg-white/90 backdrop-blur-xl border-b border-blue-100/90 px-3 sm:px-6 py-2.5 shadow-[0_6px_20px_-14px_rgba(30,58,138,0.18)]">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onPause}
              aria-label="Tạm dừng bài thi thử"
              className="w-10 h-10 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 flex items-center justify-center shrink-0 cursor-pointer transition-colors shadow-2xs"
            >
              <Pause className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="font-display font-extrabold text-sm sm:text-base text-slate-900 truncate flex items-center gap-2">
                <span>Thi thử chuẩn cấu trúc · Bậc {level}</span>
                <span
                  className={`hidden sm:inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono font-bold ${
                    level === 'A1'
                      ? 'bg-blue-50 text-[#1D4ED8] border border-blue-200'
                      : 'bg-amber-50 text-amber-800 border border-amber-200'
                  }`}
                >
                  {examSpec.summaryLine}
                </span>
              </div>
              <div
                className="text-xs text-slate-500 font-mono tabular-nums truncate"
                data-testid="mock-exam-spec-meta"
              >
                Đã làm {answeredCount}/{paper.length} câu · {examSpec.scoringNoteVi}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div
              className={`px-3 py-1.5 rounded-xl border font-mono font-bold text-sm sm:text-base tabular-nums inline-flex items-center gap-1.5 shadow-2xs ${
                isUrgent
                  ? 'bg-red-50 border-red-300 text-red-700 animate-pulse'
                  : isWarning
                  ? 'bg-amber-50 border-amber-300 text-amber-800'
                  : 'bg-white border-blue-200/80 text-slate-900'
              }`}
              data-testid="mock-exam-timer"
            >
              <Clock className="w-4 h-4 shrink-0 text-[#1D4ED8]" />
              <span>{formatClock(timeLeftSec)}</span>
            </div>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
              className="w-10 h-10 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 flex items-center justify-center shrink-0 cursor-pointer shadow-2xs"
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
              className="btn-3d btn-3d-blue min-h-[40px] px-3.5 sm:px-4 py-2 rounded-xl text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Nộp bài</span>
            </button>
          </div>
        </div>
      </header>

      {/* 5-Skill Recommended Time Allocation Bar */}
      <div className="w-full max-w-7xl mx-auto px-3 sm:px-6 pt-4">
        <div
          data-testid="mock-skill-time-bar"
          className="bg-white/90 backdrop-blur-md border border-white ring-1 ring-blue-100/90 rounded-2xl px-3.5 py-2.5 shadow-[0_8px_20px_-14px_rgba(30,58,138,0.16)] flex flex-wrap items-center justify-between gap-2"
        >
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 whitespace-nowrap">
            Phân bổ 5 kỹ năng gợi ý:
          </span>
          <div className="flex flex-wrap items-center gap-1.5 flex-1 sm:justify-end">
            {FIVE_SKILL_TIME_GUIDE.map((skill) => {
              const isActive = currentQuestion.skillKey === skill.skillKey;
              const stats = skillProgressMap[skill.skillKey];
              const targetIdx = skillFirstIndex[skill.skillKey];
              return (
                <button
                  key={skill.skillKey}
                  type="button"
                  onClick={() => {
                    if (typeof targetIdx === 'number') handleJumpToIndex(targetIdx);
                  }}
                  data-skill-key={skill.skillKey}
                  data-active={isActive ? 'true' : 'false'}
                  className={`px-2.5 py-1.5 rounded-xl text-[11.5px] font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap border ${
                    isActive
                      ? 'bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] border-[#1D4ED8] text-white shadow-[0_4px_12px_-3px_rgba(29,78,216,0.45)]'
                      : 'bg-slate-50/90 border-slate-200/80 text-slate-600 hover:bg-blue-50/70 hover:text-[#1D4ED8] hover:border-blue-200'
                  }`}
                >
                  <span>
                    {skill.label} ({skill.suggestedMinutes} phút)
                  </span>
                  <span
                    className={`font-mono text-[10.5px] px-1.5 py-0.2 rounded-md tabular-nums ${
                      isActive ? 'bg-white/20 text-white' : 'bg-white text-slate-500'
                    }`}
                  >
                    {stats.answered}/{stats.total}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main 2-column Exam Workspace */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 py-4 grid grid-cols-1 lg:grid-cols-[1fr_330px] gap-5 items-start">
        {/* Active Question Card */}
        <section
          className="bg-white/95 backdrop-blur-md border border-white ring-1 ring-slate-200/80 rounded-2xl p-5 sm:p-7 shadow-[0_14px_34px_-16px_rgba(30,58,138,0.14)] flex flex-col gap-5"
          data-testid="mock-exam-question-card"
        >
          {/* Meta Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-mono font-bold text-slate-900 bg-slate-100 px-2.5 py-1 rounded-lg tabular-nums">
                Câu {currentIdx + 1}/{paper.length}
              </span>
              <span className="font-bold text-[#1D4ED8]">{currentQuestion.partLabel}</span>
              <span aria-hidden="true">·</span>
              <span>Mức độ: {COGNITIVE_LABELS[currentQuestion.cognitive]}</span>
              <span aria-hidden="true">·</span>
              <span
                className="font-mono font-bold text-amber-800 bg-amber-50 border border-amber-200/80 px-2 py-0.5 rounded-md tabular-nums"
                data-testid="mock-question-weight"
              >
                +{formatWeightVi(currentQuestion.weight)}
              </span>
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

              {currentQuestion.kind !== 'listening' && (
                <button
                  type="button"
                  onClick={handleSpeakCurrent}
                  aria-label="Nghe phát âm câu hỏi hiện tại"
                  className="min-h-[36px] px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[#1D4ED8] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Nghe phát âm (M)</span>
                </button>
              )}
            </div>
          </div>

          {/* PART I: LISTENING AUDIO PLAYER (Max 2 listens per question) */}
          {currentQuestion.kind === 'listening' && (
            <div
              data-testid="listening-audio-player"
              className="rounded-2xl border border-blue-200/90 bg-gradient-to-br from-blue-50/90 via-white to-indigo-50/70 p-4 sm:p-5 space-y-3.5 shadow-2xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] text-white flex items-center justify-center shadow-[0_8px_18px_-6px_rgba(29,78,216,0.5)] shrink-0">
                    <Headphones className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]">
                      Trình phát âm thanh · Part I Listening
                    </div>
                    <h3 className="font-display text-base sm:text-lg font-extrabold text-slate-900">
                      {currentQuestion.audioTitle}
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                      {currentQuestion.audioContextVi}
                    </p>
                  </div>
                </div>

                <div
                  data-testid="listening-play-counter"
                  className={`px-3 py-1.5 rounded-xl border font-mono text-xs font-bold tabular-nums shrink-0 ${
                    listeningExhausted
                      ? 'bg-red-50 border-red-200 text-red-700'
                      : 'bg-white border-blue-200 text-[#1D4ED8]'
                  }`}
                >
                  Lượt nghe: {listeningPlaysUsed}/{MAX_LISTENING_PLAYS}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  data-testid="listening-play-btn"
                  disabled={listeningExhausted}
                  onClick={handlePlayListening}
                  className={`min-h-[44px] px-5 py-2.5 rounded-xl font-bold text-sm inline-flex items-center gap-2 transition-all whitespace-nowrap ${
                    listeningExhausted
                      ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                      : isListeningPlaying
                      ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-sm cursor-pointer'
                      : 'btn-3d btn-3d-blue text-white cursor-pointer'
                  }`}
                >
                  {isListeningPlaying ? (
                    <>
                      <Square className="w-4 h-4 fill-current" />
                      <span>Dừng phát âm thanh</span>
                    </>
                  ) : listeningExhausted ? (
                    <>
                      <VolumeX className="w-4 h-4" />
                      <span>Đã hết 2 lượt nghe cho câu này</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 fill-current" />
                      <span>
                        {listeningPlaysUsed === 0
                          ? 'Phát bài nghe (Lần 1/2)'
                          : 'Nghe lại lần cuối (Lần 2/2)'}
                      </span>
                    </>
                  )}
                </button>

                {isListeningPlaying ? (
                  <div className="inline-flex items-center gap-2 text-xs font-bold text-[#1D4ED8] bg-white px-3 py-2 rounded-xl border border-blue-200">
                    <span className="flex items-end gap-0.5 h-3.5" aria-hidden="true">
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
                    <span>Đang phát giọng đọc tiếng Anh chuẩn...</span>
                  </div>
                ) : (
                  <span className="text-xs text-slate-500">
                    {listeningExhausted
                      ? 'Theo quy định phòng thi, mỗi câu chỉ được nghe tối đa 2 lần.'
                      : 'Bấm nút phát hoặc phím [M] để nghe bài đọc (tối đa 2 lần/câu).'}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* PART II: Original Extracted PDF Signboard */}
          {currentQuestion.kind === 'signs' && currentQuestion.signItem && (
            <div className="max-w-md">
              <SignBoardCard item={currentQuestion.signItem} />
            </div>
          )}

          {/* PART IV & V: Official Reading Passage / Cloze Passage Box */}
          {(currentQuestion.kind === 'reading3' || currentQuestion.kind === 'reading4') &&
            currentQuestion.passageText && (
              <div
                data-testid="reading-passage-box"
                className="rounded-2xl border border-slate-200/90 bg-slate-50/85 p-4 sm:p-5 space-y-2.5 max-h-[280px] overflow-y-auto"
              >
                <div className="flex items-center gap-2 text-[#1D4ED8]">
                  <BookOpenText className="w-4 h-4 shrink-0" />
                  <span className="font-display font-extrabold text-sm sm:text-base text-slate-900">
                    {currentQuestion.passageTitle}
                  </span>
                </div>
                {currentQuestion.passageInstructionEn && (
                  <p className="text-xs italic text-slate-500">
                    {currentQuestion.passageInstructionEn}
                  </p>
                )}
                <div className="space-y-3 pt-1">
                  {currentQuestion.kind === 'reading4' ? (
                    renderClozePassage(currentQuestion.passageText, activeBlankNum)
                  ) : (
                    currentQuestion.passageText.split('\n\n').map((para, pIdx) => (
                      <p
                        key={pIdx}
                        className="text-[14.5px] sm:text-[15px] leading-7 text-slate-800"
                      >
                        {para}
                      </p>
                    ))
                  )}
                </div>
              </div>
            )}

          {/* Question Prompt */}
          <div>
            <div className="text-xs font-medium text-slate-500 mb-1.5">{currentQuestion.topic}</div>
            <h2 className="font-display text-lg sm:text-[22px] font-bold text-slate-900 leading-snug text-balance">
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

          {/* Choice Options (Part I, II, III, IV, V, VI, VII-Comm2) */}
          {currentQuestion.kind !== 'scramble' && currentQuestion.options && (
            <div
              className={`grid grid-cols-1 ${
                currentQuestion.options.length === 2 || currentQuestion.options.length === 4
                  ? 'sm:grid-cols-2'
                  : 'sm:grid-cols-1'
              } gap-3`}
            >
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
                        ? 'bg-blue-50 border-[#1D4ED8] text-slate-950 ring-1 ring-[#1D4ED8] shadow-xs'
                        : 'bg-slate-50/75 border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 text-slate-900'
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

          {/* Sentence Builder (Part VII A1 / Part VIII A2) */}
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
              [Enter]: Tiếp tục · [A/B/C/D]: Đáp án · [M]: Nghe âm thanh
            </span>

            <button
              type="button"
              onClick={handleGoNext}
              className="btn-3d btn-3d-blue min-h-[42px] px-5 py-2 rounded-xl text-white text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <span>{currentIdx + 1 >= paper.length ? 'Hoàn tất & Nộp bài' : 'Câu tiếp theo'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>

        {/* Right Dynamic Answer Sheet Panel (50q / 7 Parts for A1 · 70q / 8 Parts for A2) */}
        <aside
          className="bg-white/95 backdrop-blur-md border border-white ring-1 ring-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-[0_14px_34px_-16px_rgba(30,58,138,0.14)] space-y-4 lg:sticky lg:top-[76px]"
          aria-label={`Danh sách ${paper.length} câu hỏi đề thi thử bậc ${level}`}
          data-testid="mock-exam-navigator"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-extrabold text-slate-900">
              Phiếu trả lời ({paper.length} câu · {examSpec.partCount} Part)
            </h3>
            <span className="font-mono text-xs font-bold text-[#1D4ED8] tabular-nums">
              {answeredCount}/{paper.length}
            </span>
          </div>

          <div className="space-y-3.5 max-h-[54vh] lg:max-h-[56vh] overflow-y-auto pr-1">
            {sectionGroups.map((group) => (
              <div key={group.key} data-part-group={group.key}>
                <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-600 mb-1.5">
                  <span className="truncate">
                    {group.title} ({group.start + 1}–{group.end})
                  </span>
                  <span className="font-mono text-[10px] text-amber-800 bg-amber-50 border border-amber-200/70 px-1.5 py-0.5 rounded-sm shrink-0">
                    {formatWeightVi(group.weight)}/câu
                  </span>
                </div>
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
                      cellStyle = 'bg-[#1D4ED8] border-[#1D4ED8] text-white font-bold shadow-xs';
                    } else if (isFlagged) {
                      cellStyle = 'bg-amber-50 border-amber-400 text-amber-900 font-bold';
                    } else if (isAnswered) {
                      cellStyle = 'bg-emerald-50 border-emerald-400 text-emerald-900 font-semibold';
                    }

                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => handleJumpToIndex(q.index)}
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
              Xác nhận nộp bài thi thử bậc {level}?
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
              câu chưa trả lời). Hệ thống sẽ chấm điểm thang 10 theo ma trận chuẩn bậc {level} ({examSpec.partCount} Part) và hiển thị bảng thống kê theo từng Part &amp; 5 kỹ năng.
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
                className="btn-3d btn-3d-blue min-h-[42px] px-5 py-2 rounded-xl text-white text-sm font-bold cursor-pointer"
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
