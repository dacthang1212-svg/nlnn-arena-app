import {
  AttemptRecord,
  CognitiveFilter,
  CognitiveLevel,
  CommMatchItem,
  ExamLevel,
  McqQuestion,
  MockPartBreakdown,
  QuestionBank,
  ScrambleQuestion,
  SignMatchItem,
} from '../types/game';
import {
  checkScrambleAnswer,
  filterByLevelAndCognitive,
  formatPromptForSpeech,
  shuffleArray,
} from './engine';

export type MockQuestionKind = 'signs' | 'mcq' | 'communication' | 'scramble';

export interface MockExamQuestion {
  index: number;
  id: string;
  kind: MockQuestionKind;
  partLabel: string;
  cognitive: CognitiveLevel;
  topic: string;
  prompt: string;
  options?: [string, string, string, string];
  answerIndex?: number;
  signItem?: SignMatchItem;
  scrambleTarget?: string;
  scrambleHintVi?: string;
  spokenPrompt: string;
  spokenAnswer: string;
  explanationVi: string;
}

export type MockExamAnswer =
  | { kind: 'choice'; chosenIndex: number }
  | { kind: 'scramble'; words: string[] };

export interface MockExamGradeResult {
  examScore10: number;
  examPassed: boolean;
  scorePoints: number;
  correctCount: number;
  totalCount: number;
  partBreakdown: MockPartBreakdown[];
  attempts: AttemptRecord[];
}

