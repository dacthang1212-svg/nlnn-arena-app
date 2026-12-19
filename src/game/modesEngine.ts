import {
  AttemptRecord,
  CognitiveFilter,
  CognitiveLevel,
  CommMatchItem,
  ExamLevel,
  McqQuestion,
  MockPartBreakdown,
  MockSkillBreakdown,
  MockSkillKey,
  QuestionBank,
  SignMatchItem,
} from '../types/game';
import {
  LISTENING_SETS,
  READING3_SETS,
  READING4_SETS,
} from '../data/mockExamPassages';
import {
  checkScrambleAnswer,
  filterByLevelAndCognitive,
  formatPromptForSpeech,
  shuffleArray,
} from './engine';
import {
  buildSharedFiveOptions,
  cleanCommPrompt,
  selectCohesiveCommSet,
} from './commMatching';
import {
  buildSharedFiveSignOptions,
  cleanSignMeaning,
  selectCohesiveSignSet,
} from './signMatching';

export type MockQuestionKind =
  | 'listening'
  | 'signs'
  | 'mcq'
  | 'reading3'
  | 'reading4'
  | 'communication'
  | 'scramble';

export interface MockExamSpec {
  level: ExamLevel;
  totalQuestions: number;
  durationMinutes: number;
  durationSec: number;
  partCount: number;
  scoringNoteVi: string;
  summaryLine: string;
}

export const MOCK_EXAM_SPECS: Record<ExamLevel, MockExamSpec> = {
  A1: {
    level: 'A1',
    totalQuestions: 50,
    durationMinutes: 60,
    durationSec: 60 * 60,
    partCount: 7,
    scoringNoteVi: 'Đồng giá 0,2 điểm/câu · Thang 10',
    summaryLine: '50 câu · 60 phút · 7 Part',
  },
  A2: {
    level: 'A2',
    totalQuestions: 70,
    durationMinutes: 75,
    durationSec: 75 * 60,
    partCount: 8,
    scoringNoteVi: 'Phần I, IV, V: 0,2đ · Phần III: 0,15đ · Phần II, VI, VII, VIII: 0,1đ',
    summaryLine: '70 câu · 75 phút · 8 Part',
  },
};

export interface SkillTimeGuideItem {
  skillKey: MockSkillKey;
  label: string;
  shortLabel: string;
  suggestedMinutes: number;
}

export const FIVE_SKILL_TIME_GUIDE: SkillTimeGuideItem[] = [
  { skillKey: 'listening', label: 'Listening', shortLabel: 'Listening', suggestedMinutes: 8 },
  { skillKey: 'reading', label: 'Reading', shortLabel: 'Reading', suggestedMinutes: 12 },
  {
    skillKey: 'vocabGrammar',
    label: 'Vocab-Grammar',
    shortLabel: 'Vocab-Grammar',
    suggestedMinutes: 20,
  },
  {
    skillKey: 'communication',
    label: 'Communication',
    shortLabel: 'Communication',
    suggestedMinutes: 10,
  },
  { skillKey: 'writing', label: 'Writing', shortLabel: 'Writing', suggestedMinutes: 10 },
];

export const MAX_LISTENING_PLAYS = 2;

