import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpenText,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Flag,
  ListChecks,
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
  MockSkillBreakdown,
  MockSkillKey,
  QuestionBank,
} from '../../types/game';
import { createScrambledTiles, WordTile } from '../../game/engine';
import { resolveBlankSlotValues, splitPromptByBlanks } from '../../game/blankRenderer';
import {
  FIVE_SKILL_TIME_GUIDE,
  generateMockExamPaper,
  gradeMockExam,
  MAX_LISTENING_PLAYS,
  MOCK_EXAM_SPECS,
  MockExamAnswer,
  MockExamQuestion,
} from '../../game/modesEngine';
import {
  advanceListeningSegmentOnEnd,
  createInitialListeningState,
  estimateSegmentDurationMs,
  isSharedListeningPassage,
  ListeningPlaybackRate,
  ListeningPlayerState,
  setListeningRate,
  splitListeningScript,
  stepListeningSegment,
  stopListeningPlayback,
  toggleListeningPlayPause,
} from '../../game/listeningPlayer';
import {
  playClickSfx,
  playVictorySfx,
  speakEnglish,
  speakEnglishSegment,
  stopSpeech,
} from '../../game/sound';
import { SignBoardCard } from '../SignBoardCard';
import { ListeningControlBar, MockListeningGroupedView } from './MockListeningPanel';
import { MockSignsPanel } from './MockSignsPanel';
import { MockReading4Panel } from './MockReading4Panel';
import { MockCommunicationPanel } from './MockCommunicationPanel';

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

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E'] as const;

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

  // Part I Listening structure: detect shared 1-passage audio vs independent per-question audio
  const part1Questions = useMemo(
    () => paper.filter((q) => q.kind === 'listening'),
    [paper]
  );

  // Part II Reading 1 - Signs / Notices matching (Câu 6–10 on both A1 and A2)
  const part2Questions = useMemo(
    () => paper.filter((q) => q.kind === 'signs'),
    [paper]
  );

  // Part V Reading 4 questions (Câu 36–40 on A1, Câu 46–50 on A2)
  const part5Questions = useMemo(
    () => paper.filter((q) => q.kind === 'reading4'),
    [paper]
  );

  const hasSharedListening = useMemo(
    () => isSharedListeningPassage(part1Questions),
    [part1Questions]
  );

  // Pre-split audio scripts into sentence segments keyed by audioKey ('shared-part1' or question id)
  const listeningSegmentsMap = useMemo(() => {
    const map: Record<string, string[]> = {};
    if (hasSharedListening && part1Questions[0]) {
      const script = part1Questions[0].audioScript ?? part1Questions[0].spokenPrompt;
      map['shared-part1'] = splitListeningScript(script);
    } else {
      for (const q of part1Questions) {
        const script = q.audioScript ?? q.spokenPrompt;
        map[q.id] = splitListeningScript(script);
      }
    }
    return map;
  }, [hasSharedListening, part1Questions]);

  const initialListeningStates = useMemo(() => {
    const map: Record<string, ListeningPlayerState> = {};
    for (const [audioKey, segments] of Object.entries(listeningSegmentsMap)) {
      map[audioKey] = createInitialListeningState(segments.length, MAX_LISTENING_PLAYS);
    }
    return map;
  }, [listeningSegmentsMap]);

  const [currentIdx, setCurrentIdx] = useState(0);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [answers, setAnswers] = useState<Record<string, MockExamAnswer>>({});
  const [scrambleTileSelections, setScrambleTileSelections] = useState<Record<string, WordTile[]>>(
    {}
  );
  const [flaggedIds, setFlaggedIds] = useState<Record<string, boolean>>({});
  const [listeningStates, setListeningStates] = useState<Record<string, ListeningPlayerState>>(
    () => initialListeningStates
  );
  const [timeLeftSec, setTimeLeftSec] = useState(examSpec.durationSec);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const startedAtRef = useRef<number>(Date.now());
  const timeLeftRef = useRef<number>(examSpec.durationSec);
  const answersRef = useRef<Record<string, MockExamAnswer>>({});
  const finishedRef = useRef(false);
  const listeningStatesRef = useRef<Record<string, ListeningPlayerState>>(listeningStates);
  const playTokenRef = useRef(0);
  const segmentFallbackTimerRef = useRef<number | null>(null);
  const startGuardTimerRef = useRef<number | null>(null);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    listeningStatesRef.current = listeningStates;
  }, [listeningStates]);

  // Reset listening states cleanly if paper changes
  useEffect(() => {
    listeningStatesRef.current = initialListeningStates;
    setListeningStates(initialListeningStates);
  }, [initialListeningStates]);

  const clearAudioTimers = useCallback(() => {
    if (segmentFallbackTimerRef.current !== null) {
      window.clearTimeout(segmentFallbackTimerRef.current);
      segmentFallbackTimerRef.current = null;
    }
    if (startGuardTimerRef.current !== null) {
      window.clearTimeout(startGuardTimerRef.current);
      startGuardTimerRef.current = null;
    }
  }, []);

  const stopListeningAudio = useCallback(() => {
    playTokenRef.current += 1;
    clearAudioTimers();
    stopSpeech();

    const prevMap = listeningStatesRef.current;
    let changed = false;
    const nextMap: Record<string, ListeningPlayerState> = {};
    for (const [key, st] of Object.entries(prevMap)) {
      const stopped = stopListeningPlayback(st);
      if (stopped !== st) changed = true;
      nextMap[key] = stopped;
    }
    if (changed) {
      listeningStatesRef.current = nextMap;
      setListeningStates(nextMap);
    }
  }, [clearAudioTimers]);

  useEffect(() => {
    if (paused) {
      stopListeningAudio();
    }
  }, [paused, stopListeningAudio]);

  useEffect(() => {
    return () => {
      playTokenRef.current += 1;
      clearAudioTimers();
      stopSpeech();
    };
  }, [clearAudioTimers]);

  const currentQuestion = paper[currentIdx];

  const getAudioKeyForQuestion = useCallback(
    (q: MockExamQuestion | undefined): string | null => {
      if (!q || q.kind !== 'listening') return null;
      return hasSharedListening ? 'shared-part1' : q.id;
    },
    [hasSharedListening]
  );

  const commitListeningState = useCallback(
    (audioKey: string, nextState: ListeningPlayerState) => {
      const updated = {
        ...listeningStatesRef.current,
        [audioKey]: nextState,
      };
      listeningStatesRef.current = updated;
      setListeningStates(updated);
    },
    []
  );

  const speakListeningSegmentAt = useCallback(
    (audioKey: string, segIdx: number, rate: ListeningPlaybackRate) => {
      const segments = listeningSegmentsMap[audioKey] ?? [];
      if (segments.length === 0 || segIdx < 0 || segIdx >= segments.length) {
        return;
      }

      playTokenRef.current += 1;
      const token = playTokenRef.current;
      clearAudioTimers();

      const handleSegmentCompleted = () => {
        if (playTokenRef.current !== token) return;
        clearAudioTimers();

        const latest = listeningStatesRef.current[audioKey];
        if (!latest || latest.status !== 'playing') return;

        const { nextState, shouldSpeakNext } = advanceListeningSegmentOnEnd(latest);
        commitListeningState(audioKey, nextState);

        if (shouldSpeakNext) {
          speakListeningSegmentAt(audioKey, nextState.currentSegmentIndex, nextState.rate);
        }
      };

      const scheduleFallbackAdvance = () => {
        if (playTokenRef.current !== token) return;
        if (segmentFallbackTimerRef.current !== null) return;
        const durationMs = estimateSegmentDurationMs(segments[segIdx], rate);
        segmentFallbackTimerRef.current = window.setTimeout(() => {
          segmentFallbackTimerRef.current = null;
          handleSegmentCompleted();
        }, durationMs);
      };

      // Guard timer: if headless/restricted browser speechSynthesis never fires onstart/onend
      startGuardTimerRef.current = window.setTimeout(() => {
        startGuardTimerRef.current = null;
        scheduleFallbackAdvance();
      }, 750);

      speakEnglishSegment(segments[segIdx], {
        rate,
        onStart: () => {
          if (playTokenRef.current !== token) return;
          if (startGuardTimerRef.current !== null) {
            window.clearTimeout(startGuardTimerRef.current);
            startGuardTimerRef.current = null;
          }
        },
        onEnd: () => {
          handleSegmentCompleted();
        },
        onError: () => {
          if (playTokenRef.current !== token) return;
          if (startGuardTimerRef.current !== null) {
            window.clearTimeout(startGuardTimerRef.current);
            startGuardTimerRef.current = null;
          }
          scheduleFallbackAdvance();
        },
      });
    },
    [clearAudioTimers, commitListeningState, listeningSegmentsMap]
  );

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

  const handleSelectChoiceForQuestion = useCallback(
    (question: MockExamQuestion, optionIndex: number) => {
      if (question.kind === 'scramble') return;
      const maxOpts = question.options?.length ?? 0;
      if (optionIndex < 0 || optionIndex >= maxOpts) return;
      playClickSfx(muted);
      setAnswers((prev) => ({
        ...prev,
        [question.id]: { kind: 'choice', chosenIndex: optionIndex },
      }));
      // Keep active focus synced on Part I without interrupting audio
      if (question.index !== currentIdx) {
        setCurrentIdx(question.index);
      }
    },
    [currentIdx, muted]
  );

  const handleSelectChoice = useCallback(
    (optionIndex: number) => {
      if (!currentQuestion) return;
      handleSelectChoiceForQuestion(currentQuestion, optionIndex);
    },
    [currentQuestion, handleSelectChoiceForQuestion]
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

  const handleToggleFlagById = useCallback((questionId: string) => {
    setFlaggedIds((prev) => ({
      ...prev,
      [questionId]: !prev[questionId],
    }));
  }, []);

  const handleToggleFlag = () => {
    if (!currentQuestion) return;
    handleToggleFlagById(currentQuestion.id);
  };

  const handleToggleListeningPlayPause = useCallback(() => {
    const audioKey = getAudioKeyForQuestion(currentQuestion);
    if (!audioKey) return;

    const segments = listeningSegmentsMap[audioKey] ?? [];
    const current =
      listeningStatesRef.current[audioKey] ??
      createInitialListeningState(segments.length, MAX_LISTENING_PLAYS);

    const { nextState, action } = toggleListeningPlayPause(current);
    commitListeningState(audioKey, nextState);

    if (action === 'pause') {
      playTokenRef.current += 1;
      clearAudioTimers();
      stopSpeech();
    } else if (action === 'start' || action === 'resume') {
      speakListeningSegmentAt(audioKey, nextState.currentSegmentIndex, nextState.rate);
    }
  }, [
    clearAudioTimers,
    commitListeningState,
    currentQuestion,
    getAudioKeyForQuestion,
    listeningSegmentsMap,
    speakListeningSegmentAt,
  ]);

  const handleStepListeningSegment = useCallback(
    (delta: -1 | 1) => {
      const audioKey = getAudioKeyForQuestion(currentQuestion);
      if (!audioKey) return;

      const segments = listeningSegmentsMap[audioKey] ?? [];
      const current =
        listeningStatesRef.current[audioKey] ??
        createInitialListeningState(segments.length, MAX_LISTENING_PLAYS);

      const { nextState, shouldSpeak } = stepListeningSegment(current, delta);
      if (nextState === current) return;

      commitListeningState(audioKey, nextState);
      if (shouldSpeak) {
        speakListeningSegmentAt(audioKey, nextState.currentSegmentIndex, nextState.rate);
      }
    },
    [
      commitListeningState,
      currentQuestion,
      getAudioKeyForQuestion,
      listeningSegmentsMap,
      speakListeningSegmentAt,
    ]
  );

  const handleChangeListeningRate = useCallback(
    (rate: ListeningPlaybackRate) => {
      const audioKey = getAudioKeyForQuestion(currentQuestion);
      if (!audioKey) return;

      const segments = listeningSegmentsMap[audioKey] ?? [];
      const current =
        listeningStatesRef.current[audioKey] ??
        createInitialListeningState(segments.length, MAX_LISTENING_PLAYS);

      const { nextState, shouldRespeak } = setListeningRate(current, rate);
      if (nextState === current) return;

      commitListeningState(audioKey, nextState);
      if (shouldRespeak) {
        speakListeningSegmentAt(audioKey, nextState.currentSegmentIndex, nextState.rate);
      }
    },
    [
      commitListeningState,
      currentQuestion,
      getAudioKeyForQuestion,
      listeningSegmentsMap,
      speakListeningSegmentAt,
    ]
  );

  const handleSpeakCurrent = useCallback(() => {
    if (!currentQuestion) return;
    if (currentQuestion.kind === 'listening') {
      handleToggleListeningPlayPause();
      return;
    }
    speakEnglish(currentQuestion.spokenPrompt, false, true);
  }, [currentQuestion, handleToggleListeningPlayPause]);

  const handleOpenSubmitConfirm = useCallback(() => {
    stopListeningAudio();
    setConfirmOpen(true);
  }, [stopListeningAudio]);

  const scrollListeningCardIntoView = useCallback((idx: number) => {
    window.requestAnimationFrame(() => {
      const el = document.getElementById(`listening-question-${idx}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  }, []);

  const scrollReading4IntoView = useCallback((idx: number) => {
    window.requestAnimationFrame(() => {
      const card = document.getElementById(`reading4-question-${idx}`);
      if (card) {
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      const blankBtn = document.getElementById(`cloze-blank-btn-${idx}`);
      if (blankBtn) {
        blankBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });
  }, []);

  const scrollCommQuestionIntoView = useCallback((idx: number) => {
    window.requestAnimationFrame(() => {
      const row = document.getElementById(`comm-question-${idx}`);
      if (row) {
        row.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  }, []);

  const scrollSignQuestionIntoView = useCallback((idx: number) => {
    window.requestAnimationFrame(() => {
      const row = document.getElementById(`sign-question-${idx}`);
      if (row) {
        row.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  }, []);

  const handleJumpToIndex = useCallback(
    (targetIdx: number) => {
      const clamped = Math.max(0, Math.min(paper.length - 1, targetIdx));
      const targetQuestion = paper[clamped];
      const stayingInSharedPart1 =
        hasSharedListening &&
        currentQuestion?.kind === 'listening' &&
        targetQuestion?.kind === 'listening';
      const stayingInPart2Signs =
        currentQuestion?.kind === 'signs' && targetQuestion?.kind === 'signs';
      const enteringOrInPart5 = targetQuestion?.kind === 'reading4';
      const stayingInSameCommPart =
        currentQuestion?.kind === 'communication' &&
        targetQuestion?.kind === 'communication' &&
        currentQuestion?.partKey === targetQuestion?.partKey;

      if (!stayingInSharedPart1) {
        stopListeningAudio();
      }
      setCurrentIdx(clamped);

      if (stayingInSharedPart1) {
        scrollListeningCardIntoView(clamped);
      } else if (stayingInPart2Signs) {
        scrollSignQuestionIntoView(clamped);
      } else if (enteringOrInPart5) {
        scrollReading4IntoView(clamped);
      } else if (stayingInSameCommPart) {
        scrollCommQuestionIntoView(clamped);
      }
    },
    [
      currentQuestion?.kind,
      currentQuestion?.partKey,
      hasSharedListening,
      paper,
      scrollCommQuestionIntoView,
      scrollListeningCardIntoView,
      scrollReading4IntoView,
      scrollSignQuestionIntoView,
      stopListeningAudio,
    ]
  );

  const handleFocusPart1Question = useCallback((idx: number) => {
    setCurrentIdx(idx);
  }, []);

  const handleFocusSignQuestion = useCallback((idx: number) => {
    setCurrentIdx(idx);
  }, []);

  const handleFocusCommQuestion = useCallback((idx: number) => {
    setCurrentIdx(idx);
  }, []);

  const handleFocusPart5Question = useCallback((idx: number) => {
    setCurrentIdx(idx);
    window.requestAnimationFrame(() => {
      const blankBtn = document.getElementById(`cloze-blank-btn-${idx}`);
      if (blankBtn) {
        blankBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });
  }, []);

  const handleSelectPart5Blank = useCallback((idx: number) => {
    setCurrentIdx(idx);
  }, []);

  const handleSpeakQuestion = useCallback((question: MockExamQuestion) => {
    speakEnglish(question.spokenPrompt, false, true);
  }, []);

  const handleGoNext = useCallback(() => {
    if (currentIdx + 1 < paper.length) {
      handleJumpToIndex(currentIdx + 1);
    } else {
      handleOpenSubmitConfirm();
    }
  }, [currentIdx, handleJumpToIndex, handleOpenSubmitConfirm, paper.length]);

  const handleGoPrev = useCallback(() => {
    if (currentIdx > 0) {
      handleJumpToIndex(currentIdx - 1);
    }
  }, [currentIdx, handleJumpToIndex]);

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
        else if (key === 'e' || key === '5') handleSelectChoice(4);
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
  const promptParts = splitPromptByBlanks(currentQuestion.prompt);
  const blankCount = Math.max(0, promptParts.length - 1);
  const chosenOptionText =
    chosenOptionIdx !== null && currentQuestion.options
      ? currentQuestion.options[chosenOptionIdx]
      : null;
  const mcqBlankSlotValues = resolveBlankSlotValues(chosenOptionText, blankCount);

  const activeAudioKey = getAudioKeyForQuestion(currentQuestion);
  const activeListeningState = activeAudioKey
    ? listeningStates[activeAudioKey] ??
      createInitialListeningState(
        (listeningSegmentsMap[activeAudioKey] ?? []).length,
        MAX_LISTENING_PLAYS
      )
    : null;
  const isGroupedPart1View = currentQuestion.kind === 'listening' && hasSharedListening;
  const isPart2SignsView =
    currentQuestion.kind === 'signs' &&
    part2Questions.length > 0 &&
    Boolean(part2Questions[0]?.signOptions && part2Questions[0].signOptions.length > 0);
  const isPart5View = currentQuestion.kind === 'reading4' && part5Questions.length > 0;
  const activeCommQuestions =
    currentQuestion.kind === 'communication'
      ? paper.filter((q) => q.kind === 'communication' && q.partKey === currentQuestion.partKey)
      : [];
  const isCommPartView =
    currentQuestion.kind === 'communication' && activeCommQuestions.length > 0;

  const firstPostListeningIndex = part1Questions.length;
  const nextPartShortTitle = paper[firstPostListeningIndex]?.partShortTitle ?? 'Part II · Biển báo';

  const part2FirstIdx = part2Questions[0]?.index ?? 0;
  const part2LastIdx = part2Questions[part2Questions.length - 1]?.index ?? 0;
  const part2PrevIdx = Math.max(0, part2FirstIdx - 1);
  const part2NextIdx = Math.min(paper.length - 1, part2LastIdx + 1);
  const part2PrevLabel = paper[part2PrevIdx]?.partShortTitle ?? 'Part I · Listening';
  const part2NextLabel = paper[part2NextIdx]?.partShortTitle ?? 'Part III · Ngữ pháp – Từ vựng';

  const part5FirstIdx = part5Questions[0]?.index ?? 0;
  const part5LastIdx = part5Questions[part5Questions.length - 1]?.index ?? 0;
  const part5PrevIdx = Math.max(0, part5FirstIdx - 1);
  const part5NextIdx = Math.min(paper.length - 1, part5LastIdx + 1);
  const part5PrevLabel = paper[part5PrevIdx]?.partShortTitle ?? 'Part IV · Reading 3';
  const part5NextLabel = paper[part5NextIdx]?.partShortTitle ?? 'Part VI · Giao tiếp';

  const commFirstIdx = activeCommQuestions[0]?.index ?? 0;
  const commLastIdx = activeCommQuestions[activeCommQuestions.length - 1]?.index ?? 0;
  const commPrevIdx = Math.max(0, commFirstIdx - 1);
  const commNextIdx = Math.min(paper.length - 1, commLastIdx + 1);
  const commPrevLabel = paper[commPrevIdx]?.partShortTitle ?? 'Part trước';
  const commNextLabel = paper[commNextIdx]?.partShortTitle ?? 'Part tiếp theo';

  // Detect active blank number (1..5) for fallback single-card cloze highlighting
  const activeBlankMatch =
    currentQuestion.kind === 'reading4' ? currentQuestion.prompt.match(/\((\d+)\)/) : null;
  const activeBlankNum = activeBlankMatch ? Number(activeBlankMatch[1]) : null;

  return (
    <div
      className="min-h-screen flex flex-col bg-daylight-glass overflow-x-clip"
      data-testid="mock-exam-room"
    >
      {/* Exam Top Bar */}
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-xl border-b border-blue-100/90 px-2.5 sm:px-6 py-2 sm:py-2.5 shadow-[0_6px_20px_-14px_rgba(30,58,138,0.18)]">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onPause}
              aria-label="Tạm dừng bài thi thử"
              className="w-10 h-10 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 flex items-center justify-center shrink-0 cursor-pointer transition-colors shadow-2xs"
            >
              <Pause className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="font-display font-extrabold text-[13.5px] sm:text-base text-slate-900 truncate flex items-center gap-2">
                <span className="sm:hidden">Thi thử Bậc {level}</span>
                <span className="hidden sm:inline">Thi thử chuẩn cấu trúc · Bậc {level}</span>
                <span
                  className={`hidden md:inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono font-bold ${
                    level === 'A1'
                      ? 'bg-blue-50 text-[#1D4ED8] border border-blue-200'
                      : 'bg-amber-50 text-amber-800 border border-amber-200'
                  }`}
                >
                  {examSpec.summaryLine}
                </span>
              </div>
              <div
                className="text-[11px] sm:text-xs text-slate-500 font-mono tabular-nums truncate"
                data-testid="mock-exam-spec-meta"
              >
                <span>
                  Đã làm {answeredCount}/{paper.length}
                </span>
                <span className="hidden sm:inline"> câu · {examSpec.scoringNoteVi}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <div
              className={`px-2.5 sm:px-3 py-1.5 rounded-xl border font-mono font-bold text-xs sm:text-base tabular-nums inline-flex items-center gap-1 sm:gap-1.5 shadow-2xs ${
                isUrgent
                  ? 'bg-red-50 border-red-300 text-red-700 animate-pulse'
                  : isWarning
                  ? 'bg-amber-50 border-amber-300 text-amber-800'
                  : 'bg-white border-blue-200/80 text-slate-900'
              }`}
              data-testid="mock-exam-timer"
            >
              <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-[#1D4ED8]" />
              <span>{formatClock(timeLeftSec)}</span>
            </div>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 flex items-center justify-center shrink-0 cursor-pointer shadow-2xs"
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-slate-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#1D4ED8]" />
              )}
            </button>

            <button
              type="button"
              onClick={handleOpenSubmitConfirm}
              data-testid="mock-exam-submit-open"
              className="btn-3d btn-3d-blue min-h-[38px] sm:min-h-[40px] px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Nộp bài</span>
            </button>
          </div>
        </div>
      </header>

      {/* 5-Skill Recommended Time Allocation Bar (smooth horizontal scroll on mobile, wrapped on desktop) */}
      <div className="w-full max-w-7xl mx-auto px-2.5 sm:px-6 pt-3 sm:pt-4 space-y-2.5">
        <div
          data-testid="mock-skill-time-bar"
          className="bg-white/90 backdrop-blur-md border border-white ring-1 ring-blue-100/90 rounded-2xl px-3 sm:px-3.5 py-2 sm:py-2.5 shadow-[0_8px_20px_-14px_rgba(30,58,138,0.16)] flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2"
        >
          <span className="hidden sm:inline text-[11px] font-bold uppercase tracking-wider text-slate-500 whitespace-nowrap">
            Phân bổ 5 kỹ năng gợi ý:
          </span>
          <div className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0 -mx-0.5 px-0.5 flex-1 sm:justify-end">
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
                  className={`min-h-[36px] px-2.5 py-1.5 rounded-xl text-[11.5px] font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 border ${
                    isActive
                      ? 'bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] border-[#1D4ED8] text-white shadow-[0_4px_12px_-3px_rgba(29,78,216,0.45)]'
                      : 'bg-slate-50/90 border-slate-200/80 text-slate-600 hover:bg-blue-50/70 hover:text-[#1D4ED8] hover:border-blue-200'
                  }`}
                >
                  <span>
                    {skill.label} ({skill.suggestedMinutes}p)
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

        {/* Mobile Collapsible Answer Sheet Drawer (lg:hidden) */}
        <div className="lg:hidden bg-white/95 backdrop-blur-md border border-white ring-1 ring-slate-200/85 rounded-2xl shadow-[0_8px_20px_-14px_rgba(30,58,138,0.14)] overflow-hidden">
          <button
            type="button"
            data-testid="mobile-answer-sheet-toggle"
            aria-expanded={mobileSheetOpen}
            onClick={() => setMobileSheetOpen((prev) => !prev)}
            className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-slate-50/70 transition-colors"
          >
            <div className="flex items-center gap-2 min-w-0">
              <ListChecks className="w-4 h-4 text-[#1D4ED8] shrink-0" />
              <span className="font-display text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                Phiếu trả lời ({paper.length} câu · {examSpec.partCount} Part)
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="font-mono text-xs font-bold text-[#1D4ED8] bg-blue-50 border border-blue-200/70 px-2 py-0.5 rounded-md tabular-nums">
                {answeredCount}/{paper.length}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600">
                <span>{mobileSheetOpen ? 'Thu gọn' : 'Mở nhanh'}</span>
                {mobileSheetOpen ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </span>
            </div>
          </button>

          {mobileSheetOpen && (
            <div
              data-testid="mobile-answer-sheet-panel"
              className="px-3.5 pb-3.5 pt-2 border-t border-slate-100 space-y-3"
            >
              <div className="space-y-3 max-h-[42vh] overflow-y-auto pr-1">
                {sectionGroups.map((group) => (
                  <div key={`mob-${group.key}`} data-part-group={group.key}>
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
                            key={`mob-${q.id}`}
                            type="button"
                            onClick={() => {
                              handleJumpToIndex(q.index);
                              setMobileSheetOpen(false);
                            }}
                            aria-label={`Đi tới câu ${q.index + 1}`}
                            className={`min-h-[38px] rounded-lg border font-mono text-xs tabular-nums flex items-center justify-center cursor-pointer transition-colors ${cellStyle}`}
                          >
                            {q.index + 1}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                <div className="flex items-center gap-3">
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
                  onClick={() => {
                    setMobileSheetOpen(false);
                    handleOpenSubmitConfirm();
                  }}
                  className="min-h-[36px] px-3 py-1 rounded-lg bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Nộp bài</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Main 2-column Exam Workspace (widened cleanly for Part II, Part V & Part VI–VII 2-column splits) */}
      <main
        className={`flex-1 w-full mx-auto px-3 sm:px-6 py-4 grid grid-cols-1 gap-5 items-start ${
          isPart2SignsView || isPart5View || isCommPartView
            ? 'max-w-[1400px] lg:grid-cols-[1fr_290px] xl:grid-cols-[1fr_300px]'
            : 'max-w-7xl lg:grid-cols-[1fr_330px]'
        }`}
      >
        {isGroupedPart1View && activeListeningState ? (
          <MockListeningGroupedView
            questions={part1Questions}
            activeQuestionIndex={currentIdx}
            answers={answers}
            flaggedIds={flaggedIds}
            playerState={activeListeningState}
            nextPartLabel={`${nextPartShortTitle} (Câu ${firstPostListeningIndex + 1})`}
            onFocusQuestion={handleFocusPart1Question}
            onSelectChoice={handleSelectChoiceForQuestion}
            onToggleFlag={handleToggleFlagById}
            onTogglePlayPause={handleToggleListeningPlayPause}
            onPrevSegment={() => handleStepListeningSegment(-1)}
            onNextSegment={() => handleStepListeningSegment(1)}
            onChangeRate={handleChangeListeningRate}
            onProceedToNextPart={() => handleJumpToIndex(firstPostListeningIndex)}
          />
        ) : isPart2SignsView ? (
          <MockSignsPanel
            questions={part2Questions}
            activeQuestionIndex={currentIdx}
            answers={answers}
            flaggedIds={flaggedIds}
            prevPartLabel={`${part2PrevLabel} (Câu ${part2PrevIdx + 1})`}
            nextPartLabel={`${part2NextLabel} (Câu ${part2NextIdx + 1})`}
            onFocusQuestion={handleFocusSignQuestion}
            onSelectChoice={handleSelectChoiceForQuestion}
            onToggleFlag={handleToggleFlagById}
            onSpeakQuestion={handleSpeakQuestion}
            onGoToPrevPart={() => handleJumpToIndex(part2PrevIdx)}
            onGoToNextPart={() => handleJumpToIndex(part2NextIdx)}
          />
        ) : isPart5View ? (
          <MockReading4Panel
            questions={part5Questions}
            activeQuestionIndex={currentIdx}
            answers={answers}
            flaggedIds={flaggedIds}
            prevPartLabel={`${part5PrevLabel} (Câu ${part5PrevIdx + 1})`}
            nextPartLabel={`${part5NextLabel} (Câu ${part5NextIdx + 1})`}
            onFocusQuestion={handleFocusPart5Question}
            onSelectBlank={handleSelectPart5Blank}
            onSelectChoice={handleSelectChoiceForQuestion}
            onToggleFlag={handleToggleFlagById}
            onSpeakQuestion={handleSpeakQuestion}
            onGoToPrevPart={() => handleJumpToIndex(part5PrevIdx)}
            onGoToNextPart={() => handleJumpToIndex(part5NextIdx)}
            onGoPrevSingle={handleGoPrev}
            onGoNextSingle={handleGoNext}
          />
        ) : isCommPartView ? (
          <MockCommunicationPanel
            questions={activeCommQuestions}
            activeQuestionIndex={currentIdx}
            answers={answers}
            flaggedIds={flaggedIds}
            prevPartLabel={`${commPrevLabel} (Câu ${commPrevIdx + 1})`}
            nextPartLabel={`${commNextLabel} (Câu ${commNextIdx + 1})`}
            onFocusQuestion={handleFocusCommQuestion}
            onSelectChoice={handleSelectChoiceForQuestion}
            onToggleFlag={handleToggleFlagById}
            onSpeakQuestion={handleSpeakQuestion}
            onGoToPrevPart={() => handleJumpToIndex(commPrevIdx)}
            onGoToNextPart={() => handleJumpToIndex(commNextIdx)}
          />
        ) : (
        /* Active Question Card (Independent Listening or Parts II–IV, VI–VIII) */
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

          {/* Independent-per-question PART I LISTENING fallback */}
          {currentQuestion.kind === 'listening' && activeListeningState && (
            <ListeningControlBar
              title={currentQuestion.audioTitle ?? `Câu ${currentIdx + 1} · Listening`}
              contextVi={currentQuestion.audioContextVi}
              playerState={activeListeningState}
              sticky={false}
              scopeLabel={`Đoạn nghe riêng cho Câu ${currentIdx + 1} · Tối đa 2 lượt`}
              onTogglePlayPause={handleToggleListeningPlayPause}
              onPrevSegment={() => handleStepListeningSegment(-1)}
              onNextSegment={() => handleStepListeningSegment(1)}
              onChangeRate={handleChangeListeningRate}
            />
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
            <h2
              className="font-display text-lg sm:text-[22px] font-bold text-slate-900 leading-snug text-balance break-words"
              data-testid="mock-exam-prompt"
            >
              {currentQuestion.kind === 'mcq' && blankCount > 0 ? (
                promptParts.map((part, pIdx) => {
                  const slotValue = mcqBlankSlotValues[pIdx] ?? null;
                  return (
                    <React.Fragment key={pIdx}>
                      {part}
                      {pIdx < blankCount && (
                        <span
                          data-testid={`mcq-blank-slot-${pIdx}`}
                          data-blank-slot={pIdx}
                          className="inline-block max-w-full break-words px-2 sm:px-2.5 py-0.5 mx-0.5 sm:mx-1 rounded-md border-b-2 border-blue-500 bg-blue-50 text-blue-800 font-mono text-[15px] sm:text-xl align-baseline leading-snug"
                        >
                          {slotValue ?? '______'}
                        </span>
                      )}
                    </React.Fragment>
                  );
                })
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
        )}

        {/* Right Dynamic Answer Sheet Panel (Desktop sticky sidebar; mobile uses collapsible drawer above) */}
        <aside
          className="hidden lg:block bg-white/95 backdrop-blur-md border border-white ring-1 ring-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-[0_14px_34px_-16px_rgba(30,58,138,0.14)] space-y-4 lg:sticky lg:top-[76px]"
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
            onClick={handleOpenSubmitConfirm}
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
