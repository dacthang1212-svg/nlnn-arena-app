import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, CheckCircle2, Volume2, ZoomIn } from 'lucide-react';
import {
  AttemptRecord,
  COGNITIVE_LABELS,
  CognitiveFilter,
  CommMatchItem,
  ExamLevel,
  MatchSubMode,
  SignMatchItem,
} from '../../types/game';
import {
  calculateMatchPairScore,
  calculateMatchTimeBonus,
  shuffleArray,
} from '../../game/engine';
import { FloatingPopupSpec, isComboFireActive } from '../../game/animations';
import { playClickSfx, playCorrectSfx, playWrongSfx, speakEnglish, stopSpeech } from '../../game/sound';
import { FloatingPopupLayer } from '../FloatingPopupLayer';
import { GameHud } from '../GameHud';
import { SignBoardCard, SignImageLightbox } from '../SignBoardCard';

interface FastMatchGameProps {
  subMode: MatchSubMode;
  signs: SignMatchItem[];
  communication: CommMatchItem[];
  level: ExamLevel;
  cognitiveFilter: CognitiveFilter;
  paused: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onSwitchSubMode: (nextSubMode: MatchSubMode) => void;
  onFinish: (result: {
    score: number;
    bestCombo: number;
    attempts: AttemptRecord[];
    durationSec: number;
    completedReason: 'finished' | 'lives' | 'timeout';
  }) => void;
}

const MATCH_TIME_LIMIT = 45;
const PAIRS_PER_BOARD = 5;

interface UnifiedPair {
  id: string;
  cognitive: 'Nho' | 'Hieu' | 'VanDung';
  leftText: string;
  rightText: string;
  spokenSentence: string;
  explanationVi: string;
  signItem?: SignMatchItem;
}