export interface MockExamQuestion {
  index: number;
  id: string;
  kind: MockQuestionKind;
  partKey: string;
  partNumber: number;
  partLabel: string;
  partShortTitle: string;
  skillKey: MockSkillKey;
  weight: number;
  cognitive: CognitiveLevel;
  topic: string;
  prompt: string;
  options?: string[];
  answerIndex?: number;
  signItem?: SignMatchItem;
  /** Part II Reading 1 shared 5 shuffled Sign/Notice cards (A–E) */
  signOptions?: SignMatchItem[];
  /** Part I Listening audio metadata */
  audioSetId?: string;
  audioTitle?: string;
  audioContextVi?: string;
  audioScript?: string;
  /** Part IV & V Reading passage metadata */
  passageTitle?: string;
  passageInstructionEn?: string;
  passageText?: string;
  /** Part VII / VIII Writing scramble metadata */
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
  skillBreakdown: MockSkillBreakdown[];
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

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E'] as const;

export function roundScore2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Formats a 10-point score cleanly:
 * - 5 -> "5.0"
 * - 7.4 -> "7.4"
 * - 7.45 -> "7.45" (preserves 0.15 A2 weighted increments)
 */
export function formatExamScore10(value: number): string {
  const rounded = roundScore2(value);
  const hundredths = Math.round(rounded * 100) % 10;
  return hundredths === 0 ? rounded.toFixed(1) : rounded.toFixed(2);
}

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
  rng: () => number,
  excludedKeys?: Set<string>
): T[] {
  const shuffled = shuffleArray(items, rng);
  const selected: T[] = [];
  const seen = new Set<string>(excludedKeys ? Array.from(excludedKeys) : []);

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

function pickOneSet<T>(sets: readonly T[], rng: () => number): T {
  const idx = Math.floor(rng() * sets.length);
  return sets[Math.max(0, Math.min(sets.length - 1, idx))];
}

/**
 * Generates an official-matrix Mock Exam paper tailored strictly to A1 or A2:
 *
 * Bậc A1 (50 câu · 60 phút · 7 Part · Đồng giá 0,2đ/câu = 10,0đ):
 * - PART I. LISTENING: 5 câu (5 Hiểu) · 0,2đ
 * - PART II. READING 1 - Biển báo: 5 câu (5 Hiểu) · 0,2đ
 * - PART III. READING 2 - Ngữ pháp & Từ vựng: 20 câu (7 Nhớ, 7 Hiểu, 6 Vận dụng) · 0,2đ
 * - PART IV. READING 3 - Đọc hiểu đoạn văn 1: 5 câu (2 Nhớ, 2 Hiểu, 1 Vận dụng) · 0,2đ
 * - PART V. READING 4 - Đọc điền từ / Đọc hiểu 2: 5 câu (2 Nhớ, 2 Hiểu, 1 Vận dụng) · 0,2đ
 * - PART VI. COMMUNICATION 1 - Giao tiếp: 5 câu (5 Vận dụng) · 0,2đ
 * - PART VII. WRITING - Viết / Sắp xếp câu: 5 câu (2 Nhớ, 2 Hiểu, 1 Vận dụng) · 0,2đ
 *
 * Bậc A2 (70 câu · 75 phút · 8 Part · Trọng số = 10,0đ):
 * - PART I. LISTENING: 5 câu (5 Hiểu) · 0,2đ (1,0đ)
 * - PART II. READING 1 - Biển báo: 5 câu (5 Hiểu) · 0,1đ (0,5đ)
 * - PART III. READING 2 - Ngữ pháp & Từ vựng: 30 câu (15 Nhớ, 5 Hiểu, 10 Vận dụng) · 0,15đ (4,5đ)
 * - PART IV. READING 3 - Đọc hiểu đoạn văn 1: 5 câu (2 Nhớ, 2 Hiểu, 1 Vận dụng) · 0,2đ (1,0đ)
 * - PART V. READING 4 - Đọc điền từ / Đọc hiểu 2: 5 câu (2 Nhớ, 2 Hiểu, 1 Vận dụng) · 0,2đ (1,0đ)
 * - PART VI. COMMUNICATION 1 - Giao tiếp 1: 5 câu (5 Vận dụng) · 0,1đ (0,5đ)
 * - PART VII. COMMUNICATION 2 - Giao tiếp 2: 5 câu (5 Vận dụng) · 0,1đ (0,5đ)
 * - PART VIII. WRITING - Viết / Sắp xếp câu: 10 câu (4 Nhớ, 3 Hiểu, 3 Vận dụng) · 0,1đ (1,0đ)
 */
export function generateMockExamPaper(
  bank: QuestionBank,
  level: ExamLevel,
  rng: () => number = Math.random
): MockExamQuestion[] {
  const isA1 = level === 'A1';

  const levelSigns = bank.signs.filter((s) => s.level === level);
  const levelMcq = bank.mcq.filter((q) => q.level === level);
  const levelComm = bank.communication.filter((c) => c.level === level);
  const levelScramble = bank.scramble.filter((s) => s.level === level);

  const listeningPool = LISTENING_SETS.filter((s) => s.level === level);
  const reading3Pool = READING3_SETS.filter((s) => s.level === level);
  const reading4Pool = READING4_SETS.filter((s) => s.level === level);

  const chosenListening = pickOneSet(listeningPool, rng);
  const chosenReading3 = pickOneSet(reading3Pool, rng);
  const chosenReading4 = pickOneSet(reading4Pool, rng);

  const signSet = selectCohesiveSignSet(levelSigns, rng);
  const selectedSigns = signSet.items;

  const mcqQuotas: Record<CognitiveLevel, number> = isA1
    ? { Nho: 7, Hieu: 7, VanDung: 6 }
    : { Nho: 15, Hieu: 5, VanDung: 10 };
  const selectedMcq = pickByCognitiveQuota(levelMcq, mcqQuotas, rng);

  // Split A2 Communication cleanly into Part VI (Comm 1) & Part VII (Comm 2)
  // and select one cohesive 5-pair official PDF matching table per part
  const commPart6Pool = isA1
    ? levelComm
    : levelComm.filter((c) => c.id.includes('-comm-6-'));
  const commPart7Pool = isA1
    ? []
    : levelComm.filter((c) => c.id.includes('-comm-7-'));

  const commSet1 = selectCohesiveCommSet(
    commPart6Pool.length >= 5 ? commPart6Pool : levelComm,
    rng
  );
  const selectedComm1 = commSet1.items;

  const usedCommPromptKeys = new Set(
    selectedComm1.map((c) => normalizeText(c.prompt))
  );
  const commSet2 = isA1
    ? { setKey: null, items: [] as CommMatchItem[] }
    : selectCohesiveCommSet(
        commPart7Pool.length >= 5 ? commPart7Pool : levelComm,
        rng,
        usedCommPromptKeys
      );
  const selectedComm2 = commSet2.items;

  const scrambleQuotas: Record<CognitiveLevel, number> = isA1
    ? { Nho: 2, Hieu: 2, VanDung: 1 }
    : { Nho: 4, Hieu: 3, VanDung: 3 };
  const selectedScramble = pickByCognitiveQuota(levelScramble, scrambleQuotas, rng);

  const paper: MockExamQuestion[] = [];
  let idx = 0;

  // PART I. LISTENING (5 câu — 5 Hiểu — 0.2đ for both A1 & A2)
  for (const lq of chosenListening.questions) {
    paper.push({
      index: idx++,
      id: `mock-p1-${lq.id}`,
      kind: 'listening',
      partKey: 'part1',
      partNumber: 1,
      partLabel: 'PART I. LISTENING',
      partShortTitle: 'Part I · Listening',
      skillKey: 'listening',
      weight: 0.2,
      cognitive: lq.cognitive,
      topic: `Nghe hiểu · ${chosenListening.title}`,
      prompt: lq.statement,
      options: [...lq.options],
      answerIndex: lq.answerIndex,
      audioSetId: chosenListening.id,
      audioTitle: chosenListening.title,
      audioContextVi: chosenListening.contextVi,
      audioScript: chosenListening.audioScript,
      spokenPrompt: chosenListening.audioScript,
      spokenAnswer: `${lq.statement} — ${lq.options[lq.answerIndex]}`,
      explanationVi: lq.explanationVi,
    });
  }

  // PART II. READING 1 - Biển báo (5 câu — 5 Hiểu — A1: 0.2đ, A2: 0.1đ)
  // Authentic 2-column matching table: 5 descriptions (Câu 6–10) matched to 5 shuffled notices (A–E)
  const sharedSigns = buildSharedFiveSignOptions(selectedSigns, rng);
  for (let i = 0; i < selectedSigns.length; i += 1) {
    const s = selectedSigns[i];
    const cleanPrompt = cleanSignMeaning(s.meaningEn);
    paper.push({
      index: idx++,
      id: `mock-p2-${s.id}`,
      kind: 'signs',
      partKey: 'part2',
      partNumber: 2,
      partLabel: 'PART II. READING 1 · Biển báo',
      partShortTitle: 'Part II · Biển báo',
      skillKey: 'reading',
      weight: isA1 ? 0.2 : 0.1,
      cognitive: s.cognitive,
      topic: 'Nối câu mô tả với biển báo / thông báo phù hợp (A–E)',
      prompt: cleanPrompt,
      options: [...sharedSigns.optionLabels],
      signOptions: [...sharedSigns.signOptions],
      answerIndex: sharedSigns.answerIndices[i],
      signItem: s,
      spokenPrompt: cleanPrompt,
      spokenAnswer: s.spokenSentence,
      explanationVi: s.explanationVi,
    });
  }

  // PART III. READING 2 - Ngữ pháp & Từ vựng (A1: 20 câu x 0.2đ, A2: 30 câu x 0.15đ)
  for (const q of selectedMcq) {
    paper.push({
      index: idx++,
      id: `mock-p3-${q.id}`,
      kind: 'mcq',
      partKey: 'part3',
      partNumber: 3,
      partLabel: 'PART III. READING 2 · Ngữ pháp & Từ vựng',
      partShortTitle: 'Part III · Ngữ pháp – Từ vựng',
      skillKey: 'vocabGrammar',
      weight: isA1 ? 0.2 : 0.15,
      cognitive: q.cognitive,
      topic: q.topic,
      prompt: q.prompt,
      options: [...q.options],
      answerIndex: q.answerIndex,
      spokenPrompt: formatPromptForSpeech(q.prompt),
      spokenAnswer: q.fullSentence,
      explanationVi: q.explanationVi,
    });
  }

  // PART IV. READING 3 - Đọc hiểu đoạn văn 1 (5 câu: 2N/2H/1VD — 0.2đ for both A1 & A2)
  for (const rq of chosenReading3.questions) {
    paper.push({
      index: idx++,
      id: `mock-p4-${rq.id}`,
      kind: 'reading3',
      partKey: 'part4',
      partNumber: 4,
      partLabel: 'PART IV. READING 3 · Đọc hiểu đoạn văn 1',
      partShortTitle: 'Part IV · Reading 3',
      skillKey: 'reading',
      weight: 0.2,
      cognitive: rq.cognitive,
      topic: `Đọc hiểu đoạn văn · ${chosenReading3.title}`,
      prompt: rq.prompt,
      options: [...rq.options],
      answerIndex: rq.answerIndex,
      passageTitle: chosenReading3.title,
      passageInstructionEn: chosenReading3.instructionEn,
      passageText: chosenReading3.passage,
      spokenPrompt: rq.prompt,
      spokenAnswer: `${rq.prompt} ${rq.options[rq.answerIndex]}`,
      explanationVi: rq.explanationVi,
    });
  }

  // PART V. READING 4 - Đọc điền từ / Đọc hiểu 2 (5 câu: 2N/2H/1VD — 0.2đ for both A1 & A2)
  for (const cq of chosenReading4.questions) {
    paper.push({
      index: idx++,
      id: `mock-p5-${cq.id}`,
      kind: 'reading4',
      partKey: 'part5',
      partNumber: 5,
      partLabel: 'PART V. READING 4 · Đọc điền từ',
      partShortTitle: 'Part V · Reading 4',
      skillKey: 'reading',
      weight: 0.2,
      cognitive: cq.cognitive,
      topic: `Đọc điền khuyết · ${chosenReading4.title}`,
      prompt: cq.prompt,
      options: [...cq.options],
      answerIndex: cq.answerIndex,
      passageTitle: chosenReading4.title,
      passageInstructionEn: chosenReading4.instructionEn,
      passageText: chosenReading4.passage,
      spokenPrompt: formatPromptForSpeech(cq.prompt),
      spokenAnswer: cq.options[cq.answerIndex],
      explanationVi: cq.explanationVi,
    });
  }

  // PART VI. COMMUNICATION 1 (5 câu: 5 Vận dụng — A1: 0.2đ, A2: 0.1đ)
  // Authentic 2-column matching table: all 5 questions share the same 5 shuffled A–E answers
  const sharedComm1 = buildSharedFiveOptions(selectedComm1, rng);
  for (let i = 0; i < selectedComm1.length; i += 1) {
    const c = selectedComm1[i];
    const cleanPrompt = cleanCommPrompt(c.prompt);
    paper.push({
      index: idx++,
      id: `mock-p6-${c.id}`,
      kind: 'communication',
      partKey: 'part6',
      partNumber: 6,
      partLabel: isA1
        ? 'PART VI. COMMUNICATION · Giao tiếp'
        : 'PART VI. COMMUNICATION 1 · Giao tiếp 1',
      partShortTitle: isA1 ? 'Part VI · Giao tiếp' : 'Part VI · Giao tiếp 1',
      skillKey: 'communication',
      weight: isA1 ? 0.2 : 0.1,
      cognitive: c.cognitive,
      topic: isA1 ? 'Nối câu hỏi với câu trả lời phù hợp (A–E)' : 'Giao tiếp 1 · Nối cặp câu hỏi – đáp án (A–E)',
      prompt: cleanPrompt,
      options: [...sharedComm1.options],
      answerIndex: sharedComm1.answerIndices[i],
      spokenPrompt: cleanPrompt,
      spokenAnswer: c.spokenSentence,
      explanationVi: c.explanationVi,
    });
  }

  // PART VII. COMMUNICATION 2 (A2 ONLY — 5 câu: 5 Vận dụng — 0.1đ)
  if (!isA1) {
    const sharedComm2 = buildSharedFiveOptions(selectedComm2, rng);
    for (let i = 0; i < selectedComm2.length; i += 1) {
      const c = selectedComm2[i];
      const cleanPrompt = cleanCommPrompt(c.prompt);
      paper.push({
        index: idx++,
        id: `mock-p7-${c.id}`,
        kind: 'communication',
        partKey: 'part7',
        partNumber: 7,
        partLabel: 'PART VII. COMMUNICATION 2 · Giao tiếp 2',
        partShortTitle: 'Part VII · Giao tiếp 2',
        skillKey: 'communication',
        weight: 0.1,
        cognitive: c.cognitive,
        topic: 'Giao tiếp 2 · Nối cặp câu hỏi – đáp án (A–E)',
        prompt: cleanPrompt,
        options: [...sharedComm2.options],
        answerIndex: sharedComm2.answerIndices[i],
        spokenPrompt: cleanPrompt,
        spokenAnswer: c.spokenSentence,
        explanationVi: c.explanationVi,
      });
    }
  }

  // PART VII (A1) / PART VIII (A2). WRITING - Sắp xếp câu
  // A1: 5 câu (2N/2H/1VD) x 0.2đ | A2: 10 câu (4N/3H/3VD) x 0.1đ
  const writingPartKey = isA1 ? 'part7' : 'part8';
  const writingPartNumber = isA1 ? 7 : 8;
  const writingPartLabel = isA1
    ? 'PART VII. WRITING · Viết / Sắp xếp câu'
    : 'PART VIII. WRITING · Viết / Sắp xếp câu';
  const writingShortTitle = isA1 ? 'Part VII · Viết câu' : 'Part VIII · Viết câu';

  for (const sc of selectedScramble) {
    paper.push({
      index: idx++,
      id: `mock-w-${sc.id}`,
      kind: 'scramble',
      partKey: writingPartKey,
      partNumber: writingPartNumber,
      partLabel: writingPartLabel,
      partShortTitle: writingShortTitle,
      skillKey: 'writing',
      weight: isA1 ? 0.2 : 0.1,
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
  const partMap = new Map<
    string,
    {
      partKey: string;
      skillKey: MockSkillKey;
      label: string;
      weightPerQuestion: number;
      correct: number;
      total: number;
      rawScore: number;
      rawMax: number;
    }
  >();

  const skillMap = new Map<
    MockSkillKey,
    {
      skillKey: MockSkillKey;
      label: string;
      suggestedMinutes: number;
      correct: number;
      total: number;
      rawScore: number;
      rawMax: number;
    }
  >();

  for (const guide of FIVE_SKILL_TIME_GUIDE) {
    skillMap.set(guide.skillKey, {
      skillKey: guide.skillKey,
      label: guide.label,
      suggestedMinutes: guide.suggestedMinutes,
      correct: 0,
      total: 0,
      rawScore: 0,
      rawMax: 0,
    });
  }

  const attempts: AttemptRecord[] = [];
  let correctCount = 0;
  let totalRawScore = 0;

  for (const q of paper) {
    const ans = answers[q.id];
    const weight = q.weight;

    if (!partMap.has(q.partKey)) {
      partMap.set(q.partKey, {
        partKey: q.partKey,
        skillKey: q.skillKey,
        label: q.partLabel,
        weightPerQuestion: weight,
        correct: 0,
        total: 0,
        rawScore: 0,
        rawMax: 0,
      });
    }
    const partEntry = partMap.get(q.partKey)!;
    partEntry.total += 1;
    partEntry.rawMax += weight;

    const skillEntry = skillMap.get(q.skillKey)!;
    skillEntry.total += 1;
    skillEntry.rawMax += weight;

    let isCorrect = false;

    if (q.kind === 'scramble') {
      const words = ans && ans.kind === 'scramble' ? ans.words : [];
      const built = words.join(' ').trim();
      const target = q.scrambleTarget ?? '';
      isCorrect = built.length > 0 && checkScrambleAnswer(words, target);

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
      const options = q.options ?? [];
      const correctIdx = q.answerIndex ?? 0;
      const chosenIdx = ans && ans.kind === 'choice' ? ans.chosenIndex : -1;
      isCorrect = chosenIdx === correctIdx;

      const questionDisplay =
        q.kind === 'signs'
          ? q.signOptions && q.signOptions.length > 0
            ? `[Biển báo] ${q.prompt}`
            : q.signItem
            ? `[Biển báo] ${q.signItem.signHeadline} — ${q.signItem.signSubtext}`
            : q.prompt
          : q.kind === 'listening'
          ? `[Listening · ${q.audioTitle ?? 'Audio'}] ${q.prompt}`
          : q.kind === 'reading3' || q.kind === 'reading4'
          ? `[${q.passageTitle ?? q.partShortTitle}] ${q.prompt}`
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
        correctAnswer: `${OPTION_LETTERS[correctIdx]}. ${options[correctIdx] ?? ''}`,
        spokenSentence: q.spokenAnswer,
        explanationVi: q.explanationVi,
        partLabel: q.partLabel,
      });
    }

    if (isCorrect) {
      correctCount += 1;
      totalRawScore += weight;
      partEntry.correct += 1;
      partEntry.rawScore += weight;
      skillEntry.correct += 1;
      skillEntry.rawScore += weight;
    }
  }

  const totalCount = paper.length;
  const examScore10 = totalCount === 0 ? 0 : roundScore2(totalRawScore);
  const examPassed = examScore10 >= 5.0;

  const partBreakdown: MockPartBreakdown[] = Array.from(partMap.values()).map((entry) => ({
    partKey: entry.partKey,
    skillKey: entry.skillKey,
    label: entry.label,
    weightPerQuestion: entry.weightPerQuestion,
    correct: entry.correct,
    total: entry.total,
    scoreOutOf10Part: roundScore2(entry.rawScore),
    maxScorePart: roundScore2(entry.rawMax),
  }));

  const skillBreakdown: MockSkillBreakdown[] = FIVE_SKILL_TIME_GUIDE.map((guide) => {
    const entry = skillMap.get(guide.skillKey)!;
    return {
      skillKey: entry.skillKey,
      label: entry.label,
      suggestedMinutes: entry.suggestedMinutes,
      correct: entry.correct,
      total: entry.total,
      scoreOutOf10: roundScore2(entry.rawScore),
      maxScore: roundScore2(entry.rawMax),
    };
  });

  return {
    examScore10,
    examPassed,
    scorePoints: Math.round(examScore10 * 100),
    correctCount,
    totalCount,
    partBreakdown,
    skillBreakdown,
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