export interface SurvivalQuestion {
  id: string;
  sourceKind: 'mcq' | 'signs' | 'communication';
  partLabel: string;
  topic: string;
  cognitive: CognitiveLevel;
  prompt: string;
  signItem?: SignMatchItem;
  options: [string, string, string, string];
  answerIndex: number;
  spokenPrompt: string;
  spokenSentence: string;
  explanationVi: string;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

function normalizeText(value: string): string {
  return value
    .replace(/\s*\(Đề\s*\d+\)\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function buildFourDistinctOptions(
  correctText: string,
  distractorPool: readonly string[],
  rng: () => number
): { options: [string, string, string, string]; answerIndex: number } {
  const used = new Set<string>([normalizeText(correctText)]);
  const distractors: string[] = [];

  for (const candidate of shuffleArray(distractorPool, rng)) {
    const key = normalizeText(candidate);
    if (!key || used.has(key)) continue;
    used.add(key);
    distractors.push(candidate.trim());
    if (distractors.length === 3) break;
  }

  while (distractors.length < 3) {
    distractors.push(`Option ${distractors.length + 1}`);
  }

  const combined = shuffleArray([correctText.trim(), ...distractors], rng) as [
    string,
    string,
    string,
    string,
  ];
  const answerIndex = combined.findIndex((o) => normalizeText(o) === normalizeText(correctText));
  return {
    options: combined,
    answerIndex: answerIndex >= 0 ? answerIndex : 0,
  };
}

function pickByCognitiveQuota<T extends { cognitive: CognitiveLevel }>(
  items: readonly T[],
  quotas: Record<CognitiveLevel, number>,
  rng: () => number
): T[] {
  const chosen: T[] = [];
  const chosenSet = new Set<T>();
  const targetTotal = quotas.Nho + quotas.Hieu + quotas.VanDung;

  for (const cog of ['Nho', 'Hieu', 'VanDung'] as const) {
    const matching = shuffleArray(
      items.filter((i) => i.cognitive === cog),
      rng
    );
    const take = matching.slice(0, quotas[cog]);
    for (const item of take) {
      chosen.push(item);
      chosenSet.add(item);
    }
  }

  if (chosen.length < targetTotal) {
    const remaining = shuffleArray(
      items.filter((i) => !chosenSet.has(i)),
      rng
    );
    for (const item of remaining) {
      if (chosen.length >= targetTotal) break;
      chosen.push(item);
    }
  }

  return chosen;
}

function pickDistinctPromptItems<T>(
  items: readonly T[],
  count: number,
  getKey: (item: T) => string,
  rng: () => number
): T[] {
  const shuffled = shuffleArray(items, rng);
  const selected: T[] = [];
  const seen = new Set<string>();

  for (const item of shuffled) {
    if (selected.length >= count) break;
    const key = normalizeText(getKey(item));
    if (seen.has(key)) continue;
    seen.add(key);
    selected.push(item);
  }

  if (selected.length < count) {
    for (const item of shuffled) {
      if (selected.length >= count) break;
      if (!selected.includes(item)) selected.push(item);
    }
  }

  return selected;
}

/**
 * Generates an official-matrix 50-question 60-minute Mock Exam paper:
 * - Part II (Biển báo): 5 questions (Hiểu)
 * - Part III (Ngữ pháp - Từ vựng): 25 questions (balanced Nhớ / Hiểu / Vận dụng)
 * - Part VI-VII (Giao tiếp): 10 questions (Vận dụng)
 * - Part VII-VIII (Viết câu / Sắp xếp từ): 10 questions (balanced Nhớ / Hiểu / Vận dụng)
 * Total = 50 questions -> 0.2 pts/question = 10.0 scale.
 */
export function generateMockExamPaper(
  bank: QuestionBank,
  level: ExamLevel,
  rng: () => number = Math.random
): MockExamQuestion[] {
  const levelSigns = bank.signs.filter((s) => s.level === level);
  const levelMcq = bank.mcq.filter((q) => q.level === level);
  const levelComm = bank.communication.filter((c) => c.level === level);
  const levelScramble = bank.scramble.filter((s) => s.level === level);

  const selectedSigns = pickDistinctPromptItems(
    levelSigns,
    5,
    (s) => `${s.signHeadline}|${s.meaningEn}`,
    rng
  );

  const mcqQuotas: Record<CognitiveLevel, number> =
    level === 'A1'
      ? { Nho: 9, Hieu: 9, VanDung: 7 }
      : { Nho: 12, Hieu: 5, VanDung: 8 };
  const selectedMcq = pickByCognitiveQuota(levelMcq, mcqQuotas, rng);

  const selectedComm = pickDistinctPromptItems(
    levelComm,
    10,
    (c) => `${c.prompt}|${c.response}`,
    rng
  );

  const scrambleQuotas: Record<CognitiveLevel, number> =
    level === 'A1'
      ? { Nho: 4, Hieu: 4, VanDung: 2 }
      : { Nho: 4, Hieu: 3, VanDung: 3 };
  const selectedScramble = pickByCognitiveQuota(levelScramble, scrambleQuotas, rng);

  const allSignMeanings = levelSigns.map((s) => s.meaningEn);
  const allCommResponses = levelComm.map((c) => c.response);

  const paper: MockExamQuestion[] = [];
  let idx = 0;

  for (const s of selectedSigns) {
    const { options, answerIndex } = buildFourDistinctOptions(s.meaningEn, allSignMeanings, rng);
    paper.push({
      index: idx++,
      id: `mock-sign-${s.id}`,
      kind: 'signs',
      partLabel: 'Part II · Biển báo',
      cognitive: s.cognitive,
      topic: 'Đọc hiểu thông báo & biển báo',
      prompt: 'Chọn câu mô tả đúng nhất ý nghĩa của biển báo / thông báo sau:',
      options,
      answerIndex,
      signItem: s,
      spokenPrompt: `${s.signHeadline}. ${s.signSubtext}`,
      spokenAnswer: s.spokenSentence,
      explanationVi: s.explanationVi,
    });
  }

  for (const q of selectedMcq) {
    paper.push({
      index: idx++,
      id: `mock-mcq-${q.id}`,
      kind: 'mcq',
      partLabel: 'Part III · Ngữ pháp & Từ vựng',
      cognitive: q.cognitive,
      topic: q.topic,
      prompt: q.prompt,
      options: q.options,
      answerIndex: q.answerIndex,
      spokenPrompt: formatPromptForSpeech(q.prompt),
      spokenAnswer: q.fullSentence,
      explanationVi: q.explanationVi,
    });
  }

  for (const c of selectedComm) {
    const { options, answerIndex } = buildFourDistinctOptions(c.response, allCommResponses, rng);
    const cleanPrompt = c.prompt.replace(/\s*\(Đề\s*\d+\)\s*$/i, '').trim();
    paper.push({
      index: idx++,
      id: `mock-comm-${c.id}`,
      kind: 'communication',
      partLabel: level === 'A1' ? 'Part VI · Giao tiếp' : 'Part VI–VII · Giao tiếp',
      cognitive: c.cognitive,
      topic: 'Phản xạ tình huống giao tiếp',
      prompt: cleanPrompt,
      options,
      answerIndex,
      spokenPrompt: cleanPrompt,
      spokenAnswer: c.spokenSentence,
      explanationVi: c.explanationVi,
    });
  }

  for (const sc of selectedScramble) {
    paper.push({
      index: idx++,
      id: `mock-scr-${sc.id}`,
      kind: 'scramble',
      partLabel: level === 'A1' ? 'Part VII · Viết câu' : 'Part VIII · Viết câu',
      cognitive: sc.cognitive,
      topic: 'Sắp xếp từ thành câu hoàn chỉnh',
      prompt: `Sắp xếp các từ sau thành câu tiếng Anh đúng nghĩa: "${sc.hintVi}"`,
      scrambleTarget: sc.targetSentence,
      scrambleHintVi: sc.hintVi,
      spokenPrompt: sc.targetSentence,
      spokenAnswer: sc.targetSentence,
      explanationVi: sc.explanationVi,
    });
  }

  return paper;
}

export function gradeMockExam(
  paper: readonly MockExamQuestion[],
  answers: Readonly<Record<string, MockExamAnswer | undefined>>
): MockExamGradeResult {
  const partMap: Record<MockQuestionKind, { label: string; correct: number; total: number }> = {
    signs: { label: 'Part II · Biển báo', correct: 0, total: 0 },
    mcq: { label: 'Part III · Ngữ pháp & Từ vựng', correct: 0, total: 0 },
    communication: { label: 'Part VI–VII · Giao tiếp', correct: 0, total: 0 },
    scramble: { label: 'Part VII–VIII · Viết câu', correct: 0, total: 0 },
  };

  const attempts: AttemptRecord[] = [];
  let correctCount = 0;

  for (const q of paper) {
    const ans = answers[q.id];
    partMap[q.kind].total += 1;

    if (q.kind === 'scramble') {
      const words = ans && ans.kind === 'scramble' ? ans.words : [];
      const built = words.join(' ').trim();
      const target = q.scrambleTarget ?? '';
      const isCorrect = built.length > 0 && checkScrambleAnswer(words, target);
      if (isCorrect) {
        correctCount += 1;
        partMap[q.kind].correct += 1;
      }

      attempts.push({
        id: q.id,
        cognitive: q.cognitive,
        isCorrect,
        questionText: `${q.partLabel}: "${q.scrambleHintVi ?? q.prompt}"`,
        userAnswer: built || 'Chưa trả lời',
        correctAnswer: target,
        spokenSentence: q.spokenAnswer,
        explanationVi: q.explanationVi,
        partLabel: q.partLabel,
      });
    } else {
      const options = q.options ?? ['', '', '', ''];
      const correctIdx = q.answerIndex ?? 0;
      const chosenIdx = ans && ans.kind === 'choice' ? ans.chosenIndex : -1;
      const isCorrect = chosenIdx === correctIdx;
      if (isCorrect) {
        correctCount += 1;
        partMap[q.kind].correct += 1;
      }

      const questionDisplay =
        q.kind === 'signs' && q.signItem
          ? `[Biển báo] ${q.signItem.signHeadline} — ${q.signItem.signSubtext}`
          : q.prompt;

      attempts.push({
        id: q.id,
        cognitive: q.cognitive,
        isCorrect,
        questionText: questionDisplay,
        userAnswer:
          chosenIdx >= 0 && chosenIdx < options.length
            ? `${OPTION_LETTERS[chosenIdx]}. ${options[chosenIdx]}`
            : 'Chưa trả lời',
        correctAnswer: `${OPTION_LETTERS[correctIdx]}. ${options[correctIdx]}`,
        spokenSentence: q.spokenAnswer,
        explanationVi: q.explanationVi,
        partLabel: q.partLabel,
      });
    }
  }

  const totalCount = paper.length;
  const rawScore10 = totalCount === 0 ? 0 : (correctCount / totalCount) * 10;
  const examScore10 = Math.round(rawScore10 * 10) / 10;
  const examPassed = examScore10 >= 5.0;

  const partOrder: MockQuestionKind[] = ['signs', 'mcq', 'communication', 'scramble'];
  const partBreakdown: MockPartBreakdown[] = partOrder.map((partKey) => {
    const entry = partMap[partKey];
    const maxScorePart = totalCount === 0 ? 0 : Math.round(((entry.total / totalCount) * 10) * 10) / 10;
    const scoreOutOf10Part =
      totalCount === 0 ? 0 : Math.round(((entry.correct / totalCount) * 10) * 10) / 10;
    return {
      partKey,
      label: entry.label,
      correct: entry.correct,
      total: entry.total,
      scoreOutOf10Part,
      maxScorePart,
    };
  });

  return {
    examScore10,
    examPassed,
    scorePoints: Math.round(examScore10 * 100),
    correctCount,
    totalCount,
    partBreakdown,
    attempts,
  };
}

/**
 * Survival Challenge speed scaling:
 * Starts at 15.0s for questions 1-5, steps down by 1.5s every 5 questions down to 7.5s.
 */
export function getSurvivalTimeLimit(answeredCount: number): number {
  const tier = Math.floor(Math.max(0, answeredCount) / 5);
  return Math.max(7.5, 15 - tier * 1.5);
}

export function getSurvivalSpeedMultiplier(answeredCount: number): number {
  const timeLimit = getSurvivalTimeLimit(answeredCount);
  return Math.round((15 / timeLimit) * 10) / 10;
}

export function calculateSurvivalScore(
  remainingSeconds: number,
  maxSeconds: number,
  comboAfterHit: number,
  answeredCount: number
): number {
  const clamped = Math.max(0, Math.min(maxSeconds, remainingSeconds));
  const speedTierBonus = Math.floor(Math.max(0, answeredCount) / 5) * 25;
  const reactionBonus = Math.round((clamped / Math.max(1, maxSeconds)) * 120);
  const streakBonus = Math.min(150, Math.max(0, comboAfterHit - 1) * 20);
  return 100 + speedTierBonus + reactionBonus + streakBonus;
}

/**
 * Builds a unified shuffled deck of 4-option questions (MCQ + Signs + Communication)
 * for Survival Challenge, respecting level and cognitive filter.
 */
export function buildSurvivalDeck(
  bank: QuestionBank,
  level: ExamLevel,
  cognitiveFilter: CognitiveFilter,
  rng: () => number = Math.random
): SurvivalQuestion[] {
  const mcqs: McqQuestion[] = filterByLevelAndCognitive(bank.mcq, level, cognitiveFilter);
  const signs: SignMatchItem[] = filterByLevelAndCognitive(bank.signs, level, cognitiveFilter);
  const comms: CommMatchItem[] = filterByLevelAndCognitive(
    bank.communication,
    level,
    cognitiveFilter
  );

  const allLevelSignMeanings = bank.signs
    .filter((s) => s.level === level)
    .map((s) => s.meaningEn);
  const allLevelCommResponses = bank.communication
    .filter((c) => c.level === level)
    .map((c) => c.response);

  const deck: SurvivalQuestion[] = [];

  for (const q of mcqs) {
    deck.push({
      id: `surv-mcq-${q.id}`,
      sourceKind: 'mcq',
      partLabel: 'Part III · Ngữ pháp & Từ vựng',
      topic: q.topic,
      cognitive: q.cognitive,
      prompt: q.prompt,
      options: q.options,
      answerIndex: q.answerIndex,
      spokenPrompt: formatPromptForSpeech(q.prompt),
      spokenSentence: q.fullSentence,
      explanationVi: q.explanationVi,
    });
  }

  for (const s of signs) {
    const { options, answerIndex } = buildFourDistinctOptions(
      s.meaningEn,
      allLevelSignMeanings,
      rng
    );
    deck.push({
      id: `surv-sign-${s.id}`,
      sourceKind: 'signs',
      partLabel: 'Part II · Biển báo',
      topic: 'Đọc hiểu biển báo',
      cognitive: s.cognitive,
      prompt: 'Biển báo / thông báo sau có ý nghĩa nào đúng nhất?',
      signItem: s,
      options,
      answerIndex,
      spokenPrompt: `${s.signHeadline}. ${s.signSubtext}`,
      spokenSentence: s.spokenSentence,
      explanationVi: s.explanationVi,
    });
  }

  const seenComm = new Set<string>();
  for (const c of comms) {
    const cleanPrompt = c.prompt.replace(/\s*\(Đề\s*\d+\)\s*$/i, '').trim();
    const dedupKey = `${normalizeText(cleanPrompt)}|${normalizeText(c.response)}`;
    if (seenComm.has(dedupKey)) continue;
    seenComm.add(dedupKey);

    const { options, answerIndex } = buildFourDistinctOptions(
      c.response,
      allLevelCommResponses,
      rng
    );
    deck.push({
      id: `surv-comm-${c.id}`,
      sourceKind: 'communication',
      partLabel: level === 'A1' ? 'Part VI · Giao tiếp' : 'Part VI–VII · Giao tiếp',
      topic: 'Tình huống giao tiếp',
      cognitive: c.cognitive,
      prompt: cleanPrompt,
      options,
      answerIndex,
      spokenPrompt: cleanPrompt,
      spokenSentence: c.spokenSentence,
      explanationVi: c.explanationVi,
    });
  }

  return shuffleArray(deck, rng);
}