export const FastMatchGame: React.FC<FastMatchGameProps> = ({
  subMode,
  signs,
  communication,
  level,
  paused,
  muted,
  onToggleMute,
  onPause,
  onSwitchSubMode,
  onFinish,
}) => {
  const unifiedPool: UnifiedPair[] = useMemo(() => {
    if (subMode === 'signs') {
      return shuffleArray(signs).map((s) => ({
        id: s.id,
        cognitive: s.cognitive,
        leftText: `${s.signHeadline} (${s.signSubtext})`,
        rightText: s.meaningEn,
        spokenSentence: s.spokenSentence,
        explanationVi: s.explanationVi,
        signItem: s,
      }));
    }
    return shuffleArray(communication).map((c) => ({
      id: c.id,
      cognitive: c.cognitive,
      leftText: c.prompt,
      rightText: c.response,
      spokenSentence: c.spokenSentence,
      explanationVi: c.explanationVi,
    }));
  }, [subMode, signs, communication]);

  const activePairs = useMemo(() => {
    const normalizeKey = (text: string) =>
      text
        .replace(/\s*\(Đề\s*\d+\)\s*$/i, '')
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase();

    const selected: UnifiedPair[] = [];
    const usedLeft = new Set<string>();
    const usedRight = new Set<string>();

    for (const item of unifiedPool) {
      if (selected.length >= PAIRS_PER_BOARD) break;
      const leftKey = normalizeKey(item.leftText);
      const rightKey = normalizeKey(item.rightText);
      if (usedLeft.has(leftKey) || usedRight.has(rightKey)) continue;
      usedLeft.add(leftKey);
      usedRight.add(rightKey);
      selected.push(item);
    }

    return selected;
  }, [unifiedPool]);

  const rightColumnOrder = useMemo(() => shuffleArray(activePairs), [activePairs]);

  const [selectedLeftId, setSelectedLeftId] = useState<string | null>(null);
  const [selectedRightId, setSelectedRightId] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [errorPair, setErrorPair] = useState<{ left: string; right: string } | null>(null);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [timeLeft, setTimeLeft] = useState(MATCH_TIME_LIMIT);
  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  const [lastSpoken, setLastSpoken] = useState<string>('');
  const [penaltyToast, setPenaltyToast] = useState<string | null>(null);
  const [zoomedSign, setZoomedSign] = useState<SignMatchItem | null>(null);
  const [boardCompleted, setBoardCompleted] = useState(false);
  const [matchPopups, setMatchPopups] = useState<FloatingPopupSpec[]>([]);
  const [boardFlash, setBoardFlash] = useState<'idle' | 'success' | 'error'>('idle');
  const popupSeqRef = useRef(0);

  const startedAtRef = useRef<number>(Date.now());
  const timeLeftRef = useRef<number>(MATCH_TIME_LIMIT);
  const finishedRef = useRef(false);
  const attemptsRef = useRef<AttemptRecord[]>([]);
  const scoreRef = useRef(0);
  const bestComboRef = useRef(0);
  const matchedIdsRef = useRef<string[]>([]);

  useEffect(() => {
    attemptsRef.current = attempts;
    scoreRef.current = score;
    bestComboRef.current = bestCombo;
    matchedIdsRef.current = matchedIds;
  }, [attempts, score, bestCombo, matchedIds]);

  useEffect(() => {
    return () => stopSpeech();
  }, []);

  const triggerFinish = useCallback(
    (
      reason: 'finished' | 'timeout',
      finalScore: number,
      finalBestCombo: number,
      finalAttempts: AttemptRecord[]
    ) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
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

  useEffect(() => {
    if (paused || boardCompleted || finishedRef.current) return;
    let rafId = 0;
    let lastTime = performance.now();
    let lastWhole = Math.ceil(timeLeftRef.current);

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      timeLeftRef.current = Math.max(0, timeLeftRef.current - dt);
      const whole = Math.ceil(timeLeftRef.current);
      if (whole !== lastWhole) {
        lastWhole = whole;
        setTimeLeft(whole);
      }

      if (timeLeftRef.current <= 0) {
        const unmatched = activePairs.filter((p) => !matchedIdsRef.current.includes(p.id));
        const timeoutAttempts: AttemptRecord[] = unmatched.map((p) => ({
          id: `${p.id}-timeout`,
          cognitive: p.cognitive,
          isCorrect: false,
          questionText: p.leftText,
          userAnswer: 'Hết thời gian (Chưa nối kịp)',
          correctAnswer: p.rightText,
          spokenSentence: p.spokenSentence,
          explanationVi: p.explanationVi,
        }));
        triggerFinish(
          'timeout',
          scoreRef.current,
          bestComboRef.current,
          [...attemptsRef.current, ...timeoutAttempts]
        );
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [activePairs, boardCompleted, paused, triggerFinish]);

  const evaluatePair = useCallback(
    (leftId: string, rightId: string) => {
      const leftItem = activePairs.find((p) => p.id === leftId);
      const rightItem = activePairs.find((p) => p.id === rightId);
      if (!leftItem || !rightItem) return;

      if (leftId === rightId) {
        const nextCombo = combo + 1;
        const nextBestCombo = Math.max(bestCombo, nextCombo);
        const earned = calculateMatchPairScore(nextCombo);
        const nextMatched = [...matchedIds, leftId];
        const allCleared = nextMatched.length >= activePairs.length;
        const timeBonus = allCleared ? calculateMatchTimeBonus(timeLeftRef.current) : 0;
        const nextScore = score + earned + timeBonus;

        const record: AttemptRecord = {
          id: leftItem.id,
          cognitive: leftItem.cognitive,
          isCorrect: true,
          questionText: leftItem.leftText,
          userAnswer: rightItem.rightText,
          correctAnswer: leftItem.rightText,
          spokenSentence: leftItem.spokenSentence,
          explanationVi: leftItem.explanationVi,
        };
        const nextAttempts = [...attempts, record];

        setMatchedIds(nextMatched);
        setSelectedLeftId(null);
        setSelectedRightId(null);
        setCombo(nextCombo);
        setBestCombo(nextBestCombo);
        setScore(nextScore);
        setAttempts(nextAttempts);
        setLastSpoken(leftItem.spokenSentence);

        playCorrectSfx(muted, nextCombo);
        speakEnglish(leftItem.spokenSentence, muted);

        popupSeqRef.current += 1;
        const seq = popupSeqRef.current;
        const nextPopups: FloatingPopupSpec[] = [
          {
            id: `fm-pts-${seq}`,
            text: `+${earned + timeBonus} điểm`,
            tone: 'score',
            align: 'center',
          },
        ];
        if (isComboFireActive(nextCombo)) {
          nextPopups.push({
            id: `fm-combo-${seq}`,
            text: `🔥 COMBO x${nextCombo}!`,
            tone: 'combo',
            align: 'center',
          });
        }
        setMatchPopups(nextPopups);
        setBoardFlash('success');
        window.setTimeout(() => setBoardFlash((curr) => (curr === 'success' ? 'idle' : curr)), 480);

        if (allCleared) {
          setBoardCompleted(true);
        }
      } else {
        playWrongSfx(muted);
        setErrorPair({ left: leftId, right: rightId });
        setCombo(0);
        timeLeftRef.current = Math.max(0, timeLeftRef.current - 3);
        setTimeLeft(Math.ceil(timeLeftRef.current));
        setPenaltyToast('-3 giây');
        window.setTimeout(() => setPenaltyToast(null), 900);

        popupSeqRef.current += 1;
        setMatchPopups([
          {
            id: `fm-err-${popupSeqRef.current}`,
            text: 'SAI CẶP · -3 GIÂY',
            tone: 'danger',
            align: 'center',
          },
        ]);
        setBoardFlash('error');
        window.setTimeout(() => setBoardFlash((curr) => (curr === 'error' ? 'idle' : curr)), 360);

        const mistake: AttemptRecord = {
          id: `${leftItem.id}-err-${Date.now()}`,
          cognitive: leftItem.cognitive,
          isCorrect: false,
          questionText: leftItem.leftText,
          userAnswer: rightItem.rightText,
          correctAnswer: leftItem.rightText,
          spokenSentence: leftItem.spokenSentence,
          explanationVi: leftItem.explanationVi,
        };
        setAttempts((prev) => [...prev, mistake]);

        window.setTimeout(() => {
          setErrorPair(null);
          setSelectedLeftId(null);
          setSelectedRightId(null);
        }, 420);
      }
    },
    [activePairs, attempts, bestCombo, combo, matchedIds, muted, score, triggerFinish]
  );

  const handleLeftClick = (id: string) => {
    if (paused || matchedIds.includes(id) || errorPair) return;
    playClickSfx(muted);
    if (selectedRightId) {
      evaluatePair(id, selectedRightId);
    } else {
      setSelectedLeftId((prev) => (prev === id ? null : id));
    }
  };

  const handleRightClick = (id: string) => {
    if (paused || matchedIds.includes(id) || errorPair) return;
    playClickSfx(muted);
    if (selectedLeftId) {
      evaluatePair(selectedLeftId, id);
    } else {
      setSelectedRightId((prev) => (prev === id ? null : id));
    }
  };

  const handleFinishBoard = useCallback(() => {
    stopSpeech();
    triggerFinish('finished', scoreRef.current, bestComboRef.current, attemptsRef.current);
  }, [triggerFinish]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (paused || !boardCompleted) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleFinishBoard();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [boardCompleted, handleFinishBoard, paused]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB]">
      <GameHud
        modeTitle={subMode === 'signs' ? 'Nối cặp Biển báo' : 'Nối cặp Giao tiếp'}
        level={level}
        score={score}
        combo={combo}
        progressText={`Đã nối ${matchedIds.length}/${activePairs.length}`}
        timeText={`${timeLeft}s`}
        timeUrgent={timeLeft <= 10}
        muted={muted}
        onToggleMute={onToggleMute}
        onPause={onPause}
      />

      <main className="flex-1 w-full max-w-5xl mx-auto px-3 sm:px-6 py-4 flex flex-col gap-4">
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl px-4 py-3">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => onSwitchSubMode('signs')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  subMode === 'signs'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Part II · Biển báo
              </button>
              <button
                type="button"
                onClick={() => onSwitchSubMode('communication')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  subMode === 'communication'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Part VI-VII · Giao tiếp
              </button>
            </div>
            {penaltyToast && (
              <span className="text-xs font-mono font-bold text-red-600 animate-pop-in">
                Sai cặp · {penaltyToast}
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-500">
            <span>Chọn 1 thẻ bên trái và ghép với thẻ tương ứng bên phải trong 45 giây.</span>
            {lastSpoken && (
              <button
                type="button"
                onClick={() => speakEnglish(lastSpoken, false, true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 font-semibold cursor-pointer whitespace-nowrap shrink-0"
              >
                <Volume2 className="w-3.5 h-3.5 text-blue-700" />
                Nghe lại
              </button>
            )}
          </div>
        </section>

        {boardCompleted && (
          <section
            className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-pop-in"
            data-testid="fastmatch-completed"
          >
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <div className="text-sm">
                <p className="font-semibold text-emerald-900">
                  Xuất sắc! Bạn đã nối đúng tất cả {activePairs.length} cặp.
                </p>
                <p className="text-xs text-emerald-800/80">
                  Bạn có thể bấm nút loa trên từng thẻ để nghe lại phát âm trước khi xem tổng kết.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleFinishBoard}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-blue-700 hover:bg-blue-800 text-white cursor-pointer whitespace-nowrap shadow-xs shrink-0"
            >
              Xem kết quả
              <ArrowRight className="w-4 h-4" />
            </button>
          </section>
        )}

        <section
          className={`relative grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 items-start rounded-2xl p-2 -m-2 border-2 transition-colors ${
            boardFlash === 'error'
              ? 'border-red-300 animate-card-shake-error'
              : boardFlash === 'success'
              ? 'border-emerald-300 animate-card-flash-success'
              : 'border-transparent'
          }`}
          data-testid="fast-match-board"
        >
          <FloatingPopupLayer items={matchPopups} />
          {/* Left Column */}
          <div className="flex flex-col gap-3">
            <div className="text-xs font-semibold text-slate-500 px-1">
              {subMode === 'signs' ? 'Tấm biển báo / Thông báo' : 'Câu hỏi / Tình huống giao tiếp'}
            </div>
            {activePairs.map((pair, idx) => {
              const isMatched = matchedIds.includes(pair.id);
              const isSelected = selectedLeftId === pair.id;
              const isError = errorPair?.left === pair.id;

              if (subMode === 'signs' && pair.signItem) {
                const signAudioText = isMatched
                  ? pair.spokenSentence
                  : `${pair.signItem.signHeadline}. ${pair.signItem.signSubtext}`;
                return (
                  <div key={`left-${pair.id}`} className="relative">
                    <button
                      type="button"
                      disabled={isMatched}
                      onClick={() => handleLeftClick(pair.id)}
                      aria-label={`Biển báo ${idx + 1}: ${pair.signItem.signHeadline} - ${pair.signItem.signSubtext}`}
                      className="w-full text-left cursor-pointer disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-xl"
                    >
                      <SignBoardCard
                        item={pair.signItem}
                        selected={isSelected}
                        matched={isMatched}
                        error={isError}
                        compact
                        zoomable={false}
                        reserveRightSpace
                      />
                    </button>
                    <div className="absolute top-1/2 -translate-y-1/2 right-2.5 flex flex-col gap-1.5">
                      {pair.signItem.imageUrl && (
                        <button
                          type="button"
                          onClick={() => setZoomedSign(pair.signItem ?? null)}
                          aria-label={`Phóng to biển báo ${idx + 1}: ${pair.signItem.signHeadline}`}
                          className="w-8 h-8 rounded-lg flex items-center justify-center shadow-xs cursor-pointer transition-colors bg-white/95 hover:bg-slate-100 text-slate-700 border border-slate-200"
                        >
                          <ZoomIn className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => speakEnglish(signAudioText, false, true)}
                        aria-label={`Nghe phát âm biển báo ${idx + 1}: ${pair.signItem.signHeadline}`}
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shadow-xs cursor-pointer transition-colors ${
                          isMatched
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                            : 'bg-white/95 hover:bg-blue-50 text-blue-700 border border-slate-200'
                        }`}
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              }

              return (
                <div key={`left-${pair.id}`} className="relative">
                  <button
                    type="button"
                    disabled={isMatched}
                    onClick={() => handleLeftClick(pair.id)}
                    aria-label={`Câu hỏi ${idx + 1}: ${pair.leftText}`}
                    className={`w-full min-h-[76px] pl-4 pr-14 py-3.5 rounded-xl border text-left transition-all duration-150 flex items-center justify-between gap-3 cursor-pointer disabled:cursor-default ${
                      isError
                        ? 'bg-red-50 border-red-400 text-red-900 animate-shake'
                        : isMatched
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900 opacity-85'
                        : isSelected
                        ? 'bg-blue-50 border-blue-600 text-blue-950 ring-2 ring-blue-500/30'
                        : 'bg-white border-slate-200 hover:border-blue-400 text-slate-900'
                    }`}
                  >
                    <div>
                      <div className="text-[11px] font-medium text-slate-400 mb-0.5">
                        Câu {idx + 1} · {COGNITIVE_LABELS[pair.cognitive]}
                      </div>
                      <div className="font-semibold text-sm sm:text-[15px] leading-snug">
                        {pair.leftText}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      speakEnglish(isMatched ? pair.spokenSentence : pair.leftText, false, true)
                    }
                    aria-label={`Nghe phát âm câu ${idx + 1}`}
                    className={`absolute top-1/2 -translate-y-1/2 right-3 w-8 h-8 rounded-lg flex items-center justify-center shadow-xs cursor-pointer transition-colors ${
                      isMatched
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-slate-50 hover:bg-blue-50 text-blue-700 border border-slate-200'
                    }`}
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Right Column */}
          <div className="flex flex-col gap-3">
            <div className="text-xs font-semibold text-slate-500 px-1">
              {subMode === 'signs' ? 'Mô tả ý nghĩa tương ứng' : 'Câu hồi đáp tự nhiên'}
            </div>
            {rightColumnOrder.map((pair, idx) => {
              const isMatched = matchedIds.includes(pair.id);
              const isSelected = selectedRightId === pair.id;
              const isError = errorPair?.right === pair.id;

              return (
                <div key={`right-${pair.id}`} className="relative">
                  <button
                    type="button"
                    disabled={isMatched}
                    onClick={() => handleRightClick(pair.id)}
                    aria-label={`Ghép ${idx + 1}: ${pair.rightText}`}
                    className={`w-full min-h-[76px] pl-4 pr-14 py-3.5 rounded-xl border text-left transition-all duration-150 flex items-center justify-between gap-3 cursor-pointer disabled:cursor-default ${
                      isError
                        ? 'bg-red-50 border-red-400 text-red-900 animate-shake'
                        : isMatched
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900 opacity-85'
                        : isSelected
                        ? 'bg-blue-50 border-blue-600 text-blue-950 ring-2 ring-blue-500/30'
                        : 'bg-white border-slate-200 hover:border-blue-400 text-slate-900'
                    }`}
                  >
                    <div className="font-medium text-sm sm:text-[15px] leading-snug flex items-center gap-2">
                      {isMatched && (
                        <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                      <span>{pair.rightText}</span>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => speakEnglish(pair.rightText, false, true)}
                    aria-label={`Nghe phát âm đáp án ${idx + 1}`}
                    className={`absolute top-1/2 -translate-y-1/2 right-3 w-8 h-8 rounded-lg flex items-center justify-center shadow-xs cursor-pointer transition-colors ${
                      isMatched
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-slate-50 hover:bg-blue-50 text-blue-700 border border-slate-200'
                    }`}
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {zoomedSign && (
        <SignImageLightbox item={zoomedSign} onClose={() => setZoomedSign(null)} />
      )}
    </div>
  );
};
