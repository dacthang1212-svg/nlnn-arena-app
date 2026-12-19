import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Flame,
  Heart,
  ShieldAlert,
  Sparkles,
  Swords,
  Volume2,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  AttemptRecord,
  COGNITIVE_LABELS,
  CognitiveFilter,
  ExamLevel,
  McqQuestion,
} from '../../types/game';
import {
  buildBossFloatingPopups,
  isComboFireActive,
} from '../../game/animations';
import { formatPromptForSpeech, shuffleArray } from '../../game/engine';
import { resolveBlankSlotValues, splitPromptByBlanks } from '../../game/blankRenderer';
import {
  BOSS_COMBO_HEAL_AMOUNT,
  BOSS_COMBO_HEAL_STEP,
  BOSS_COUNTER_DAMAGE,
  BOSS_CRIT_DAMAGE,
  BOSS_NORMAL_DAMAGE,
  BOSS_TURN_TIME_SEC,
  BossBattleState,
  BossTurnResolution,
  createInitialBossState,
  getBossIdentity,
  isCriticalHitWindow,
  resolveBossTurn,
} from '../../game/bossEngine';
import { getAvatarInitials } from '../../game/profile';
import {
  playBossCounterSfx,
  playClickSfx,
  playCriticalHitSfx,
  playHealSkillSfx,
  playSwordHitSfx,
  speakEnglish,
  stopSpeech,
} from '../../game/sound';
import { FloatingPopupLayer } from '../FloatingPopupLayer';
import { GameHud } from '../GameHud';

