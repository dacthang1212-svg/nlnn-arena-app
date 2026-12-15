import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, Volume2, XCircle } from 'lucide-react';
import {
  AttemptRecord,
  COGNITIVE_LABELS,
  CognitiveFilter,
  ExamLevel,
  McqQuestion,
} from '../../types/game';
import { calculateBalloonScore, formatPromptForSpeech, shuffleArray } from '../../game/engine';
import { playPopSfx, playWrongSfx, speakEnglish, stopSpeech } from '../../game/sound';
import { GameHud } from '../GameHud';

interface BalloonPopGameProps {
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

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

const BALLOON_PALETTE = [
  { fill: '#2563EB', stroke: '#1E40AF', shine: '#93C5FD', letterBg: '#EFF6FF', letterText: '#1D4ED8' },
  { fill: '#0D9488', stroke: '#115E59', shine: '#99F6E4', letterBg: '#F0FDFA', letterText: '#0F766E' },
  { fill: '#D97706', stroke: '#92400E', shine: '#FDE68A', letterBg: '#FFFBEB', letterText: '#B45309' },
  { fill: '#7C3AED', stroke: '#5B21B6', shine: '#DDD6FE', letterBg: '#F5F3FF', letterText: '#6D28D9' },
];

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;
const MAX_LIVES = 3;
const TOTAL_ROUNDS = 10;
const PARTICLE_POOL_SIZE = 72;

export const BalloonPopGame: React.FC<BalloonPopGameProps> = ({
  questions,
  level,
  paused,
  muted,
  onToggleMute,
  onPause,
  onFinish,
}) => {
  const sessionQuestions = useMemo(
    () => shuffleArray(questions).slice(0, Math.min(TOTAL_ROUNDS, questions.length)),
    [questions]
  );

  const [currentIdx, setCurrentIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [lives, setLives] = useState(MAX_LIVES);
  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  const [feedback, setFeedback] = useState<{
    status: 'correct' | 'wrong';
    chosenIndex: number;
    earnedPoints: number;
  } | null>(null);
  const [poppedIndex, setPoppedIndex] = useState<number | null>(null);
  const [shakeArena, setShakeArena] = useState(false);

  const startedAtRef = useRef<number>(Date.now());
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const balloonRefs = useRef<(HTMLButtonElement | null)[]>([null, null, null, null]);
  const finishedRef = useRef(false);

  const animStateRef = useRef({
    y: [180, 250, 160, 230],
    phase: [0, 1.6, 3.1, 4.7],
    speed: [32, 36, 34, 38],
    elapsed: 0,
  });

  const particlePoolRef = useRef<Particle[]>(
    Array.from({ length: PARTICLE_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 4,
      color: '#2563EB',
      life: 0,
      maxLife: 0.6,
    }))
  );

  const currentQuestion = sessionQuestions[currentIdx];

  const spawnBurst = useCallback((x: number, y: number, primaryColor: string) => {
    const pool = particlePoolRef.current;
    const colors = [primaryColor, '#10B981', '#F59E0B', '#FFFFFF'];
    let spawned = 0;
    for (let i = 0; i < pool.length && spawned < 24; i++) {
      if (!pool[i].active) {
        const angle = (Math.PI * 2 * spawned) / 24 + (Math.random() - 0.5) * 0.35;
        const speed = 90 + Math.random() * 190;
        pool[i].active = true;
        pool[i].x = x;
        pool[i].y = y;
        pool[i].vx = Math.cos(angle) * speed;
        pool[i].vy = Math.sin(angle) * speed - 40;
        pool[i].size = 4 + Math.random() * 5;
        pool[i].color = colors[spawned % colors.length];
        pool[i].life = 0;
        pool[i].maxLife = 0.45 + Math.random() * 0.3;
        spawned += 1;
      }
    }
  }, []);

  const resetBalloons = useCallback(() => {
    const stageH = stageRef.current?.clientHeight ?? 440;
    const stageW = stageRef.current?.clientWidth ?? 900;
    const isNarrow = stageW < 640;

    if (isNarrow) {
      // 2-lane layout sharing stage top:0 origin -> all 4 balloons immediately visible with zero overlap
      animStateRef.current.y = [
        Math.round(stageH * 0.08),
        Math.round(stageH * 0.16),
        Math.round(stageH * 0.52),
        Math.round(stageH * 0.60),
      ];
      animStateRef.current.speed = [26, 26, 26, 26];
    } else {
      // 4-column desktop layout: immediately visible in middle-lower playfield
      animStateRef.current.y = [
        Math.round(stageH * 0.38),
        Math.round(stageH * 0.54),
        Math.round(stageH * 0.34),
        Math.round(stageH * 0.50),
      ];
      animStateRef.current.speed = [32, 37, 34, 39];
    }
    setPoppedIndex(null);
  }, []);

  useEffect(() => {
    resetBalloons();
  }, [currentIdx, resetBalloons]);

  useEffect(() => {
    return () => {
      stopSpeech();
    };
  }, []);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const step = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(rawDt, 0.05);

      const stage = stageRef.current;
      const canvas = canvasRef.current;
      if (stage && canvas) {
        const width = stage.clientWidth;
        const height = stage.clientHeight;
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }

        if (!paused) {
          const state = animStateRef.current;
          state.elapsed += dt;
          const speedBoost = 1 + Math.min(0.65, combo * 0.08);
          const motionScale = feedback ? 0 : 1;
          const swayAmp = width < 640 ? 4 : 8;

          for (let i = 0; i < 4; i++) {
            const el = balloonRefs.current[i];
            if (!el) continue;

            state.y[i] -= state.speed[i] * speedBoost * motionScale * dt;
            if (state.y[i] < -130) {
              state.y[i] = height + 10;
            }

            const swayX = Math.sin(state.elapsed * 1.9 + state.phase[i]) * swayAmp;
            el.style.transform = `translate3d(${swayX.toFixed(1)}px, ${state.y[i].toFixed(1)}px, 0)`;
          }

          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.clearRect(0, 0, width, height);
            const pool = particlePoolRef.current;
            for (let i = 0; i < pool.length; i++) {
              const p = pool[i];
              if (!p.active) continue;
              p.life += dt;
              if (p.life >= p.maxLife) {
                p.active = false;
                continue;
              }
              p.vy += 320 * dt;
              p.x += p.vx * dt;
              p.y += p.vy * dt;
              const alpha = Math.max(0, 1 - p.life / p.maxLife);
              ctx.globalAlpha = alpha;
              ctx.fillStyle = p.color;
              ctx.beginPath();
              ctx.arc(p.x, p.y, p.size * (0.6 + alpha * 0.4), 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.globalAlpha = 1;
          }
        }
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [paused, combo, feedback]);

  const moveNext = useCallback(
    (
      nextAttempts: AttemptRecord[],
      nextScore: number,
      nextBestCombo: number,
      nextLives: number
    ) => {
      if (finishedRef.current) return;
      if (nextLives <= 0) {
        finishedRef.current = true;
        onFinish({
          score: nextScore,
          bestCombo: nextBestCombo,
          attempts: nextAttempts,
          durationSec: (Date.now() - startedAtRef.current) / 1000,
          completedReason: 'lives',
        });
        return;
      }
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

  const handleSelectOption = useCallback(
    (optionIndex: number) => {
      if (paused || feedback || !currentQuestion || finishedRef.current) return;

      const isCorrect = optionIndex === currentQuestion.answerIndex;
      const nextCombo = isCorrect ? combo + 1 : 0;
      const nextBestCombo = Math.max(bestCombo, nextCombo);
      const earnedPoints = isCorrect ? calculateBalloonScore(nextCombo) : 0;
      const nextScore = score + earnedPoints;
      const nextLives = isCorrect ? lives : Math.max(0, lives - 1);

      const attempt: AttemptRecord = {
        id: currentQuestion.id,
        cognitive: currentQuestion.cognitive,
        isCorrect,
        questionText: currentQuestion.prompt,
        userAnswer: `${OPTION_LETTERS[optionIndex]}. ${currentQuestion.options[optionIndex]}`,
        correctAnswer: `${OPTION_LETTERS[currentQuestion.answerIndex]}. ${currentQuestion.options[currentQuestion.answerIndex]}`,
        spokenSentence: currentQuestion.fullSentence,
        explanationVi: currentQuestion.explanationVi,
      };
      const nextAttempts = [...attempts, attempt];

      setAttempts(nextAttempts);
      setScore(nextScore);
      setCombo(nextCombo);
      setBestCombo(nextBestCombo);
      setLives(nextLives);
      setFeedback({ status: isCorrect ? 'correct' : 'wrong', chosenIndex: optionIndex, earnedPoints });

      if (isCorrect) {
        setPoppedIndex(optionIndex);
        playPopSfx(muted, nextCombo);
        speakEnglish(currentQuestion.fullSentence, muted);
        const el = balloonRefs.current[optionIndex];
        const stage = stageRef.current;
        if (el && stage) {
          const rect = el.getBoundingClientRect();
          const sRect = stage.getBoundingClientRect();
          spawnBurst(
            rect.left - sRect.left + rect.width / 2,
            rect.top - sRect.top + rect.height * 0.42,
            BALLOON_PALETTE[optionIndex].fill
          );
        }
      } else {
        playWrongSfx(muted);
        setShakeArena(true);
        window.setTimeout(() => setShakeArena(false), 360);
      }
    },
    [attempts, bestCombo, combo, currentQuestion, feedback, lives, muted, paused, score, spawnBurst]
  );

  const handleManualNext = useCallback(() => {
    if (!feedback) return;
    stopSpeech();
    moveNext(attempts, score, bestCombo, lives);
  }, [attempts, bestCombo, feedback, lives, moveNext, score]);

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
        if (key === '1' || key === 'a') handleSelectOption(0);
        else if (key === '2' || key === 'b') handleSelectOption(1);
        else if (key === '3' || key === 'c') handleSelectOption(2);
        else if (key === '4' || key === 'd') handleSelectOption(3);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentQuestion, feedback, handleManualNext, handleSelectOption, paused]);

  if (!currentQuestion) {
    return null;
  }

  const promptParts = currentQuestion.prompt.split('_____');

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB]">
      <GameHud
        modeTitle="Bắn bóng ngữ pháp"
        level={level}
        score={score}
        combo={combo}
        progressText={`Câu ${currentIdx + 1}/${sessionQuestions.length}`}
        lives={lives}
        maxLives={MAX_LIVES}
        muted={muted}
        onToggleMute={onToggleMute}
        onPause={onPause}
      />

