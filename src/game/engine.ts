import {
  AttemptRecord,
  COGNITIVE_LABELS,
  CognitiveFilter,
  CognitiveLevel,
  CognitiveStat,
  ExamLevel,
  GameSummary,
  HighScoreMap,
  MatchSubMode,
  MiniGameId,
  QuestionBank,
} from '../types/game';

export const COGNITIVE_ORDER: CognitiveLevel[] = ['Nho', 'Hieu', 'VanDung'];

export function shuffleArray<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function filterByLevelAndCognitive<T extends { level: ExamLevel; cognitive: CognitiveLevel }>(
  items: readonly T[],
  level: ExamLevel,
  cognitiveFilter: CognitiveFilter
): T[] {
  return items.filter(
    (item) =>
      item.level === level && (cognitiveFilter === 'ALL' || item.cognitive === cognitiveFilter)
  );
}

export function getHighScoreKey(
  mode: MiniGameId,
  level: ExamLevel,
  subMode?: MatchSubMode
): string {
  if (mode === 'fastMatch' && subMode) {
    return `${mode}:${subMode}:${level}`;
  }
  return `${mode}:${level}`;
}

export function calculateBalloonScore(comboAfterHit: number): number {
  const multiplier = Math.min(4, 1 + Math.floor(Math.max(0, comboAfterHit - 1) / 2) * 0.5);
  return Math.round(100 * multiplier);
}

export function calculateSpeedQuizScore(
  remainingSeconds: number,
  maxSeconds: number,
  comboAfterHit: number
): number {
  const clamped = Math.max(0, Math.min(maxSeconds, remainingSeconds));
  const speedBonus = Math.round((clamped / maxSeconds) * 150);
  const streakBonus = Math.min(80, Math.max(0, comboAfterHit - 1) * 15);
  return 100 + speedBonus + streakBonus;
}

export function calculateMatchPairScore(streakAfterMatch: number): number {
  return 100 + Math.min(100, Math.max(0, streakAfterMatch - 1) * 25);
}

export function calculateMatchTimeBonus(remainingSeconds: number): number {
  return Math.max(0, Math.round(remainingSeconds)) * 8;
}

export function calculateScrambleScore(
  remainingSeconds: number,
  maxSeconds: number,
  hintsUsed: number
): number {
  const clamped = Math.max(0, Math.min(maxSeconds, remainingSeconds));
  const speedBonus = Math.round((clamped / maxSeconds) * 120);
  const hintPenalty = hintsUsed * 30;
  return Math.max(40, 140 + speedBonus - hintPenalty);
}

export function tokenizeSentence(sentence: string): string[] {
  return sentence
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .filter(Boolean);
}

export interface WordTile {
  id: string;
  word: string;
}

export function createScrambledTiles(
  sentence: string,
  rng: () => number = Math.random
): WordTile[] {
  const words = tokenizeSentence(sentence);
  const base: WordTile[] = words.map((word, idx) => ({
    id: `tile-${idx}-${word}`,
    word,
  }));
  if (base.length <= 1) return base;

  const allSame = words.every((w) => w.toLowerCase() === words[0].toLowerCase());
  if (allSame) return base;

  let shuffled = shuffleArray(base, rng);
  let attempts = 0;
  while (
    attempts < 8 &&
    shuffled.every((tile, index) => tile.word === words[index])
  ) {
    shuffled = shuffleArray(base, rng);
    attempts += 1;
  }

  if (shuffled.every((tile, index) => tile.word === words[index])) {
    const swapped = [...shuffled];
    [swapped[0], swapped[swapped.length - 1]] = [swapped[swapped.length - 1], swapped[0]];
    return swapped;
  }

  return shuffled;
}

export function normalizeSentenceForCompare(sentence: string): string {
  return sentence
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[.?!]+$/, '')
    .toLowerCase();
}

export function checkScrambleAnswer(selectedWords: readonly string[], targetSentence: string): boolean {
  const built = normalizeSentenceForCompare(selectedWords.join(' '));
  const target = normalizeSentenceForCompare(targetSentence);
  return built.length > 0 && built === target;
}

export function computeCognitiveStats(attempts: readonly AttemptRecord[]): CognitiveStat[] {
  return COGNITIVE_ORDER.map((cognitive) => {
    const filtered = attempts.filter((a) => a.cognitive === cognitive);
    const total = filtered.length;
    const correct = filtered.filter((a) => a.isCorrect).length;
    const accuracy = total === 0 ? 0 : Math.round((correct / total) * 100);
    return {
      cognitive,
      labelVi: COGNITIVE_LABELS[cognitive],
      correct,
      total,
      accuracy,
    };
  });
}

export function buildGameSummary(params: {
  mode: MiniGameId;
  subMode?: MatchSubMode;
  level: ExamLevel;
  cognitiveFilter: CognitiveFilter;
  score: number;
  bestCombo: number;
  attempts: AttemptRecord[];
  durationSec: number;
  completedReason: 'finished' | 'lives' | 'timeout';
  highScores: HighScoreMap;
  examScore10?: number;
  examPassed?: boolean;
  partBreakdown?: GameSummary['partBreakdown'];
  skillBreakdown?: GameSummary['skillBreakdown'];
}): { summary: GameSummary; updatedHighScores: HighScoreMap } {
  const totalCount = params.attempts.length;
  const correctCount = params.attempts.filter((a) => a.isCorrect).length;
  const accuracy = totalCount === 0 ? 0 : Math.round((correctCount / totalCount) * 100);
  const scoreKey = getHighScoreKey(params.mode, params.level, params.subMode);
  const prevBest = params.highScores[scoreKey] ?? 0;
  const isNewRecord = params.score > prevBest && params.score > 0;
  const personalBest = Math.max(prevBest, params.score);
  const updatedHighScores: HighScoreMap = isNewRecord
    ? { ...params.highScores, [scoreKey]: personalBest }
    : params.highScores;

  const summary: GameSummary = {
    mode: params.mode,
    subMode: params.subMode,
    level: params.level,
    cognitiveFilter: params.cognitiveFilter,
    score: params.score,
    bestCombo: params.bestCombo,
    correctCount,
    totalCount,
    accuracy,
    isNewRecord,
    personalBest,
    durationSec: Math.max(1, Math.round(params.durationSec)),
    completedReason: params.completedReason,
    cognitiveStats: computeCognitiveStats(params.attempts),
    mistakes: params.attempts.filter((a) => !a.isCorrect),
    examScore10: params.examScore10,
    examPassed: params.examPassed,
    partBreakdown: params.partBreakdown,
    skillBreakdown: params.skillBreakdown,
  };

  return { summary, updatedHighScores };
}

export function getPoolCounts(
  bank: QuestionBank,
  level: ExamLevel,
  cognitiveFilter: CognitiveFilter
): { mcq: number; signs: number; communication: number; scramble: number } {
  return {
    mcq: filterByLevelAndCognitive(bank.mcq, level, cognitiveFilter).length,
    signs: filterByLevelAndCognitive(bank.signs, level, cognitiveFilter).length,
    communication: filterByLevelAndCognitive(bank.communication, level, cognitiveFilter).length,
    scramble: filterByLevelAndCognitive(bank.scramble, level, cognitiveFilter).length,
  };
}

export function formatPromptForSpeech(prompt: string): string {
  return prompt
    .replace(/_{2,}/g, ', blank, ')
    .replace(/\s*—\s*/g, '. ')
    .replace(/\s+/g, ' ')
    .replace(/^,\s*/, '')
    .replace(/,\s*([.?!])/g, '$1')
    .replace(/\s+([.,?!])/g, '$1')
    .trim();
}