interface BossBattleGameProps {
  questions: McqQuestion[];
  level: ExamLevel;
  cognitiveFilter: CognitiveFilter;
  studentName: string;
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

const OPTION_KEYS = ['A', 'B', 'C', 'D'] as const;

interface TurnFeedbackState {
  resolution: BossTurnResolution;
  chosenIndex: number | null;
  question: McqQuestion;
  effectKey: number;
}

function BossCrestSvg({ level }: { level: ExamLevel }) {
  const isA2 = level === 'A2';
  return (
    <div
      className={`w-10 h-10 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl border flex items-center justify-center shrink-0 ${
        isA2
          ? 'bg-indigo-50 border-indigo-200'
          : 'bg-rose-50 border-rose-200'
      }`}
    >
      <svg viewBox="0 0 36 36" className="w-6 h-6 sm:w-8 sm:h-8" aria-hidden="true">
        <path
          d="M18 4L30 9V17.5C30 24.4 24.9 29.8 18 32.5C11.1 29.8 6 24.4 6 17.5V9L18 4Z"
          fill={isA2 ? '#E0E7FF' : '#FFE4E6'}
          stroke={isA2 ? '#4338CA' : '#BE123C'}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M12.5 14L15 18L18 13L21 18L23.5 14V22H12.5V14Z"
          fill={isA2 ? '#4338CA' : '#E11D48'}
        />
      </svg>
    </div>
  );
}

export const BossBattleGame: React.FC<BossBattleGameProps> = ({
  questions,
  level,
  studentName,
  paused,
  muted,
  onToggleMute,
  onPause,
  onFinish,
}) => {
  const bossIdentity = useMemo(() => getBossIdentity(level), [level]);
  const studentInitials = useMemo(() => getAvatarInitials(studentName), [studentName]);

  const [deck, setDeck] = useState<McqQuestion[]>(() => shuffleArray(questions));
  const [deckIndex, setDeckIndex] = useState(0);
  const [battle, setBattle] = useState<BossBattleState>(() => createInitialBossState(level));
  const [timeLeft, setTimeLeft] = useState<number>(BOSS_TURN_TIME_SEC);
  const [feedback, setFeedback] = useState<TurnFeedbackState | null>(null);
  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  const [effectTick, setEffectTick] = useState(0);

  const startedAtRef = useRef<number>(Date.now());
  const finishedRef = useRef<boolean>(false);
  const attemptsRef = useRef<AttemptRecord[]>([]);
  const battleRef = useRef<BossBattleState>(battle);

  useEffect(() => {
    attemptsRef.current = attempts;
  }, [attempts]);

  useEffect(() => {
    battleRef.current = battle;
  }, [battle]);

  useEffect(() => {
    return () => stopSpeech();
  }, []);

  const currentQuestion = deck[deckIndex];

  const finishBattle = useCallback(
    (reason: 'finished' | 'lives', finalState: BossBattleState, finalAttempts: AttemptRecord[]) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      stopSpeech();
      onFinish({
        score: finalState.score,
        bestCombo: finalState.bestCombo,
        attempts: finalAttempts,
        durationSec: Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000)),
        completedReason: reason,
      });
    },
    [onFinish]
  );

  const handleResolveTurn = useCallback(
    (chosenIndex: number | null, isTimeout: boolean) => {
      if (!currentQuestion || feedback !== null || finishedRef.current) return;

      const isCorrect = !isTimeout && chosenIndex === currentQuestion.answerIndex;
      const resolution = resolveBossTurn(battleRef.current, {
        isCorrect,
        timeLeftSec: isTimeout ? 0 : timeLeft,
        isTimeout,
      });

      const nextRecord: AttemptRecord = {
        id: currentQuestion.id,
        cognitive: currentQuestion.cognitive,
        isCorrect,
        questionText: currentQuestion.prompt,
        userAnswer:
          isTimeout || chosenIndex === null
            ? '(Hết giờ — Boss phản công)'
            : currentQuestion.options[chosenIndex],
        correctAnswer: currentQuestion.options[currentQuestion.answerIndex],
        spokenSentence: currentQuestion.fullSentence,
        explanationVi: currentQuestion.explanationVi,
        partLabel: 'Part III · Đấu trí với Boss',
      };

      const nextAttempts = [...attemptsRef.current, nextRecord];
      attemptsRef.current = nextAttempts;
      setAttempts(nextAttempts);

      battleRef.current = resolution.nextState;
      setBattle(resolution.nextState);
      setEffectTick((prev) => prev + 1);
      setFeedback({
        resolution,
        chosenIndex,
        question: currentQuestion,
        effectKey: effectTick + 1,
      });

      // Synthesized Web Audio combat SFX
      if (resolution.outcome === 'crit') {
        playCriticalHitSfx(muted);
      } else if (resolution.outcome === 'hit') {
        playSwordHitSfx(muted, resolution.nextState.combo);
      } else {
        playBossCounterSfx(muted);
      }

      if (resolution.healSkillTriggered) {
        playHealSkillSfx(muted);
      }
    },
    [currentQuestion, effectTick, feedback, muted, timeLeft]
  );

  const handleNextTurn = useCallback(() => {
    if (!feedback || finishedRef.current) return;
    stopSpeech();
    playClickSfx(muted);

    if (feedback.resolution.matchResult === 'victory') {
      finishBattle('finished', battleRef.current, attemptsRef.current);
      return;
    }
    if (feedback.resolution.matchResult === 'defeat') {
      finishBattle('lives', battleRef.current, attemptsRef.current);
      return;
    }

    const nextIdx = deckIndex + 1;
    if (nextIdx >= deck.length) {
      // Loop freshly shuffled questions if pool exhausted before HP hits 0
      setDeck(shuffleArray(questions));
      setDeckIndex(0);
    } else {
      setDeckIndex(nextIdx);
    }

    setFeedback(null);
    setTimeLeft(BOSS_TURN_TIME_SEC);
  }, [deck.length, deckIndex, feedback, finishBattle, muted, questions]);

  // 15-second turn countdown timer (pauses cleanly when paused or reviewing feedback)
  useEffect(() => {
    if (paused || feedback !== null || !currentQuestion) return;

    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        const next = Math.max(0, +(prev - 0.1).toFixed(1));
        if (next <= 0) {
          window.clearInterval(timer);
          handleResolveTurn(null, true);
          return 0;
        }
        return next;
      });
    }, 100);

    return () => window.clearInterval(timer);
  }, [currentQuestion, feedback, handleResolveTurn, paused]);

  const handleSpeakCurrent = useCallback(() => {
    if (!currentQuestion) return;
    const text = feedback
      ? currentQuestion.fullSentence
      : formatPromptForSpeech(currentQuestion.prompt);
    speakEnglish(text, muted, true);
  }, [currentQuestion, feedback, muted]);

  // Keyboard shortcuts: A/B/C/D or 1-4 to strike, M to pronounce, Enter/Space to advance
  useEffect(() => {
    if (paused) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (key === 'm') {
        e.preventDefault();
        handleSpeakCurrent();
        return;
      }

      if (feedback) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleNextTurn();
        }
        return;
      }

      const keyMap: Record<string, number> = {
        a: 0,
        b: 1,
        c: 2,
        d: 3,
        '1': 0,
        '2': 1,
        '3': 2,
        '4': 3,
      };
      if (key in keyMap) {
        e.preventDefault();
        handleResolveTurn(keyMap[key], false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [feedback, handleNextTurn, handleResolveTurn, handleSpeakCurrent, paused]);

  if (!currentQuestion) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center max-w-md space-y-4">
          <h2 className="font-display text-xl font-bold text-slate-900">
            Không có câu hỏi phù hợp bộ lọc
          </h2>
          <p className="text-sm text-slate-600">
            Hãy đổi mức độ nhận thức sang “Tất cả” để khiêu chiến Boss Ngữ pháp.
          </p>
          <button
            type="button"
            onClick={onPause}
            className="px-5 py-2.5 rounded-xl bg-[#1D4ED8] text-white font-semibold text-sm cursor-pointer"
          >
            Quay lại
          </button>
        </div>
      </div>
    );
  }

  const studentHpPct = Math.round((battle.studentHp / battle.studentMaxHp) * 100);
  const bossHpPct = Math.round((battle.bossHp / battle.bossMaxHp) * 100);
  const timerPct = Math.max(0, Math.min(100, (timeLeft / BOSS_TURN_TIME_SEC) * 100));
  const inCritWindow = isCriticalHitWindow(timeLeft);
  const isUrgent = timeLeft <= 4 && feedback === null;

  const studentBarColor =
    studentHpPct > 50
      ? 'bg-emerald-600'
      : studentHpPct > 25
      ? 'bg-amber-500'
      : 'bg-red-600';

  const comboChargeFilled =
    feedback?.resolution.healSkillTriggered
      ? BOSS_COMBO_HEAL_STEP
      : battle.combo % BOSS_COMBO_HEAL_STEP;

  const isArenaCritShake = feedback?.resolution.outcome === 'crit';
  const isBossHit =
    feedback?.resolution.outcome === 'crit' || feedback?.resolution.outcome === 'hit';
  const isStudentHit =
    feedback?.resolution.outcome === 'counter' || feedback?.resolution.outcome === 'timeout';

  const floatingPopups = useMemo(
    () =>
      feedback
        ? buildBossFloatingPopups(feedback.resolution, feedback.effectKey)
        : { bossPopups: [], studentPopups: [], cardPopups: [] },
    [feedback]
  );

  const comboFireOn = isComboFireActive(battle.combo);

  const promptParts = splitPromptByBlanks(currentQuestion.prompt);
  const blankCount = Math.max(0, promptParts.length - 1);
  const blankSlotValues = feedback
    ? resolveBlankSlotValues(currentQuestion.options[currentQuestion.answerIndex], blankCount)
    : resolveBlankSlotValues(null, blankCount);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <GameHud
        modeTitle="01. Đấu trí với Boss"
        level={level}
        score={battle.score}
        combo={battle.combo}
        progressText={`Lượt ${battle.turnCount + (feedback ? 0 : 1)}`}
        muted={muted}
        onToggleMute={onToggleMute}
        onPause={onPause}
      />

      <main className="flex-1 w-full max-w-5xl mx-auto px-3 sm:px-6 py-4 sm:py-6 flex flex-col gap-4 sm:gap-5">
        {/* 1v1 Dual HP & Combo Energy Arena Card */}
        <section
          key={isArenaCritShake ? `arena-crit-${effectTick}` : 'arena-steady'}
          data-testid="boss-battle-arena"
          className={`bg-white border rounded-2xl p-3.5 sm:p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition-colors ${
            isArenaCritShake
              ? 'border-amber-400 animate-crit-shake ring-2 ring-amber-200/70'
              : isStudentHit
              ? 'border-red-300'
              : 'border-slate-200/90'
          }`}
          aria-label="Sàn đấu 1v1 giữa Sinh viên và Boss Ngữ pháp"
        >
          <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-2.5 sm:gap-4">
            {/* LEFT FIGHTER: STUDENT */}
            <div
              key={isStudentHit ? `student-hit-${effectTick}` : 'student-steady'}
              className={`relative rounded-xl border p-2.5 sm:p-3.5 transition-colors ${
                isStudentHit
                  ? 'bg-red-50/70 border-red-300 animate-shake'
                  : feedback?.resolution.healSkillTriggered
                  ? 'bg-emerald-50/70 border-emerald-300'
                  : 'bg-slate-50/70 border-slate-200/80'
              }`}
              data-testid="student-fighter-card"
            >
              {/* Floating damage or heal popups */}
              <FloatingPopupLayer items={floatingPopups.studentPopups} />

              <div className="flex items-center gap-3">
                <div className="w-10 h-10 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl bg-[#1D4ED8] text-white font-display font-extrabold text-sm sm:text-lg flex items-center justify-center shrink-0">
                  {studentInitials}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]">
                      Sinh viên
                    </span>
                    <span
                      className="font-mono text-xs sm:text-sm font-extrabold text-slate-900 tabular-nums"
                      data-testid="student-hp-text"
                    >
                      {battle.studentHp}/{battle.studentMaxHp} HP
                    </span>
                  </div>
                  <div className="font-display font-bold text-sm sm:text-base text-slate-900 truncate mt-0.5">
                    {studentName}
                  </div>
                  <div
                    className="mt-2 h-2.5 w-full rounded-full bg-slate-200 overflow-hidden"
                    role="progressbar"
                    aria-label="Thanh máu HP của sinh viên"
                    aria-valuenow={battle.studentHp}
                    aria-valuemin={0}
                    aria-valuemax={battle.studentMaxHp}
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${studentBarColor}`}
                      style={{ width: `${studentHpPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* CENTER: VS + 15s TURN TIMER */}
            <div className="flex md:flex-col items-center justify-between md:justify-center gap-2.5 px-2 py-1 md:min-w-[144px]">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                <Swords className="w-4 h-4 text-[#1D4ED8]" />
                <span>1v1 Duel</span>
              </div>

              <div
                className={`font-mono text-2xl sm:text-3xl font-extrabold tabular-nums leading-none ${
                  feedback !== null
                    ? 'text-slate-400'
                    : isUrgent
                    ? 'text-red-600'
                    : inCritWindow
                    ? 'text-amber-600'
                    : 'text-slate-900'
                }`}
                data-testid="boss-turn-timer"
              >
                {Math.ceil(timeLeft)}s
              </div>

              <div className="w-32 sm:w-36 md:w-full">
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-100 ${
                      isUrgent
                        ? 'bg-red-600'
                        : inCritWindow
                        ? 'bg-amber-500'
                        : 'bg-[#1D4ED8]'
                    }`}
                    style={{ width: `${timerPct}%` }}
                  />
                </div>
                <div className="text-[11px] font-semibold text-center mt-1 whitespace-nowrap">
                  {feedback !== null ? (
                    <span className="text-slate-500">Đã chốt lượt</span>
                  ) : inCritWindow ? (
                    <span className="text-amber-700 inline-flex items-center gap-1">
                      <Zap className="w-3 h-3 text-amber-500" />
                      Chí mạng (-{BOSS_CRIT_DAMAGE} HP)
                    </span>
                  ) : (
                    <span className="text-slate-600">Đòn thường (-{BOSS_NORMAL_DAMAGE} HP)</span>
                  )}
                </div>
              </div>
            </div>

            {/* RIGHT FIGHTER: BOSS */}
            <div
              key={isBossHit ? `boss-hit-${effectTick}` : 'boss-steady'}
              className={`relative rounded-xl border p-2.5 sm:p-3.5 transition-colors ${
                feedback?.resolution.outcome === 'crit'
                  ? 'bg-amber-50/80 border-amber-400 animate-crit-shake'
                  : feedback?.resolution.outcome === 'hit'
                  ? 'bg-rose-50/70 border-rose-300 animate-shake'
                  : 'bg-slate-50/70 border-slate-200/80'
              }`}
              data-testid="boss-fighter-card"
            >
              {/* Floating damage dealt to Boss */}
              <FloatingPopupLayer items={floatingPopups.bossPopups} />

              <div className="flex items-center gap-3">
                <BossCrestSvg level={level} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
                      {bossIdentity.badgeText}
                    </span>
                    <span
                      className="font-mono text-xs sm:text-sm font-extrabold text-slate-900 tabular-nums"
                      data-testid="boss-hp-text"
                    >
                      {battle.bossHp}/{battle.bossMaxHp} HP
                    </span>
                  </div>
                  <div className="font-display font-bold text-sm sm:text-base text-slate-900 truncate mt-0.5">
                    {bossIdentity.name}
                  </div>
                  <div
                    className="mt-2 h-2.5 w-full rounded-full bg-slate-200 overflow-hidden"
                    role="progressbar"
                    aria-label="Thanh máu HP của Boss Ngữ pháp"
                    aria-valuenow={battle.bossHp}
                    aria-valuemin={0}
                    aria-valuemax={battle.bossMaxHp}
                  >
                    <div
                      className="h-full rounded-full bg-rose-600 transition-all duration-300"
                      style={{ width: `${bossHpPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Combo Energy Bar Strip */}
          <div
            className="mt-4 pt-3.5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
            data-testid="boss-combo-bar"
          >
            <div className="flex items-center gap-3 flex-wrap">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>Năng lượng Combo</span>
              </div>

              <div
                className="flex items-center gap-1.5"
                aria-label={`Tích lũy năng lượng Combo ${comboChargeFilled} trên ${BOSS_COMBO_HEAL_STEP}`}
              >
                {Array.from({ length: BOSS_COMBO_HEAL_STEP }).map((_, idx) => {
                  const filled = idx < comboChargeFilled;
                  return (
                    <span
                      key={idx}
                      className={`h-2.5 w-10 sm:w-12 rounded-full transition-all duration-200 ${
                        filled
                          ? feedback?.resolution.healSkillTriggered
                            ? 'bg-emerald-500'
                            : 'bg-amber-500'
                          : 'bg-slate-200'
                      }`}
                    />
                  );
                })}
              </div>

              <span className="text-xs text-slate-500 font-medium inline-flex items-center gap-1">
                <Heart className="w-3.5 h-3.5 text-emerald-600" />
                Combo x3 → Hồi +{BOSS_COMBO_HEAL_AMOUNT} HP
              </span>
            </div>

            <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-slate-600">
              <span
                data-testid="boss-combo-fire-badge"
                data-fire-aura={comboFireOn ? 'true' : 'false'}
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full transition-all ${
                  comboFireOn
                    ? 'combo-fire-aura bg-gradient-to-r from-amber-50 to-orange-100 border border-amber-400 text-orange-800 font-extrabold'
                    : ''
                }`}
              >
                {comboFireOn && (
                  <Flame className="w-3.5 h-3.5 text-orange-500 fill-amber-400 shrink-0" aria-hidden="true" />
                )}
                <span>Chuỗi:</span>
                <strong className={comboFireOn ? 'text-orange-700' : 'text-slate-900'}>
                  x{battle.combo}
                </strong>
              </span>
              <span aria-hidden="true" className="text-slate-300">|</span>
              <span>
                Chí mạng: <strong className="text-amber-700">{battle.critCount}</strong>
              </span>
            </div>
          </div>
        </section>

        {/* Question & 4 Answer Cards */}
        <section
          key={`boss-q-frame-${feedback ? feedback.effectKey : 'idle'}`}
          data-feedback-flash={isStudentHit ? 'error' : isBossHit ? 'success' : 'idle'}
          className={`relative bg-white border-2 rounded-2xl p-5 sm:p-7 shadow-[0_1px_3px_rgba(15,23,42,0.04)] flex flex-col gap-5 transition-colors ${
            isStudentHit
              ? 'border-red-400 animate-card-shake-error'
              : isBossHit
              ? 'border-emerald-400 animate-card-flash-success'
              : 'border-slate-200/90'
          }`}
          data-testid="boss-question-card"
        >
          <FloatingPopupLayer items={floatingPopups.cardPopups} />
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-medium">
              <span className="font-bold text-[#1D4ED8]">
                Part III · {COGNITIVE_LABELS[currentQuestion.cognitive]}
              </span>
              <span aria-hidden="true">·</span>
              <span>{currentQuestion.topic}</span>
            </div>

            <button
              type="button"
              onClick={handleSpeakCurrent}
              aria-label="Nghe phát âm tiếng Anh câu hỏi này"
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-blue-200 bg-blue-50/70 hover:bg-blue-100/80 text-[#1D4ED8] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Volume2 className="w-4 h-4" />
              <span>Nghe phát âm (M)</span>
            </button>
          </div>

          <h2
            className="font-display text-lg sm:text-2xl font-bold text-slate-900 leading-snug break-words"
            data-testid="boss-question-prompt"
          >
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
                          feedback &&
                          (feedback.resolution.outcome === 'crit' ||
                            feedback.resolution.outcome === 'hit')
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

          {/* 2x2 Answer Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" data-testid="boss-options-grid">
            {currentQuestion.options.map((opt, idx) => {
              const isCorrectOption = idx === currentQuestion.answerIndex;
              const isChosen = feedback?.chosenIndex === idx;

              let buttonStyle =
                'bg-slate-50/80 border-slate-200 hover:border-[#1D4ED8] hover:bg-blue-50/50 text-slate-900';
              let badgeStyle = 'bg-white border-slate-200 text-slate-700';

              if (feedback) {
                if (isCorrectOption) {
                  buttonStyle = 'bg-emerald-50 border-emerald-500 text-emerald-950 ring-1 ring-emerald-400/50';
                  badgeStyle = 'bg-emerald-600 border-emerald-600 text-white';
                } else if (isChosen && !isCorrectOption) {
                  buttonStyle = 'bg-red-50 border-red-400 text-red-950';
                  badgeStyle = 'bg-red-600 border-red-600 text-white';
                } else {
                  buttonStyle = 'bg-slate-50/50 border-slate-200/70 text-slate-400';
                  badgeStyle = 'bg-slate-100 border-slate-200 text-slate-400';
                }
              }

              return (
                <button
                  key={`${currentQuestion.id}-${idx}`}
                  type="button"
                  disabled={feedback !== null}
                  onClick={() => handleResolveTurn(idx, false)}
                  data-option-index={idx}
                  data-correct={isCorrectOption ? 'true' : 'false'}
                  className={`min-h-[56px] w-full text-left px-4 py-3.5 rounded-xl border-2 transition-all flex items-center gap-3 cursor-pointer disabled:cursor-default ${buttonStyle}`}
                >
                  <span
                    className={`w-8 h-8 rounded-lg border font-mono text-xs font-extrabold flex items-center justify-center shrink-0 ${badgeStyle}`}
                  >
                    {OPTION_KEYS[idx]}
                  </span>
                  <span className="font-semibold text-sm sm:text-base leading-snug flex-1">
                    {opt}
                  </span>
                  {feedback && isCorrectOption && (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  )}
                  {feedback && isChosen && !isCorrectOption && (
                    <XCircle className="w-5 h-5 text-red-600 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Combat Turn Resolution & Explanation (NEVER auto-advances) */}
          {feedback && (
            <div
              data-testid="boss-turn-feedback"
              className={`animate-pop-in rounded-2xl border p-4 sm:p-5 space-y-3 ${
                feedback.resolution.outcome === 'crit'
                  ? 'bg-amber-50/80 border-amber-300'
                  : feedback.resolution.outcome === 'hit'
                  ? 'bg-emerald-50/75 border-emerald-300'
                  : 'bg-red-50/75 border-red-300'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {feedback.resolution.outcome === 'crit' ? (
                    <span className="inline-flex items-center gap-1.5 font-display font-extrabold text-sm sm:text-base text-amber-900">
                      <Zap className="w-4 h-4 text-amber-600 fill-amber-500/30" />
                      ĐÒN CHÍ MẠNG (Critical Hit!) · -{feedback.resolution.damageToBoss} HP lên Boss
                    </span>
                  ) : feedback.resolution.outcome === 'hit' ? (
                    <span className="inline-flex items-center gap-1.5 font-display font-extrabold text-sm sm:text-base text-emerald-900">
                      <Swords className="w-4 h-4 text-emerald-600" />
                      Tấn công chính xác! · -{feedback.resolution.damageToBoss} HP lên Boss
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 font-display font-extrabold text-sm sm:text-base text-red-900">
                      <ShieldAlert className="w-4 h-4 text-red-600" />
                      {feedback.resolution.outcome === 'timeout'
                        ? `Hết 15 giây! Boss phản công -${feedback.resolution.damageToStudent} HP`
                        : `Sai đáp án! Boss phản công -${feedback.resolution.damageToStudent} HP`}
                    </span>
                  )}

                  {feedback.resolution.pointsEarned > 0 && (
                    <span className="font-mono text-xs font-bold text-slate-700 bg-white/80 border border-slate-200 px-2 py-0.5 rounded-md tabular-nums">
                      +{feedback.resolution.pointsEarned} điểm
                    </span>
                  )}
                </div>

                {feedback.resolution.healSkillTriggered && (
                  <span
                    data-testid="combo-heal-banner"
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold self-start sm:self-auto"
                  >
                    <Heart className="w-3.5 h-3.5 fill-white" />
                    {feedback.resolution.healedHp > 0
                      ? `Combo x${battle.combo} · Hồi phục +${feedback.resolution.healedHp} HP!`
                      : `Combo x${battle.combo} · HP đã đầy 100/100!`}
                  </span>
                )}
              </div>

              {feedback.resolution.matchResult === 'victory' && (
                <div className="rounded-xl bg-white/90 border border-emerald-300 px-3.5 py-2.5 text-sm font-bold text-emerald-900">
                  Chiến thắng! Bạn đã hạ gục {bossIdentity.name} (+{feedback.resolution.victoryBonus} điểm thưởng kết liễu).
                </div>
              )}

              {feedback.resolution.matchResult === 'defeat' && (
                <div className="rounded-xl bg-white/90 border border-red-300 px-3.5 py-2.5 text-sm font-bold text-red-900">
                  HP của bạn đã về 0 — xem lại giải thích câu này rồi kiểm tra tổng kết lỗi sai nhé!
                </div>
              )}

              <div className="text-xs sm:text-sm text-slate-700 leading-relaxed space-y-1">
                <div>
                  <span className="font-bold text-slate-900">Câu hoàn chỉnh:</span>{' '}
                  <span className="font-semibold text-slate-900">
                    {feedback.question.fullSentence}
                  </span>
                </div>
                <div>
                  <span className="font-bold text-slate-900">Giải thích:</span>{' '}
                  {feedback.question.explanationVi}
                </div>
              </div>

              <div className="pt-1 flex flex-wrap items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => speakEnglish(feedback.question.fullSentence, muted, true)}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Volume2 className="w-4 h-4 text-[#1D4ED8]" />
                  <span>Nghe câu chuẩn</span>
                </button>

                <button
                  type="button"
                  data-testid="boss-next-turn-btn"
                  onClick={handleNextTurn}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-blue-800 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <span>
                    {feedback.resolution.matchResult === 'victory'
                      ? 'Nhận chiến thắng'
                      : feedback.resolution.matchResult === 'defeat'
                      ? 'Xem tổng kết trận đấu'
                      : 'Lượt tiếp theo'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Compact Combat Guide Strip */}
        <footer className="text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>
              <strong className="text-amber-700">≤5 giây:</strong> Chí mạng -{BOSS_CRIT_DAMAGE} HP
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="text-slate-700">6–15 giây:</strong> Đòn thường -{BOSS_NORMAL_DAMAGE} HP
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="text-emerald-700">Combo x3:</strong> Hồi +{BOSS_COMBO_HEAL_AMOUNT} HP
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="text-red-700">Sai / Hết giờ:</strong> Boss phản công -{BOSS_COUNTER_DAMAGE} HP
            </span>
          </div>
          <div className="font-mono text-[11px] text-slate-400">
            Phím tắt: A/B/C/D · M nghe · Enter tiếp tục
          </div>
        </footer>
      </main>
    </div>
  );
};