      <main className="flex-1 w-full max-w-5xl mx-auto px-3 sm:px-6 py-4 flex flex-col gap-4">
        {/* Prompt Banner */}
        <section
          className={`bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-xs ${
            shakeArena ? 'animate-shake border-red-300' : ''
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 mb-2.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-slate-700">Part III · Ngữ pháp &amp; Từ vựng</span>
              <span aria-hidden="true">·</span>
              <span>{currentQuestion.topic}</span>
              <span aria-hidden="true">·</span>
              <span>Mức độ: {COGNITIVE_LABELS[currentQuestion.cognitive]}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="hidden sm:inline text-slate-400">Phím tắt: A / B / C / D</span>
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
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
              >
                <Volume2 className="w-3.5 h-3.5 text-blue-700" />
                {feedback ? 'Nghe câu chuẩn' : 'Nghe câu hỏi'}
              </button>
            </div>
          </div>

          <h2 className="font-display text-lg sm:text-2xl font-bold text-slate-900 leading-snug text-balance">
            {promptParts.length > 1 ? (
              promptParts.map((part, pIdx) => {
                const answerSegments = currentQuestion.options[currentQuestion.answerIndex]
                  .split('/')
                  .map((s) => s.trim());
                const filledValue =
                  answerSegments[pIdx] ?? currentQuestion.options[currentQuestion.answerIndex];
                return (
                  <React.Fragment key={pIdx}>
                    {part}
                    {pIdx < promptParts.length - 1 && (
                      <span
                        className={`inline-block px-2.5 py-0.5 mx-1 rounded-md border-b-2 font-mono text-base sm:text-xl align-baseline ${
                          feedback?.status === 'correct'
                            ? 'bg-emerald-50 border-emerald-600 text-emerald-800'
                            : feedback?.status === 'wrong'
                            ? 'bg-red-50 border-red-600 text-red-800'
                            : 'bg-blue-50 border-blue-500 text-blue-700'
                        }`}
                      >
                        {feedback ? filledValue : '______'}
                      </span>
                    )}
                  </React.Fragment>
                );
              })
            ) : (
              currentQuestion.prompt
            )}
          </h2>

          {feedback && (
            <div
              className={`mt-4 pt-3.5 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-pop-in ${
                feedback.status === 'correct' ? 'border-emerald-100' : 'border-red-100'
              }`}
              data-testid="balloon-feedback"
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
                      ? `Chính xác! +${feedback.earnedPoints} điểm${combo > 1 ? ` · Combo x${combo}` : ''}`
                      : `Chưa đúng! Đáp án đúng: ${OPTION_LETTERS[currentQuestion.answerIndex]}. ${currentQuestion.options[currentQuestion.answerIndex]}`}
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
                  {lives <= 0 || currentIdx + 1 >= sessionQuestions.length
                    ? 'Xem kết quả'
                    : 'Câu tiếp theo'}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Rising Balloon Playfield */}
        <section
          ref={stageRef}
          className="relative flex-1 min-h-[430px] sm:min-h-[460px] rounded-2xl border border-slate-200 bg-gradient-to-b from-sky-100 via-sky-50/90 to-emerald-50/35 overflow-hidden select-none"
          aria-label="Khu vực bóng bay đáp án"
          data-testid="balloon-stage"
        >
          {/* Atmospheric sky silhouettes */}
          <svg
            viewBox="0 0 1000 460"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 w-full h-full opacity-55"
            aria-hidden="true"
          >
            <g fill="#FFFFFF" opacity="0.72">
              <ellipse cx="170" cy="78" rx="68" ry="22" />
              <ellipse cx="205" cy="70" rx="46" ry="20" />
              <ellipse cx="520" cy="112" rx="84" ry="24" />
              <ellipse cx="565" cy="102" rx="52" ry="22" />
              <ellipse cx="835" cy="72" rx="64" ry="20" />
            </g>
            <path
              d="M0 420 Q250 392 500 416 T1000 408 L1000 460 L0 460 Z"
              fill="#E0F2FE"
              opacity="0.7"
            />
          </svg>

          {/* Particle Canvas Overlay */}
          <canvas
            ref={canvasRef}
            className="pointer-events-none absolute inset-0 w-full h-full z-20"
            aria-hidden="true"
          />

          {/* 4 Balloon Lanes (shared top:0 origin across mobile 2-lane & desktop 4-lane) */}
          <div className="absolute inset-0 z-10">
            {currentQuestion.options.map((optionText, idx) => {
              const palette = BALLOON_PALETTE[idx];
              const isPopped = poppedIndex === idx;
              const isWrongChoice = feedback?.status === 'wrong' && feedback.chosenIndex === idx;
              const isRightHighlight =
                feedback?.status === 'wrong' && currentQuestion.answerIndex === idx;
              const lanePositionClass =
                idx === 0
                  ? 'left-[25%] sm:left-[12.5%]'
                  : idx === 1
                  ? 'left-[75%] sm:left-[37.5%]'
                  : idx === 2
                  ? 'left-[25%] sm:left-[62.5%]'
                  : 'left-[75%] sm:left-[87.5%]';

              return (
                <button
                  key={`${currentQuestion.id}-${idx}`}
                  ref={(el) => {
                    balloonRefs.current[idx] = el;
                  }}
                  type="button"
                  disabled={Boolean(feedback)}
                  onClick={() => handleSelectOption(idx)}
                  aria-label={`Đáp án ${OPTION_LETTERS[idx]}: ${optionText}`}
                  className={`absolute top-0 ${lanePositionClass} -ml-[66px] sm:-ml-[77px] w-[132px] sm:w-[154px] flex flex-col items-center focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-400 rounded-full cursor-pointer transition-opacity duration-200 ${
                    isPopped
                      ? 'opacity-0 scale-125 pointer-events-none'
                      : isWrongChoice
                      ? 'opacity-55'
                      : 'hover:brightness-105 active:scale-95'
                  }`}
                  style={{ willChange: 'transform' }}
                >
                  <div className="relative w-full h-[138px] sm:h-[156px] flex items-center justify-center">
                    <svg
                      viewBox="0 0 150 175"
                      className="absolute inset-0 w-full h-full drop-shadow-md"
                      aria-hidden="true"
                    >
                      <ellipse
                        cx="75"
                        cy="68"
                        rx="64"
                        ry="62"
                        fill={isRightHighlight ? '#059669' : palette.fill}
                        stroke={isRightHighlight ? '#065F46' : palette.stroke}
                        strokeWidth="3.5"
                      />
                      <ellipse
                        cx="50"
                        cy="42"
                        rx="16"
                        ry="10"
                        transform="rotate(-28 50 42)"
                        fill={palette.shine}
                        opacity="0.45"
                      />
                      <polygon
                        points="68,129 82,129 75,139"
                        fill={isRightHighlight ? '#065F46' : palette.stroke}
                      />
                      <path
                        d="M75 139 Q68 152 77 161 Q82 167 74 174"
                        fill="none"
                        stroke="#64748B"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    </svg>

                    <div className="relative z-10 -mt-5 px-2.5 flex flex-col items-center text-center">
                      <span
                        className="w-5 h-5 sm:w-6 sm:h-6 rounded-full text-[11px] sm:text-xs font-mono font-bold flex items-center justify-center mb-1 shadow-xs"
                        style={{
                          backgroundColor: palette.letterBg,
                          color: palette.letterText,
                        }}
                      >
                        {OPTION_LETTERS[idx]}
                      </span>
                      <span
                        className={`font-display font-bold text-white leading-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)] max-w-[116px] sm:max-w-[132px] break-words ${
                          optionText.length > 26
                            ? 'text-[10px] sm:text-[11px]'
                            : optionText.length > 15
                            ? 'text-xs sm:text-[13px]'
                            : 'text-sm sm:text-base'
                        }`}
                      >
                        {optionText}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
};
