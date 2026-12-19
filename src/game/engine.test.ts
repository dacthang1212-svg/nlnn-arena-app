import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildGameSummary,
  calculateBalloonScore,
  calculateMatchPairScore,
  calculateScrambleScore,
  calculateSpeedQuizScore,
  checkScrambleAnswer,
  computeCognitiveStats,
  createScrambledTiles,
  filterByLevelAndCognitive,
  formatPromptForSpeech,
  getHighScoreKey,
} from './engine';
import {
  mergeQuestionBanks,
  parseImportedContent,
  SAMPLE_CSV_TEMPLATE,
  SAMPLE_JSON_TEMPLATE,
} from './importer';
import { DEFAULT_QUESTION_BANK } from '../data/questionBank';
import { AttemptRecord } from '../types/game';
import {
  buildSurvivalDeck,
  calculateSurvivalScore,
  FIVE_SKILL_TIME_GUIDE,
  formatExamScore10,
  generateMockExamPaper,
  getSurvivalSpeedMultiplier,
  getSurvivalTimeLimit,
  gradeMockExam,
  MOCK_EXAM_SPECS,
  MockExamAnswer,
  roundScore2,
} from './modesEngine';
import {
  filterAndSortPersonalRecords,
  formatDurationShort,
  formatRecordDateTime,
  getAvatarInitials,
  getDisplayName,
  getGreetingHeadline,
  recordPersonalRecordEntry,
  renameUserLeaderboardEntries,
  upsertBestLeaderboardEntry,
  validateStudentName,
} from './profile';
import { resolveBlankSlotValues, splitPromptByBlanks } from './blankRenderer';
import {
  GRAMMAR_SECTIONS,
  GRAMMAR_TOPICS,
  matchGrammarTopicForQuestion,
} from '../data/grammarKnowledge';
import {
  BOSS_COMBO_HEAL_AMOUNT,
  BOSS_COUNTER_DAMAGE,
  BOSS_CRIT_DAMAGE,
  BOSS_MAX_HP,
  BOSS_NORMAL_DAMAGE,
  createInitialBossState,
  getBossIdentity,
  isCriticalHitWindow,
  resolveBossTurn,
  STUDENT_MAX_HP,
} from './bossEngine';
import {
  buildBossFloatingPopups,
  computeProgressPercent,
  getComboAuraTier,
  isComboFireActive,
  shouldCelebrateWithConfetti,
} from './animations';
import {
  advanceListeningSegmentOnEnd,
  createInitialListeningState,
  estimateSegmentDurationMs,
  isSharedListeningPassage,
  LISTENING_PLAYBACK_RATES,
  setListeningRate,
  splitListeningScript,
  stepListeningSegment,
  stopListeningPlayback,
  toggleListeningPlayPause,
} from './listeningPlayer';
import { LISTENING_SETS, READING4_SETS } from '../data/mockExamPassages';
import {
  formatPart5PromptForDisplay,
  getClozeFilledWord,
  parseClozePassage,
  resolveClozeQuestionIndex,
} from './clozeParser';
import {
  buildSharedFiveOptions,
  COMM_OPTION_LETTERS,
  computeAnswerPairings,
  extractCommSetKey,
  groupCommItemsBySet,
  selectCohesiveCommSet,
} from './commMatching';
import {
  buildSharedFiveSignOptions,
  cleanSignMeaning,
  computeSignPairings,
  extractSignSetKey,
  groupSignItemsBySet,
  selectCohesiveSignSet,
  SIGN_OPTION_LETTERS,
} from './signMatching';

test('default question bank matches official A1 and A2 2025 PDF exam matrices', () => {
  // Official A1 2025 PDF exam matrix counts (205 total)
  assert.equal(filterByLevelAndCognitive(DEFAULT_QUESTION_BANK.mcq, 'A1', 'Nho').length, 42);
  assert.equal(filterByLevelAndCognitive(DEFAULT_QUESTION_BANK.mcq, 'A1', 'Hieu').length, 42);
  assert.equal(filterByLevelAndCognitive(DEFAULT_QUESTION_BANK.mcq, 'A1', 'VanDung').length, 36);
  assert.equal(filterByLevelAndCognitive(DEFAULT_QUESTION_BANK.signs, 'A1', 'Hieu').length, 25);
  assert.equal(
    filterByLevelAndCognitive(DEFAULT_QUESTION_BANK.communication, 'A1', 'VanDung').length,
    30
  );
  assert.equal(filterByLevelAndCognitive(DEFAULT_QUESTION_BANK.scramble, 'A1', 'Nho').length, 12);
  assert.equal(filterByLevelAndCognitive(DEFAULT_QUESTION_BANK.scramble, 'A1', 'Hieu').length, 12);
  assert.equal(filterByLevelAndCognitive(DEFAULT_QUESTION_BANK.scramble, 'A1', 'VanDung').length, 6);

  // Official A2 2025 PDF exam matrix counts (370 total)
  assert.equal(filterByLevelAndCognitive(DEFAULT_QUESTION_BANK.mcq, 'A2', 'Nho').length, 100);
  assert.equal(filterByLevelAndCognitive(DEFAULT_QUESTION_BANK.mcq, 'A2', 'Hieu').length, 35);
  assert.equal(filterByLevelAndCognitive(DEFAULT_QUESTION_BANK.mcq, 'A2', 'VanDung').length, 70);
  assert.equal(filterByLevelAndCognitive(DEFAULT_QUESTION_BANK.signs, 'A2', 'Hieu').length, 35);
  assert.equal(
    filterByLevelAndCognitive(DEFAULT_QUESTION_BANK.communication, 'A2', 'VanDung').length,
    70
  );
  assert.equal(filterByLevelAndCognitive(DEFAULT_QUESTION_BANK.scramble, 'A2', 'Nho').length, 24);
  assert.equal(filterByLevelAndCognitive(DEFAULT_QUESTION_BANK.scramble, 'A2', 'Hieu').length, 18);
  assert.equal(
    filterByLevelAndCognitive(DEFAULT_QUESTION_BANK.scramble, 'A2', 'VanDung').length,
    18
  );

  // Integrity checks across all A1 & A2 items
  const seenIds = new Set<string>();
  const assertUniqueId = (id: string) => {
    assert.ok(!seenIds.has(id), `Duplicate id detected: ${id}`);
    seenIds.add(id);
  };

  for (const q of DEFAULT_QUESTION_BANK.mcq) {
    assertUniqueId(q.id);
    assert.equal(q.options.length, 4, `Expected 4 options on ${q.id}`);
    assert.ok(q.answerIndex >= 0 && q.answerIndex <= 3, `Invalid answerIndex on ${q.id}`);
    assert.ok(q.explanationVi.trim().length > 0, `Missing explanationVi on ${q.id}`);
    assert.ok(q.fullSentence.trim().length > 0, `Missing fullSentence on ${q.id}`);
  }

  for (const s of DEFAULT_QUESTION_BANK.signs) {
    assertUniqueId(s.id);
    assert.ok(s.signHeadline.trim().length > 0, `Missing signHeadline on ${s.id}`);
    assert.ok(s.meaningEn.trim().length > 0, `Missing meaningEn on ${s.id}`);
    assert.ok(s.spokenSentence.trim().length > 0, `Missing spokenSentence on ${s.id}`);
    assert.ok(s.explanationVi.trim().length > 0, `Missing explanationVi on ${s.id}`);
  }

  for (const c of DEFAULT_QUESTION_BANK.communication) {
    assertUniqueId(c.id);
    assert.ok(c.prompt.trim().length > 0, `Missing prompt on ${c.id}`);
    assert.ok(c.response.trim().length > 0, `Missing response on ${c.id}`);
    assert.ok(c.spokenSentence.trim().length > 0, `Missing spokenSentence on ${c.id}`);
    assert.ok(c.explanationVi.trim().length > 0, `Missing explanationVi on ${c.id}`);
  }

  for (const sc of DEFAULT_QUESTION_BANK.scramble) {
    assertUniqueId(sc.id);
    assert.ok(sc.targetSentence.trim().split(/\s+/).length >= 3, `Too few words on ${sc.id}`);
    assert.ok(sc.hintVi.trim().length > 0, `Missing hintVi on ${sc.id}`);
    assert.ok(sc.explanationVi.trim().length > 0, `Missing explanationVi on ${sc.id}`);
  }
});

test('scoring formulas reward combo and speed accurately', () => {
  assert.equal(calculateBalloonScore(1), 100);
  assert.equal(calculateBalloonScore(3), 150);
  assert.equal(calculateBalloonScore(5), 200);

  const fastScore = calculateSpeedQuizScore(11, 12, 2);
  const slowScore = calculateSpeedQuizScore(2, 12, 2);
  assert.ok(fastScore > slowScore, 'Faster answers must score higher');

  assert.equal(calculateMatchPairScore(1), 100);
  assert.equal(calculateMatchPairScore(3), 150);

  const noHint = calculateScrambleScore(20, 25, 0);
  const withHint = calculateScrambleScore(20, 25, 2);
  assert.ok(noHint > withHint, 'Using hints should reduce score');
});

test('sentence scramble always shuffles order and validates ignoring case/punctuation', () => {
  const sentence = 'We are going to visit Hue next month';
  const tiles = createScrambledTiles(sentence, () => 0.99);
  assert.equal(tiles.length, 8);
  assert.notEqual(
    tiles.map((t) => t.word).join(' '),
    sentence,
    'Scrambled tiles should not stay in identical order'
  );

  assert.equal(
    checkScrambleAnswer(['we', 'are', 'going', 'to', 'visit', 'Hue', 'next', 'month'], sentence),
    true
  );
  assert.equal(
    checkScrambleAnswer(['We', 'going', 'are', 'to', 'visit', 'Hue', 'next', 'month'], sentence),
    false
  );
});

test('cognitive stats and game summary calculate accuracy and personal records', () => {
  const attempts: AttemptRecord[] = [
    {
      id: '1',
      cognitive: 'Nho',
      isCorrect: true,
      questionText: 'Q1',
      userAnswer: 'is',
      correctAnswer: 'is',
      spokenSentence: 'She is a student.',
      explanationVi: 'Exp 1',
    },
    {
      id: '2',
      cognitive: 'Nho',
      isCorrect: false,
      questionText: 'Q2',
      userAnswer: 'are',
      correctAnswer: 'is',
      spokenSentence: 'He is tall.',
      explanationVi: 'Exp 2',
    },
    {
      id: '3',
      cognitive: 'VanDung',
      isCorrect: true,
      questionText: 'Q3',
      userAnswer: 'safer',
      correctAnswer: 'safer',
      spokenSentence: 'Train is safer.',
      explanationVi: 'Exp 3',
    },
  ];

  const stats = computeCognitiveStats(attempts);
  assert.equal(stats.find((s) => s.cognitive === 'Nho')?.accuracy, 50);
  assert.equal(stats.find((s) => s.cognitive === 'Hieu')?.total, 0);
  assert.equal(stats.find((s) => s.cognitive === 'VanDung')?.accuracy, 100);

  const key = getHighScoreKey('bossBattle', 'A1');
  const { summary, updatedHighScores } = buildGameSummary({
    mode: 'bossBattle',
    level: 'A1',
    cognitiveFilter: 'ALL',
    score: 950,
    bestCombo: 4,
    attempts,
    durationSec: 42,
    completedReason: 'finished',
    highScores: { [key]: 700 },
  });

  assert.equal(summary.isNewRecord, true);
  assert.equal(summary.personalBest, 950);
  assert.equal(updatedHighScores[key], 950);
  assert.equal(summary.mistakes.length, 1);
  assert.equal(summary.accuracy, 67);
});

test('importer parses valid JSON and CSV templates and rejects malformed inputs', () => {
  const jsonRes = parseImportedContent(SAMPLE_JSON_TEMPLATE, 'json');
  assert.equal(jsonRes.errors.length, 0);
  assert.equal(jsonRes.addedCount, 4);
  assert.equal(jsonRes.added.mcq.length, 1);
  assert.equal(jsonRes.added.signs.length, 1);
  assert.equal(jsonRes.added.communication.length, 1);
  assert.equal(jsonRes.added.scramble.length, 1);

  const csvRes = parseImportedContent(SAMPLE_CSV_TEMPLATE, 'csv');
  assert.equal(csvRes.errors.length, 0);
  assert.equal(csvRes.addedCount, 3);
  assert.equal(csvRes.added.mcq[0].answerIndex, 2);

  const emptyRes = parseImportedContent('', 'json');
  assert.ok(emptyRes.errors.length > 0);
  assert.equal(emptyRes.addedCount, 0);

  const merged = mergeQuestionBanks(DEFAULT_QUESTION_BANK, jsonRes.added);
  assert.equal(merged.mcq.length, DEFAULT_QUESTION_BANK.mcq.length + 1);
});

test('formatPromptForSpeech converts blanks and dialogue dashes cleanly for TTS', () => {
  assert.equal(
    formatPromptForSpeech('Look at those dark clouds! It _____ rain very soon.'),
    'Look at those dark clouds! It, blank, rain very soon.'
  );
  assert.equal(
    formatPromptForSpeech('_____ is your favorite subject? — English.'),
    'blank, is your favorite subject?. English.'
  );
  assert.equal(
    formatPromptForSpeech('She is very good at _____.'),
    'She is very good at, blank.'
  );
});

test('MockExam generator builds exact official A1 (50q · 60m · 7 Parts) and A2 (70q · 75m · 8 Parts) matrices', () => {
  const countCog = (items: readonly { cognitive: string }[]) => ({
    Nho: items.filter((q) => q.cognitive === 'Nho').length,
    Hieu: items.filter((q) => q.cognitive === 'Hieu').length,
    VanDung: items.filter((q) => q.cognitive === 'VanDung').length,
  });

  // 1. Official A1 Matrix: 50 questions, 60 minutes, 7 Parts, uniform 0.2 pts/question
  assert.equal(MOCK_EXAM_SPECS.A1.totalQuestions, 50);
  assert.equal(MOCK_EXAM_SPECS.A1.durationMinutes, 60);
  assert.equal(MOCK_EXAM_SPECS.A1.partCount, 7);

  const a1Paper = generateMockExamPaper(DEFAULT_QUESTION_BANK, 'A1');
  assert.equal(a1Paper.length, 50);
  assert.equal(
    roundScore2(a1Paper.reduce((sum, q) => sum + q.weight, 0)),
    10.0,
    'A1 total weights must equal 10.0'
  );
  assert.ok(a1Paper.every((q) => q.weight === 0.2), 'Every A1 question must weigh 0.2 pts');

  const a1Part1 = a1Paper.filter((q) => q.partKey === 'part1');
  const a1Part2 = a1Paper.filter((q) => q.partKey === 'part2');
  const a1Part3 = a1Paper.filter((q) => q.partKey === 'part3');
  const a1Part4 = a1Paper.filter((q) => q.partKey === 'part4');
  const a1Part5 = a1Paper.filter((q) => q.partKey === 'part5');
  const a1Part6 = a1Paper.filter((q) => q.partKey === 'part6');
  const a1Part7 = a1Paper.filter((q) => q.partKey === 'part7');

  assert.equal(a1Part1.length, 5);
  assert.deepEqual(countCog(a1Part1), { Nho: 0, Hieu: 5, VanDung: 0 });
  assert.ok(a1Part1.every((q) => q.kind === 'listening' && Boolean(q.audioScript)));

  assert.equal(a1Part2.length, 5);
  assert.deepEqual(countCog(a1Part2), { Nho: 0, Hieu: 5, VanDung: 0 });
  assert.ok(a1Part2.every((q) => q.kind === 'signs' && Boolean(q.signItem?.imageUrl)));

  assert.equal(a1Part3.length, 20);
  assert.deepEqual(countCog(a1Part3), { Nho: 7, Hieu: 7, VanDung: 6 });

  assert.equal(a1Part4.length, 5);
  assert.deepEqual(countCog(a1Part4), { Nho: 2, Hieu: 2, VanDung: 1 });
  assert.ok(a1Part4.every((q) => q.kind === 'reading3' && Boolean(q.passageText)));

  assert.equal(a1Part5.length, 5);
  assert.deepEqual(countCog(a1Part5), { Nho: 2, Hieu: 2, VanDung: 1 });
  assert.ok(a1Part5.every((q) => q.kind === 'reading4' && Boolean(q.passageText)));

  assert.equal(a1Part6.length, 5);
  assert.deepEqual(countCog(a1Part6), { Nho: 0, Hieu: 0, VanDung: 5 });

  assert.equal(a1Part7.length, 5);
  assert.deepEqual(countCog(a1Part7), { Nho: 2, Hieu: 2, VanDung: 1 });
  assert.ok(a1Part7.every((q) => q.kind === 'scramble' && Boolean(q.scrambleTarget)));

  // 2. Official A2 Matrix: 70 questions, 75 minutes, 8 Parts, weighted scoring = 10.0 pts
  assert.equal(MOCK_EXAM_SPECS.A2.totalQuestions, 70);
  assert.equal(MOCK_EXAM_SPECS.A2.durationMinutes, 75);
  assert.equal(MOCK_EXAM_SPECS.A2.partCount, 8);

  const a2Paper = generateMockExamPaper(DEFAULT_QUESTION_BANK, 'A2');
  assert.equal(a2Paper.length, 70);
  assert.equal(
    roundScore2(a2Paper.reduce((sum, q) => sum + q.weight, 0)),
    10.0,
    'A2 total weights must equal 10.0'
  );

  const a2Part1 = a2Paper.filter((q) => q.partKey === 'part1');
  const a2Part2 = a2Paper.filter((q) => q.partKey === 'part2');
  const a2Part3 = a2Paper.filter((q) => q.partKey === 'part3');
  const a2Part4 = a2Paper.filter((q) => q.partKey === 'part4');
  const a2Part5 = a2Paper.filter((q) => q.partKey === 'part5');
  const a2Part6 = a2Paper.filter((q) => q.partKey === 'part6');
  const a2Part7 = a2Paper.filter((q) => q.partKey === 'part7');
  const a2Part8 = a2Paper.filter((q) => q.partKey === 'part8');

  assert.equal(a2Part1.length, 5);
  assert.deepEqual(countCog(a2Part1), { Nho: 0, Hieu: 5, VanDung: 0 });
  assert.ok(a2Part1.every((q) => q.weight === 0.2));

  assert.equal(a2Part2.length, 5);
  assert.deepEqual(countCog(a2Part2), { Nho: 0, Hieu: 5, VanDung: 0 });
  assert.ok(a2Part2.every((q) => q.weight === 0.1));

  assert.equal(a2Part3.length, 30);
  assert.deepEqual(countCog(a2Part3), { Nho: 15, Hieu: 5, VanDung: 10 });
  assert.ok(a2Part3.every((q) => q.weight === 0.15));

  assert.equal(a2Part4.length, 5);
  assert.deepEqual(countCog(a2Part4), { Nho: 2, Hieu: 2, VanDung: 1 });
  assert.ok(a2Part4.every((q) => q.weight === 0.2));

  assert.equal(a2Part5.length, 5);
  assert.deepEqual(countCog(a2Part5), { Nho: 2, Hieu: 2, VanDung: 1 });
  assert.ok(a2Part5.every((q) => q.weight === 0.2));

  assert.equal(a2Part6.length, 5);
  assert.deepEqual(countCog(a2Part6), { Nho: 0, Hieu: 0, VanDung: 5 });
  assert.ok(a2Part6.every((q) => q.weight === 0.1));

  assert.equal(a2Part7.length, 5);
  assert.deepEqual(countCog(a2Part7), { Nho: 0, Hieu: 0, VanDung: 5 });
  assert.ok(a2Part7.every((q) => q.weight === 0.1));

  assert.equal(a2Part8.length, 10);
  assert.deepEqual(countCog(a2Part8), { Nho: 4, Hieu: 3, VanDung: 3 });
  assert.ok(a2Part8.every((q) => q.weight === 0.1));

  // Verify every choice question has valid distinct options & answerIndex
  for (const paper of [a1Paper, a2Paper]) {
    for (const q of paper) {
      if (q.kind !== 'scramble') {
        const isFiveOptionMatching = q.kind === 'communication' || q.kind === 'signs';
        const expectedMax = isFiveOptionMatching ? 5 : 4;
        assert.ok(
          q.options && q.options.length >= 2 && q.options.length <= expectedMax,
          `Valid options on ${q.id}`
        );
        if (isFiveOptionMatching) {
          assert.equal(q.options.length, 5, `Matching ${q.id} must have 5 shared A-E options`);
        }
        assert.ok(
          typeof q.answerIndex === 'number' && q.answerIndex >= 0 && q.answerIndex < q.options.length,
          `Valid answerIndex on ${q.id}`
        );
        assert.equal(new Set(q.options).size, q.options.length, `Distinct options expected on ${q.id}`);
      } else {
        assert.ok(q.scrambleTarget && q.scrambleTarget.trim().length > 0, `Missing scrambleTarget on ${q.id}`);
      }
    }
  }
});

test('MockExam grader enforces A1 uniform 0.2 scoring, A2 weighted (0.2 / 0.15 / 0.1) scoring, Pass >= 5.0, and 5-skill breakdown', () => {
  const buildCorrectAnswer = (q: ReturnType<typeof generateMockExamPaper>[number]): MockExamAnswer =>
    q.kind === 'scramble'
      ? { kind: 'scramble', words: (q.scrambleTarget ?? '').split(/\s+/) }
      : { kind: 'choice', chosenIndex: q.answerIndex ?? 0 };

  // 1. A1 Grading (50q * 0.2 = 10.0)
  const a1Paper = generateMockExamPaper(DEFAULT_QUESTION_BANK, 'A1');
  const a1PassAnswers: Record<string, MockExamAnswer> = {};
  for (let i = 0; i < 25; i++) a1PassAnswers[a1Paper[i].id] = buildCorrectAnswer(a1Paper[i]);
  const a1Pass = gradeMockExam(a1Paper, a1PassAnswers);
  assert.equal(a1Pass.correctCount, 25);
  assert.equal(a1Pass.examScore10, 5.0);
  assert.equal(a1Pass.examPassed, true);
  assert.equal(a1Pass.partBreakdown.length, 7);
  assert.equal(a1Pass.skillBreakdown.length, 5);
  assert.equal(
    roundScore2(a1Pass.skillBreakdown.reduce((s, k) => s + k.maxScore, 0)),
    10.0
  );

  const a1FailAnswers: Record<string, MockExamAnswer> = {};
  for (let i = 0; i < 24; i++) a1FailAnswers[a1Paper[i].id] = buildCorrectAnswer(a1Paper[i]);
  const a1Fail = gradeMockExam(a1Paper, a1FailAnswers);
  assert.equal(a1Fail.examScore10, 4.8);
  assert.equal(a1Fail.examPassed, false);

  // 2. A2 Weighted Grading: Part I/IV/V (0.2) = 3.0, Part III (0.15) = 4.5, Part II/VI/VII/VIII (0.1) = 2.5
  const a2Paper = generateMockExamPaper(DEFAULT_QUESTION_BANK, 'A2');

  // Perfect A2 exam = 10.0
  const a2AllAnswers: Record<string, MockExamAnswer> = {};
  for (const q of a2Paper) a2AllAnswers[q.id] = buildCorrectAnswer(q);
  const a2Perfect = gradeMockExam(a2Paper, a2AllAnswers);
  assert.equal(a2Perfect.correctCount, 70);
  assert.equal(a2Perfect.examScore10, 10.0);
  assert.equal(a2Perfect.examPassed, true);
  assert.equal(a2Perfect.partBreakdown.length, 8);
  assert.equal(a2Perfect.skillBreakdown.length, 5);
  assert.equal(a2Perfect.partBreakdown.find((p) => p.partKey === 'part1')?.maxScorePart, 1.0);
  assert.equal(a2Perfect.partBreakdown.find((p) => p.partKey === 'part2')?.maxScorePart, 0.5);
  assert.equal(a2Perfect.partBreakdown.find((p) => p.partKey === 'part3')?.maxScorePart, 4.5);
  assert.equal(a2Perfect.partBreakdown.find((p) => p.partKey === 'part4')?.maxScorePart, 1.0);
  assert.equal(a2Perfect.partBreakdown.find((p) => p.partKey === 'part5')?.maxScorePart, 1.0);
  assert.equal(a2Perfect.partBreakdown.find((p) => p.partKey === 'part6')?.maxScorePart, 0.5);
  assert.equal(a2Perfect.partBreakdown.find((p) => p.partKey === 'part7')?.maxScorePart, 0.5);
  assert.equal(a2Perfect.partBreakdown.find((p) => p.partKey === 'part8')?.maxScorePart, 1.0);

  // Verify A2 5-skill max scores: Listening 1.0 + Reading 2.5 + Vocab-Grammar 4.5 + Comm 1.0 + Writing 1.0 = 10.0
  assert.equal(a2Perfect.skillBreakdown.find((s) => s.skillKey === 'listening')?.maxScore, 1.0);
  assert.equal(a2Perfect.skillBreakdown.find((s) => s.skillKey === 'reading')?.maxScore, 2.5);
  assert.equal(a2Perfect.skillBreakdown.find((s) => s.skillKey === 'vocabGrammar')?.maxScore, 4.5);
  assert.equal(a2Perfect.skillBreakdown.find((s) => s.skillKey === 'communication')?.maxScore, 1.0);
  assert.equal(a2Perfect.skillBreakdown.find((s) => s.skillKey === 'writing')?.maxScore, 1.0);

  // Verify exact fractional 0.15 weight in A2: 1 Part I (0.2) + 1 Part III (0.15) + 1 Part II (0.1) = 0.45
  const sampleWeighted: Record<string, MockExamAnswer> = {};
  const qP1 = a2Paper.find((q) => q.partKey === 'part1')!;
  const qP2 = a2Paper.find((q) => q.partKey === 'part2')!;
  const qP3 = a2Paper.find((q) => q.partKey === 'part3')!;
  sampleWeighted[qP1.id] = buildCorrectAnswer(qP1);
  sampleWeighted[qP2.id] = buildCorrectAnswer(qP2);
  sampleWeighted[qP3.id] = buildCorrectAnswer(qP3);
  const partialA2 = gradeMockExam(a2Paper, sampleWeighted);
  assert.equal(partialA2.examScore10, 0.45);
  assert.equal(partialA2.examPassed, false);
  assert.equal(formatExamScore10(partialA2.examScore10), '0.45');
  assert.equal(formatExamScore10(5.0), '5.0');

  // Verify 5-skill suggested time allocation matches official guide (8 + 12 + 20 + 10 + 10 = 60 min)
  assert.equal(
    FIVE_SKILL_TIME_GUIDE.reduce((sum, item) => sum + item.suggestedMinutes, 0),
    60
  );
});

test('Survival deck builds rich stream and speed escalates from 15s down to 7.5s floor', () => {
  const a1Deck = buildSurvivalDeck(DEFAULT_QUESTION_BANK, 'A1', 'ALL');
  assert.ok(a1Deck.length >= 150, 'A1 survival deck should include MCQ, signs, and comm');
  for (const item of a1Deck) {
    assert.equal(item.options.length, 4);
    assert.ok(item.answerIndex >= 0 && item.answerIndex <= 3);
  }

  assert.equal(getSurvivalTimeLimit(0), 15);
  assert.equal(getSurvivalTimeLimit(5), 13.5);
  assert.equal(getSurvivalTimeLimit(10), 12);
  assert.equal(getSurvivalTimeLimit(35), 7.5);
  assert.equal(getSurvivalTimeLimit(99), 7.5);

  assert.equal(getSurvivalSpeedMultiplier(0), 1);
  assert.equal(getSurvivalSpeedMultiplier(35), 2);

  const fastHighCombo = calculateSurvivalScore(10, 12, 6, 15);
  const slowLowCombo = calculateSurvivalScore(2, 15, 1, 0);
  assert.ok(fastHighCombo > slowLowCombo);
});

test('student profile validation, greeting, initials, and leaderboard personal best syncing work accurately', () => {
  assert.equal(validateStudentName(' ').valid, false);
  assert.equal(validateStudentName('A').valid, false);
  const ok = validateStudentName('  Nguyễn   Minh   Tuấn  ');
  assert.equal(ok.valid, true);
  assert.equal(ok.normalized, 'Nguyễn Minh Tuấn');

  assert.equal(
    getGreetingHeadline({ name: 'Minh Tuấn - K65', isGuest: false, onboardingDone: true }),
    'Xin chào, Minh Tuấn - K65 👋'
  );
  assert.equal(
    getGreetingHeadline({ name: '', isGuest: true, onboardingDone: true }),
    'Chào mừng bạn đến với NLNN Arena 👋'
  );
  assert.equal(
    getDisplayName({ name: '', isGuest: true, onboardingDone: true }),
    'Khách'
  );
  assert.equal(getAvatarInitials('Nguyễn Minh Tuấn'), 'MT');
  assert.equal(getAvatarInitials('Khách'), 'KH');
  assert.equal(formatDurationShort(42), '42 giây');
  assert.equal(formatDurationShort(135), '2p 15s');

  const firstRun = upsertBestLeaderboardEntry([], {
    id: 'user-speedQuiz-A1',
    studentName: 'Minh Tuấn',
    mode: 'speedQuiz',
    level: 'A1',
    score: 1850,
    accuracy: 80,
    durationSec: 92,
    completedAt: 1000,
    isCurrentUser: true,
  });
  assert.equal(firstRun.length, 1);

  // Lower score should NOT overwrite existing personal best
  const lowerRun = upsertBestLeaderboardEntry(firstRun, {
    id: 'user-speedQuiz-A1',
    studentName: 'Minh Tuấn',
    mode: 'speedQuiz',
    level: 'A1',
    score: 1200,
    accuracy: 60,
    durationSec: 70,
    completedAt: 2000,
    isCurrentUser: true,
  });
  assert.equal(lowerRun[0].score, 1850);

  // Higher score MUST replace personal best
  const higherRun = upsertBestLeaderboardEntry(lowerRun, {
    id: 'user-speedQuiz-A1',
    studentName: 'Minh Tuấn',
    mode: 'speedQuiz',
    level: 'A1',
    score: 2450,
    accuracy: 93,
    durationSec: 84,
    completedAt: 3000,
    isCurrentUser: true,
  });
  assert.equal(higherRun.length, 1);
  assert.equal(higherRun[0].score, 2450);

  // Renaming updates all personal entries
  const renamed = renameUserLeaderboardEntries(higherRun, 'Trần Minh Tuấn - CNTT');
  assert.equal(renamed[0].studentName, 'Trần Minh Tuấn - CNTT');
});

test('all 60 official Part II signs (25 A1 + 35 A2) map to real extracted PNG image files on disk', () => {
  assert.equal(DEFAULT_QUESTION_BANK.signs.length, 60);
  for (const sign of DEFAULT_QUESTION_BANK.signs) {
    assert.ok(sign.imageUrl, `Missing imageUrl on sign ${sign.id}`);
    assert.ok(
      sign.imageUrl.startsWith('/assets/signs/') && sign.imageUrl.endsWith('.png'),
      `Unexpected imageUrl format on ${sign.id}: ${sign.imageUrl}`
    );
    const diskPath = path.join(process.cwd(), 'public', sign.imageUrl.replace(/^\//, ''));
    assert.ok(fs.existsSync(diskPath), `Image file missing on disk for ${sign.id}: ${diskPath}`);
    const stat = fs.statSync(diskPath);
    assert.ok(stat.size > 1000, `Image file unexpectedly tiny for ${sign.id}: ${stat.size} bytes`);
  }
});

test('Grammar knowledge hub covers all 4 exam sections and smart matcher links questions accurately', () => {
  assert.equal(GRAMMAR_SECTIONS.length, 4);
  assert.equal(GRAMMAR_TOPICS.length, 15);

  const sectionIds = new Set(GRAMMAR_TOPICS.map((t) => t.section));
  assert.deepEqual(
    sectionIds,
    new Set(['tenses', 'quantifiers', 'prepositions', 'modals_comparison'])
  );

  for (const topic of GRAMMAR_TOPICS) {
    assert.ok(topic.formulas.affirmative.trim().length > 0, `Missing + formula on ${topic.id}`);
    assert.ok(topic.formulas.negative.trim().length > 0, `Missing - formula on ${topic.id}`);
    assert.ok(topic.formulas.question.trim().length > 0, `Missing ? formula on ${topic.id}`);
    assert.ok(topic.signals.length >= 2, `Missing signals on ${topic.id}`);
    assert.ok(topic.usages.length >= 2, `Missing usages on ${topic.id}`);
    assert.equal(topic.examples.length, 2, `Expected 2 exam examples on ${topic.id}`);
  }

  assert.equal(
    matchGrammarTopicForQuestion({ topic: 'Quá khứ tiếp diễn', level: 'A1' })?.id,
    'past-continuous'
  );
  assert.equal(
    matchGrammarTopicForQuestion({ topic: 'Hiện tại hoàn thành (Since/For)', level: 'A2' })?.id,
    'present-perfect'
  );
  assert.equal(
    matchGrammarTopicForQuestion({ topic: 'How much / How many', level: 'A1' })?.id,
    'how-much-many'
  );
  assert.equal(
    matchGrammarTopicForQuestion({ topic: 'Lượng từ Some / Any', level: 'A2' })?.id,
    'some-any'
  );
  assert.equal(
    matchGrammarTopicForQuestion({ topic: 'Cấu trúc There is/are', level: 'A1' })?.id,
    'there-is-are'
  );
  assert.equal(
    matchGrammarTopicForQuestion({ topic: 'Giới từ chỉ nơi chốn', level: 'A1' })?.id,
    'prep-place'
  );
  assert.equal(
    matchGrammarTopicForQuestion({ topic: 'Giới từ thời gian', level: 'A1' })?.id,
    'prep-time'
  );
  assert.equal(
    matchGrammarTopicForQuestion({ topic: 'Động từ khuyết thiếu Should', level: 'A1' })?.id,
    'modals'
  );
  assert.equal(
    matchGrammarTopicForQuestion({ topic: 'Tính từ sở hữu', level: 'A1' })?.id,
    'possessives'
  );
  assert.equal(
    matchGrammarTopicForQuestion({ topic: 'So sánh hơn tính từ dài', level: 'A2' })?.id,
    'comparisons'
  );
  assert.equal(
    matchGrammarTopicForQuestion({
      targetSentence: 'They were playing tennis when it started to rain.',
      explanationVi: 'Thì quá khứ tiếp diễn kết hợp quá khứ đơn.',
      level: 'A2',
    })?.id,
    'past-continuous'
  );
});

test('Grammar Boss Battle engine enforces A1/A2 HP, Critical Hit (-35), Normal Hit (-20), Combo x3 Heal (+15), Boss Counter (-25), Victory and Defeat', () => {
  // 1. Initial HP checks
  const a1State = createInitialBossState('A1');
  assert.equal(a1State.studentHp, STUDENT_MAX_HP);
  assert.equal(a1State.studentHp, 100);
  assert.equal(a1State.bossHp, BOSS_MAX_HP.A1);
  assert.equal(a1State.bossHp, 150);
  assert.ok(getBossIdentity('A1').name.includes('A1'));

  const a2State = createInitialBossState('A2');
  assert.equal(a2State.studentHp, 100);
  assert.equal(a2State.bossHp, BOSS_MAX_HP.A2);
  assert.equal(a2State.bossHp, 200);
  assert.ok(getBossIdentity('A2').name.includes('A2'));

  // 2. Critical window boundary (first 5s on 15s clock -> timeLeft >= 10)
  assert.equal(isCriticalHitWindow(15), true);
  assert.equal(isCriticalHitWindow(10), true);
  assert.equal(isCriticalHitWindow(9.9), false);

  // 3. Wrong answer -> Boss counter-attack (-25 HP) and combo resets
  const turn1Wrong = resolveBossTurn(a1State, { isCorrect: false, timeLeftSec: 12 });
  assert.equal(turn1Wrong.outcome, 'counter');
  assert.equal(turn1Wrong.damageToStudent, BOSS_COUNTER_DAMAGE);
  assert.equal(turn1Wrong.nextState.studentHp, 75);
  assert.equal(turn1Wrong.nextState.bossHp, 150);
  assert.equal(turn1Wrong.nextState.combo, 0);
  assert.equal(turn1Wrong.matchResult, 'ongoing');

  // 4. Turn 2: Fast correct within 5s (timeLeft = 12s) -> Critical Hit (-35 HP)
  const turn2Crit = resolveBossTurn(turn1Wrong.nextState, { isCorrect: true, timeLeftSec: 12 });
  assert.equal(turn2Crit.outcome, 'crit');
  assert.equal(turn2Crit.damageToBoss, BOSS_CRIT_DAMAGE);
  assert.equal(turn2Crit.nextState.bossHp, 115);
  assert.equal(turn2Crit.nextState.combo, 1);
  assert.equal(turn2Crit.nextState.critCount, 1);
  assert.equal(turn2Crit.healSkillTriggered, false);

  // 5. Turn 3: Slower correct (timeLeft = 7s, seconds 6-15) -> Normal Hit (-20 HP)
  const turn3Hit = resolveBossTurn(turn2Crit.nextState, { isCorrect: true, timeLeftSec: 7 });
  assert.equal(turn3Hit.outcome, 'hit');
  assert.equal(turn3Hit.damageToBoss, BOSS_NORMAL_DAMAGE);
  assert.equal(turn3Hit.nextState.bossHp, 95);
  assert.equal(turn3Hit.nextState.combo, 2);
  assert.equal(turn3Hit.healSkillTriggered, false);

  // 6. Turn 4: 3rd consecutive correct (Combo x3) -> triggers +15 HP heal (75 -> 90 HP) + Crit (-35 HP)
  const turn4ComboHeal = resolveBossTurn(turn3Hit.nextState, { isCorrect: true, timeLeftSec: 11 });
  assert.equal(turn4ComboHeal.outcome, 'crit');
  assert.equal(turn4ComboHeal.nextState.combo, 3);
  assert.equal(turn4ComboHeal.healSkillTriggered, true);
  assert.equal(turn4ComboHeal.healedHp, BOSS_COMBO_HEAL_AMOUNT);
  assert.equal(turn4ComboHeal.nextState.studentHp, 90);
  assert.equal(turn4ComboHeal.nextState.bossHp, 60);

  // 7. Victory when Boss HP reaches 0 (two more crits: 60 -> 25 -> 0)
  const turn5 = resolveBossTurn(turn4ComboHeal.nextState, { isCorrect: true, timeLeftSec: 13 });
  assert.equal(turn5.nextState.bossHp, 25);
  assert.equal(turn5.matchResult, 'ongoing');

  const turn6Win = resolveBossTurn(turn5.nextState, { isCorrect: true, timeLeftSec: 14 });
  assert.equal(turn6Win.nextState.bossHp, 0);
  assert.equal(turn6Win.matchResult, 'victory');
  assert.ok(turn6Win.victoryBonus > 0, 'Victory should grant HP/Boss bonus points');

  // 8. Heal caps cleanly at 100 HP
  let fullHpState = createInitialBossState('A2');
  fullHpState = resolveBossTurn(fullHpState, { isCorrect: true, timeLeftSec: 11 }).nextState;
  fullHpState = resolveBossTurn(fullHpState, { isCorrect: true, timeLeftSec: 11 }).nextState;
  const fullHpHeal = resolveBossTurn(fullHpState, { isCorrect: true, timeLeftSec: 11 });
  assert.equal(fullHpHeal.healSkillTriggered, true);
  assert.equal(fullHpHeal.healedHp, 0);
  assert.equal(fullHpHeal.nextState.studentHp, 100);

  // 9. Defeat after 4 Boss counters (100 -> 75 -> 50 -> 25 -> 0) including timeout
  let losing = createInitialBossState('A1');
  for (let i = 0; i < 3; i++) {
    const res = resolveBossTurn(losing, { isCorrect: false, timeLeftSec: 0, isTimeout: true });
    assert.equal(res.outcome, 'timeout');
    assert.equal(res.matchResult, 'ongoing');
    losing = res.nextState;
  }
  const finalDefeat = resolveBossTurn(losing, { isCorrect: false, timeLeftSec: 5 });
  assert.equal(finalDefeat.nextState.studentHp, 0);
  assert.equal(finalDefeat.matchResult, 'defeat');
});

test('Animation & celebration rules enforce Combo Fire Aura >= 3, Confetti triggers, progress percent, and Boss floating popups', () => {
  // 1. Combo Fire Aura thresholds
  assert.equal(isComboFireActive(0), false);
  assert.equal(isComboFireActive(2), false);
  assert.equal(isComboFireActive(3), true);
  assert.equal(isComboFireActive(6), true);
  assert.equal(getComboAuraTier(2), 'none');
  assert.equal(getComboAuraTier(3), 'fire');
  assert.equal(getComboAuraTier(5), 'blazing');

  // 2. Progress bar percentage calculation & clamping
  assert.equal(computeProgressPercent(0, 575), 0);
  assert.equal(computeProgressPercent(420, 575), 73);
  assert.equal(computeProgressPercent(600, 575), 100);
  assert.equal(computeProgressPercent(10, 0), 0);

  // 3. Confetti celebration triggers
  const baseSummary = {
    mode: 'speedQuiz' as const,
    level: 'A1' as const,
    cognitiveFilter: 'ALL' as const,
    score: 800,
    personalBest: 1200,
    isNewRecord: false,
    accuracy: 80,
    correctCount: 12,
    totalCount: 15,
    bestCombo: 4,
    durationSec: 65,
    cognitiveStats: [],
    mistakes: [],
    completedReason: 'finished' as const,
  };

  assert.equal(shouldCelebrateWithConfetti(baseSummary), false);
  assert.equal(shouldCelebrateWithConfetti({ ...baseSummary, isNewRecord: true }), true);
  assert.equal(
    shouldCelebrateWithConfetti({ ...baseSummary, mode: 'bossBattle', completedReason: 'finished' }),
    true
  );
  assert.equal(
    shouldCelebrateWithConfetti({ ...baseSummary, mode: 'bossBattle', completedReason: 'lives' }),
    false
  );
  assert.equal(
    shouldCelebrateWithConfetti({ ...baseSummary, mode: 'mockExam', examScore10: 7.4, examPassed: true }),
    true
  );
  assert.equal(
    shouldCelebrateWithConfetti({ ...baseSummary, mode: 'mockExam', examScore10: 4.2, examPassed: false }),
    false
  );

  // 4. Boss Battle floating popup builder (crit, heal, counter)
  let state = createInitialBossState('A1');
  const wrongRes = resolveBossTurn(state, { isCorrect: false, timeLeftSec: 8 });
  const wrongPopups = buildBossFloatingPopups(wrongRes, 1);
  assert.equal(wrongPopups.studentPopups.length, 1);
  assert.ok(wrongPopups.studentPopups[0].text.includes('-25 HP'));

  state = resolveBossTurn(wrongRes.nextState, { isCorrect: true, timeLeftSec: 12 }).nextState;
  state = resolveBossTurn(state, { isCorrect: true, timeLeftSec: 12 }).nextState;
  const combo3CritRes = resolveBossTurn(state, { isCorrect: true, timeLeftSec: 13 });
  const combo3Popups = buildBossFloatingPopups(combo3CritRes, 4);
  assert.ok(combo3Popups.bossPopups.some((p) => p.tone === 'crit' && p.text.includes('CHÍ MẠNG -35 HP')));
  assert.ok(combo3Popups.studentPopups.some((p) => p.tone === 'heal' && p.text.includes('HỒI PHỤC +15 HP')));
  assert.ok(combo3Popups.cardPopups.some((p) => p.tone === 'score' && p.text.includes('điểm')));
});

test('Part I Listening splitter and shared-passage detector handle all A1/A2 scripts cleanly', () => {
  // 1. All 8 official A1 & A2 Listening sets split cleanly into >= 5 natural sentences
  assert.equal(LISTENING_SETS.length, 8);
  for (const set of LISTENING_SETS) {
    const segments = splitListeningScript(set.audioScript);
    assert.ok(
      segments.length >= 5,
      `Expected >= 5 sentence segments for ${set.id}, got ${segments.length}`
    );
    for (const seg of segments) {
      assert.ok(seg.trim().length > 2, `Unexpected tiny segment in ${set.id}: "${seg}"`);
    }
  }

  // 2. Abbreviations (a.m., Mr., Dr.), decimals, and newlines are handled without false splits
  const sample =
    'Mr. Nam wakes up at 6:30 a.m. every day!\nDoes Dr. Lan run 3.5 km? Yes, she does.';
  const segs = splitListeningScript(sample);
  assert.deepEqual(segs, [
    'Mr. Nam wakes up at 6:30 a.m. every day!',
    'Does Dr. Lan run 3.5 km?',
    'Yes, she does.',
  ]);

  // 3. Generated A1 & A2 mock exams both detect shared 1-passage Part I Listening
  const a1Part1 = generateMockExamPaper(DEFAULT_QUESTION_BANK, 'A1').filter(
    (q) => q.kind === 'listening'
  );
  const a2Part1 = generateMockExamPaper(DEFAULT_QUESTION_BANK, 'A2').filter(
    (q) => q.kind === 'listening'
  );
  assert.equal(isSharedListeningPassage(a1Part1), true);
  assert.equal(isSharedListeningPassage(a2Part1), true);

  // 4. Independent per-question scripts are detected as NOT shared
  const distinctMock = a1Part1.map((q, idx) => ({
    ...q,
    audioSetId: `distinct-${idx}`,
    audioScript: `Independent sentence number ${idx + 1}.`,
  }));
  assert.equal(isSharedListeningPassage(distinctMock), false);
});

test('Part I Listening state machine enforces 2-listen limit, pause/resume without reset, sentence jump, rate switch, and auto-stop', () => {
  assert.deepEqual(LISTENING_PLAYBACK_RATES, [0.8, 1.0, 1.15]);

  let st = createInitialListeningState(4, 2);
  assert.equal(st.status, 'idle');
  assert.equal(st.playsUsed, 0);
  assert.equal(st.currentSegmentIndex, 0);
  assert.equal(st.rate, 1.0);

  // 1. Start Play 1/2
  const started = toggleListeningPlayPause(st);
  assert.equal(started.action, 'start');
  st = started.nextState;
  assert.equal(st.status, 'playing');
  assert.equal(st.playsUsed, 1);
  assert.equal(st.currentSegmentIndex, 0);

  // 2. Jump forward 1 sentence while playing (0 -> 1) without consuming a play
  const jumpedFwd = stepListeningSegment(st, 1);
  assert.equal(jumpedFwd.shouldSpeak, true);
  st = jumpedFwd.nextState;
  assert.equal(st.currentSegmentIndex, 1);
  assert.equal(st.playsUsed, 1);

  // 3. Pause via button or [M] -> preserves segment index 1 and play count 1
  const paused = toggleListeningPlayPause(st);
  assert.equal(paused.action, 'pause');
  st = paused.nextState;
  assert.equal(st.status, 'paused');
  assert.equal(st.currentSegmentIndex, 1);
  assert.equal(st.playsUsed, 1);

  // 4. Resume via button or [M] -> resumes at exact segment index 1 (NOT reset to 0) and play count stays 1
  const resumed = toggleListeningPlayPause(st);
  assert.equal(resumed.action, 'resume');
  st = resumed.nextState;
  assert.equal(st.status, 'playing');
  assert.equal(st.currentSegmentIndex, 1);
  assert.equal(st.playsUsed, 1);

  // 5. Change playback rate while playing -> triggers respeak of current segment without resetting or consuming a play
  const faster = setListeningRate(st, 1.15);
  assert.equal(faster.shouldRespeak, true);
  st = faster.nextState;
  assert.equal(st.rate, 1.15);
  assert.equal(st.currentSegmentIndex, 1);
  assert.equal(st.playsUsed, 1);

  // 6. Step backward 1 sentence (1 -> 0), clamp at 0
  st = stepListeningSegment(st, -1).nextState;
  assert.equal(st.currentSegmentIndex, 0);
  const clampedLow = stepListeningSegment(st, -1);
  assert.equal(clampedLow.shouldSpeak, false);
  assert.equal(clampedLow.nextState.currentSegmentIndex, 0);

  // 7. Auto-stop when leaving Part I or clicking Submit -> pauses cleanly and preserves playsUsed
  st = stopListeningPlayback(st);
  assert.equal(st.status, 'paused');
  assert.equal(st.playsUsed, 1);

  // 8. Finish pass 1 naturally -> returns to idle (segment 0) ready for pass 2/2
  st = toggleListeningPlayPause(st).nextState; // resume
  for (let i = 0; i < 3; i++) {
    const adv = advanceListeningSegmentOnEnd(st);
    assert.equal(adv.shouldSpeakNext, true);
    st = adv.nextState;
  }
  assert.equal(st.currentSegmentIndex, 3);
  const endPass1 = advanceListeningSegmentOnEnd(st);
  assert.equal(endPass1.shouldSpeakNext, false);
  st = endPass1.nextState;
  assert.equal(st.status, 'idle');
  assert.equal(st.playsUsed, 1);
  assert.equal(st.currentSegmentIndex, 0);

  // 9. Start pass 2/2 -> finish all 4 segments -> becomes exhausted & locked
  const startPass2 = toggleListeningPlayPause(st);
  assert.equal(startPass2.action, 'start');
  st = startPass2.nextState;
  assert.equal(st.playsUsed, 2);
  assert.equal(st.status, 'playing');

  // While on pass 2/2, pause/resume & step MUST still work
  st = toggleListeningPlayPause(st).nextState;
  assert.equal(st.status, 'paused');
  st = stepListeningSegment(st, 1).nextState;
  assert.equal(st.currentSegmentIndex, 1);
  st = toggleListeningPlayPause(st).nextState;
  assert.equal(st.status, 'playing');
  assert.equal(st.playsUsed, 2);

  // Advance remaining segments (1 -> 2 -> 3 -> exhausted)
  st = advanceListeningSegmentOnEnd(st).nextState;
  st = advanceListeningSegmentOnEnd(st).nextState;
  const endPass2 = advanceListeningSegmentOnEnd(st);
  assert.equal(endPass2.shouldSpeakNext, false);
  st = endPass2.nextState;
  assert.equal(st.status, 'exhausted');
  assert.equal(st.playsUsed, 2);

  // Further play or step attempts are no-ops
  assert.equal(toggleListeningPlayPause(st).action, 'noop');
  assert.equal(stepListeningSegment(st, -1).shouldSpeak, false);

  // Fallback duration estimator scales inversely with rate
  assert.ok(
    estimateSegmentDurationMs('Hello, my name is Nam and I live in Hanoi.', 0.8) >
      estimateSegmentDurationMs('Hello, my name is Nam and I live in Hanoi.', 1.15)
  );
});

test('Part V Reading 4 cloze parser detects all blank formats, maps A1 (36-40) & A2 (46-50), resolves live answers, and safely falls back on non-cloze passages', () => {
  const a1Paper = generateMockExamPaper(DEFAULT_QUESTION_BANK, 'A1');
  const a1Part5 = a1Paper.filter((q) => q.kind === 'reading4');
  assert.equal(a1Part5.length, 5);
  assert.deepEqual(
    a1Part5.map((q) => q.index + 1),
    [36, 37, 38, 39, 40]
  );

  const a2Paper = generateMockExamPaper(DEFAULT_QUESTION_BANK, 'A2');
  const a2Part5 = a2Paper.filter((q) => q.kind === 'reading4');
  assert.equal(a2Part5.length, 5);
  assert.deepEqual(
    a2Part5.map((q) => q.index + 1),
    [46, 47, 48, 49, 50]
  );

  // 1. Every single official A1 & A2 Reading 4 set (12 sets total) parses cleanly to 5 mapped blanks
  assert.equal(READING4_SETS.length, 12);
  for (const set of READING4_SETS) {
    const targetQuestions = set.level === 'A1' ? a1Part5 : a2Part5;
    const parsed = parseClozePassage(set.passage, targetQuestions);
    assert.equal(parsed.hasBlanks, true, `Expected blanks in ${set.id}`);
    assert.equal(parsed.blankCount, 5, `Expected 5 blanks in ${set.id}, got ${parsed.blankCount}`);

    const blanks = parsed.paragraphs.flat().filter((t) => t.type === 'blank');
    const expectedDisplayNums = set.level === 'A1' ? [36, 37, 38, 39, 40] : [46, 47, 48, 49, 50];
    assert.deepEqual(
      blanks.map((b) => (b.type === 'blank' ? b.displayNumber : -1)),
      expectedDisplayNums,
      `Expected exact exam display numbers for ${set.id}`
    );
  }

  // 2. Multi-format blank detection: (36) ___, ___(37)___, [38], ____(39), (40) ____
  const mixedPassage =
    'Today is (36) ___ sunny. The sky looks ___(37)___ and [38] birds sing. We ____(39) happy (40) ____.';
  const mixedParsed = parseClozePassage(mixedPassage, a1Part5);
  assert.equal(mixedParsed.hasBlanks, true);
  assert.equal(mixedParsed.blankCount, 5);
  const mixedBlanks = mixedParsed.paragraphs.flat().filter((t) => t.type === 'blank');
  assert.deepEqual(
    mixedBlanks.map((b) => (b.type === 'blank' ? b.displayNumber : -1)),
    [36, 37, 38, 39, 40]
  );
  // Ensure no stray underscores leaked into adjacent text tokens around ___(37)___
  const allText = mixedParsed.paragraphs
    .flat()
    .filter((t) => t.type === 'text')
    .map((t) => (t.type === 'text' ? t.text : ''))
    .join('');
  assert.equal(allText.includes('___'), false, 'No leftover blank underscores should leak');

  // 3. Real-time answer resolution & live updates when switching options
  const q36 = a1Part5[0];
  assert.equal(getClozeFilledWord(q36, undefined), null);
  assert.equal(
    getClozeFilledWord(q36, { kind: 'choice', chosenIndex: 0 }),
    q36.options![0]
  );
  assert.equal(
    getClozeFilledWord(q36, { kind: 'choice', chosenIndex: 1 }),
    q36.options![1]
  );

  // 4. Safe fallback when a Part V passage contains NO blanks (pure reading comprehension)
  const plainPassage =
    'Vietnam is famous for its hospitality and cuisine.\n\nMany visitors enjoy exploring Hanoi and Da Nang.';
  const plainParsed = parseClozePassage(plainPassage, a1Part5);
  assert.equal(plainParsed.hasBlanks, false);
  assert.equal(plainParsed.blankCount, 0);
  assert.equal(plainParsed.paragraphs.length, 2);

  // 5. Prompt formatter replaces local (1) with actual exam number (36 / 46)
  assert.equal(
    formatPart5PromptForDisplay('Choose the best word for space (1): "I’m (1) _____ Australia."', 0, 36),
    'Choose the best word for space (36): "I’m (36) _____ Australia."'
  );
  assert.equal(resolveClozeQuestionIndex(46, a2Part5), 0);
  assert.equal(resolveClozeQuestionIndex(5, a2Part5), 4);
  assert.equal(resolveClozeQuestionIndex(99, a2Part5), null);
});

test('Part VI & VII Communication matching tables draw cohesive official 5-pair PDF sets with shared A-E options, non-locking pairings, and exact grading', () => {
  assert.deepEqual(COMM_OPTION_LETTERS, ['A', 'B', 'C', 'D', 'E']);

  // 1. Verify set key extraction and all official sets in A1 (6 sets) & A2 (7 Part VI + 7 Part VII)
  assert.equal(extractCommSetKey('a1-p6-d1-3'), 'a1-p6-d1');
  assert.equal(extractCommSetKey('a2-pdf-comm-6-2-1'), 'a2-pdf-comm-6-2');
  assert.equal(extractCommSetKey('a2-pdf-comm-7-5-4'), 'a2-pdf-comm-7-5');

  const a1CommSets = groupCommItemsBySet(
    DEFAULT_QUESTION_BANK.communication.filter((c) => c.level === 'A1')
  );
  const a2Part6Sets = groupCommItemsBySet(
    DEFAULT_QUESTION_BANK.communication.filter((c) => c.level === 'A2' && c.id.includes('-comm-6-'))
  );
  const a2Part7Sets = groupCommItemsBySet(
    DEFAULT_QUESTION_BANK.communication.filter((c) => c.level === 'A2' && c.id.includes('-comm-7-'))
  );

  assert.equal(a1CommSets.size, 6, 'Expected 6 cohesive A1 Part VI sets');
  assert.equal(a2Part6Sets.size, 7, 'Expected 7 cohesive A2 Part VI sets');
  assert.equal(a2Part7Sets.size, 7, 'Expected 7 cohesive A2 Part VII sets');

  // Verify official A2 PDF sample pairs exist in cohesive sets
  const a2Set1 = a2Part6Sets.get('a2-pdf-comm-6-1')!;
  assert.equal(a2Set1[0].prompt, 'How did you travel?');
  assert.equal(a2Set1[0].response, 'By car.');
  const a2Set2 = a2Part6Sets.get('a2-pdf-comm-6-2')!;
  assert.equal(a2Set2[0].prompt, 'When did you last go on holiday?');
  assert.equal(a2Set2[0].response, 'Last year.');

  for (const map of [a1CommSets, a2Part6Sets, a2Part7Sets]) {
    for (const [setKey, list] of map.entries()) {
      assert.equal(list.length, 5, `Set ${setKey} must have 5 items`);
      const built = buildSharedFiveOptions(list);
      assert.equal(built.options.length, 5);
      assert.equal(new Set(built.answerIndices).size, 5, `Bijective 1-to-1 answers in ${setKey}`);
    }
  }

  // 2. Generated A1 Part VI (Câu 41-45) & A2 Part VI (51-55) / Part VII (56-60) share identical 5-option tables
  const a1Paper = generateMockExamPaper(DEFAULT_QUESTION_BANK, 'A1');
  const a1Part6 = a1Paper.filter((q) => q.partKey === 'part6');
  assert.deepEqual(a1Part6.map((q) => q.index + 1), [41, 42, 43, 44, 45]);
  for (const q of a1Part6) {
    assert.deepEqual(q.options, a1Part6[0].options, 'All 5 A1 Part VI questions share A-E options');
    assert.equal(q.prompt.includes('(Đề'), false, 'Stripped (Đề N) tag from prompt');
  }
  assert.deepEqual(
    [...a1Part6.map((q) => q.answerIndex)].sort((a, b) => (a ?? 0) - (b ?? 0)),
    [0, 1, 2, 3, 4],
    'A1 Part VI answers form a 1-to-1 permutation of A..E'
  );

  const a2Paper = generateMockExamPaper(DEFAULT_QUESTION_BANK, 'A2');
  const a2Part6 = a2Paper.filter((q) => q.partKey === 'part6');
  const a2Part7 = a2Paper.filter((q) => q.partKey === 'part7');
  assert.deepEqual(a2Part6.map((q) => q.index + 1), [51, 52, 53, 54, 55]);
  assert.deepEqual(a2Part7.map((q) => q.index + 1), [56, 57, 58, 59, 60]);
  for (const group of [a2Part6, a2Part7]) {
    for (const q of group) {
      assert.deepEqual(q.options, group[0].options, `All 5 ${q.partKey} questions share A-E options`);
      assert.equal(q.prompt.includes('(Đề'), false);
    }
    assert.deepEqual(
      [...group.map((q) => q.answerIndex)].sort((a, b) => (a ?? 0) - (b ?? 0)),
      [0, 1, 2, 3, 4]
    );
  }

  // 3. computeAnswerPairings tracks single, duplicate, and reassigned pairings without locking
  const pairingAnswers: Record<string, MockExamAnswer> = {
    [a1Part6[0].id]: { kind: 'choice', chosenIndex: 1 }, // Câu 41 -> B
    [a1Part6[1].id]: { kind: 'choice', chosenIndex: 4 }, // Câu 42 -> E
    [a1Part6[2].id]: { kind: 'choice', chosenIndex: 1 }, // Câu 43 -> B (temporary duplicate allowed)
  };
  const pairings = computeAnswerPairings(a1Part6, pairingAnswers);
  assert.deepEqual(pairings[0], []);
  assert.deepEqual(pairings[1], [41, 43]);
  assert.deepEqual(pairings[4], [42]);

  // 4. Grading supports option letter E cleanly and preserves A1 (0.2đ) & A2 (0.1đ) weights
  const qWithE = a1Part6.find((q) => q.answerIndex === 4)!;
  const gradedE = gradeMockExam(a1Paper, {
    [qWithE.id]: { kind: 'choice', chosenIndex: 4 },
  });
  const attemptE = gradedE.attempts.find((a) => a.id === qWithE.id)!;
  assert.equal(attemptE.isCorrect, true);
  assert.ok(attemptE.userAnswer.startsWith('E. '), `Expected "E. ..." format, got "${attemptE.userAnswer}"`);
  assert.ok(attemptE.correctAnswer.startsWith('E. '));
  assert.equal(gradedE.examScore10, 0.2);

  // 5. selectCohesiveCommSet fallback works safely for custom banks without official set prefixes
  const customPool = DEFAULT_QUESTION_BANK.communication.slice(0, 5).map((item, i) => ({
    ...item,
    id: `custom-comm-${i}`,
  }));
  const fallbackSelected = selectCohesiveCommSet(customPool);
  assert.equal(fallbackSelected.items.length, 5);
});

test('Part II Reading 1 Sign matching tables draw cohesive official 5-pair sets with shared A-E notices, non-locking pairings, and exact A1/A2 grading', () => {
  assert.deepEqual(SIGN_OPTION_LETTERS, ['A', 'B', 'C', 'D', 'E']);

  // 1. Set key extraction & all 12 official sets (5 A1 sets + 7 A2 sets)
  assert.equal(extractSignSetKey('a1-p2-d1-4'), 'a1-p2-d1');
  assert.equal(extractSignSetKey('a2-pdf-sign-3-2'), 'a2-pdf-sign-3');
  assert.equal(cleanSignMeaning('You can’t drive this way. (Đề 3)'), 'You can’t drive this way.');

  const a1SignSets = groupSignItemsBySet(
    DEFAULT_QUESTION_BANK.signs.filter((s) => s.level === 'A1')
  );
  const a2SignSets = groupSignItemsBySet(
    DEFAULT_QUESTION_BANK.signs.filter((s) => s.level === 'A2')
  );
  assert.equal(a1SignSets.size, 5, 'Expected 5 cohesive A1 Part II sign sets');
  assert.equal(a2SignSets.size, 7, 'Expected 7 cohesive A2 Part II sign sets');

  for (const map of [a1SignSets, a2SignSets]) {
    for (const [setKey, list] of map.entries()) {
      assert.equal(list.length, 5, `Sign set ${setKey} must have 5 items`);
      const built = buildSharedFiveSignOptions(list);
      assert.equal(built.signOptions.length, 5);
      assert.equal(built.optionLabels.length, 5);
      assert.equal(new Set(built.optionLabels).size, 5, `Distinct sign option labels in ${setKey}`);
      assert.equal(new Set(built.answerIndices).size, 5, `Bijective 1-to-1 sign answers in ${setKey}`);
    }
  }

  // 2. Generated A1 & A2 Part II papers (Câu 6-10) share identical 5-sign A-E notices from 1 cohesive set
  for (const level of ['A1', 'A2'] as const) {
    const paper = generateMockExamPaper(DEFAULT_QUESTION_BANK, level);
    const part2 = paper.filter((q) => q.partKey === 'part2');
    assert.deepEqual(part2.map((q) => q.index + 1), [6, 7, 8, 9, 10]);
    const expectedWeight = level === 'A1' ? 0.2 : 0.1;

    const firstSignIds = part2[0].signOptions?.map((s) => s.id) ?? [];
    assert.equal(firstSignIds.length, 5, `${level} Part II must expose 5 shared signOptions`);

    const setKeys = new Set(part2.map((q) => extractSignSetKey(q.signItem?.id ?? '')));
    assert.equal(setKeys.size, 1, `${level} Part II must draw all 5 signs from one cohesive official set`);

    for (const q of part2) {
      assert.equal(q.weight, expectedWeight);
      assert.equal(q.skillKey, 'reading');
      assert.equal(q.cognitive, 'Hieu');
      assert.equal(q.prompt.includes('(Đề'), false, 'No raw (Đề N) suffix in prompt');
      assert.deepEqual(
        q.signOptions?.map((s) => s.id),
        firstSignIds,
        'All 5 Part II questions share identical A-E sign order'
      );
      assert.ok(q.signOptions?.[q.answerIndex ?? -1]?.imageUrl, 'Real original sign imageUrl preserved');
    }
    assert.deepEqual(
      [...part2.map((q) => q.answerIndex)].sort((a, b) => (a ?? 0) - (b ?? 0)),
      [0, 1, 2, 3, 4]
    );
  }

  // 3. computeSignPairings tracks single, duplicate, and reassigned pairings without locking
  const a1Paper = generateMockExamPaper(DEFAULT_QUESTION_BANK, 'A1');
  const a1Part2 = a1Paper.filter((q) => q.partKey === 'part2');
  const pairings = computeSignPairings(a1Part2, {
    [a1Part2[0].id]: { kind: 'choice', chosenIndex: 2 }, // Câu 6 -> C
    [a1Part2[1].id]: { kind: 'choice', chosenIndex: 0 }, // Câu 7 -> A
    [a1Part2[2].id]: { kind: 'choice', chosenIndex: 2 }, // Câu 8 -> C (duplicate allowed)
  });
  assert.deepEqual(pairings[0], [7]);
  assert.deepEqual(pairings[2], [6, 8]);
  assert.deepEqual(pairings[4], []);

  // 4. Grading supports A-E sign options cleanly on both A1 (0.2đ) and A2 (0.1đ)
  const a2Paper = generateMockExamPaper(DEFAULT_QUESTION_BANK, 'A2');
  const a2Part2 = a2Paper.filter((q) => q.partKey === 'part2');
  const qE = a2Part2.find((q) => q.answerIndex === 4)!;
  const graded = gradeMockExam(a2Paper, {
    [qE.id]: { kind: 'choice', chosenIndex: 4 },
  });
  const attempt = graded.attempts.find((a) => a.id === qE.id)!;
  assert.equal(attempt.isCorrect, true);
  assert.ok(attempt.questionText.startsWith('[Biển báo] '));
  assert.ok(attempt.userAnswer.startsWith('E. '));
  assert.equal(graded.examScore10, 0.1);

  // 5. Fallback works for custom text-only sign pools without set prefixes or imageUrl
  const customSigns = DEFAULT_QUESTION_BANK.signs.slice(0, 5).map((s, i) => ({
    ...s,
    id: `custom-sign-${i}`,
    imageUrl: undefined,
  }));
  const fallback = selectCohesiveSignSet(customSigns);
  assert.equal(fallback.items.length, 5);
});

test('Personal Records removes all mock students, preserves multi-run history, and sorts/filters cleanly', () => {
  // 1. Verify zero hardcoded mock student accounts remain in LeaderboardView.tsx
  const leaderboardSource = fs.readFileSync(
    path.join(process.cwd(), 'src', 'components', 'LeaderboardView.tsx'),
    'utf8'
  );
  const bannedMockTokens = [
    'PEER_RECORDS',
    'Nguyễn Minh Anh',
    'Phạm Gia Huy',
    'Trần Hoàng Nam',
    'Lê Thảo Vy',
    'Đỗ Ngọc Hân',
    'Vũ Đức Mạnh',
  ];
  for (const token of bannedMockTokens) {
    assert.equal(
      leaderboardSource.includes(token),
      false,
      `Mock token "${token}" must not exist in LeaderboardView.tsx`
    );
  }
  assert.ok(
    leaderboardSource.includes('Lưu cục bộ trên trình duyệt này'),
    'Local-only browser storage note must be present'
  );

  // 2. recordPersonalRecordEntry preserves prior stored runs, appends new runs, and filters defensive peer-* IDs
  const legacySaved = [
    {
      id: 'user-mockExam-A1',
      studentName: 'Tên cũ',
      mode: 'mockExam' as const,
      level: 'A1' as const,
      score: 760,
      examScore10: 7.6,
      accuracy: 76,
      durationSec: 1800,
      completedAt: 1700000000000,
      isCurrentUser: true,
    },
    {
      id: 'peer-legacy-fake',
      studentName: 'Fake User',
      mode: 'survival' as const,
      level: 'A1' as const,
      score: 9999,
      accuracy: 99,
      durationSec: 100,
      completedAt: 1700000001000,
    },
  ];

  const afterRun1 = recordPersonalRecordEntry(legacySaved, {
    id: 'run-mockExam-A1-2',
    studentName: 'Minh Khôi',
    mode: 'mockExam',
    level: 'A1',
    score: 840,
    examScore10: 8.4,
    accuracy: 84,
    durationSec: 1620,
    completedAt: 1700000050000,
    isCurrentUser: true,
  });
  assert.equal(afterRun1.length, 2, 'Legacy peer-* removed while existing real run is preserved');
  assert.ok(
    afterRun1.every((e) => e.studentName === 'Minh Khôi'),
    'Existing real runs sync to latest student display name'
  );

  const afterRun2 = recordPersonalRecordEntry(afterRun1, {
    id: 'run-fastMatch-A2-1',
    studentName: 'Minh Khôi',
    mode: 'fastMatch',
    level: 'A2',
    score: 1450,
    accuracy: 92,
    durationSec: 54,
    completedAt: 1700000090000,
    isCurrentUser: true,
  });

  const afterRun3 = recordPersonalRecordEntry(afterRun2, {
    id: 'run-fastMatch-A2-2',
    studentName: 'Minh Khôi',
    mode: 'fastMatch',
    level: 'A2',
    score: 1450,
    accuracy: 95,
    durationSec: 41,
    completedAt: 1700000120000,
    isCurrentUser: true,
  });
  assert.equal(afterRun3.length, 4);

  // 3. filterAndSortPersonalRecords sorts highest score first and faster duration on ties
  const allSorted = filterAndSortPersonalRecords(afterRun3, 'all', 'ALL');
  assert.deepEqual(
    allSorted.map((e) => e.id),
    ['run-fastMatch-A2-2', 'run-fastMatch-A2-1', 'run-mockExam-A1-2', 'user-mockExam-A1']
  );

  const mockA1 = filterAndSortPersonalRecords(afterRun3, 'mockExam', 'A1');
  assert.deepEqual(
    mockA1.map((e) => e.examScore10),
    [8.4, 7.6]
  );

  const emptyScramble = filterAndSortPersonalRecords(afterRun3, 'scramble', 'A1');
  assert.equal(emptyScramble.length, 0);

  // 4. formatRecordDateTime outputs clean date-time and handles invalid timestamps safely
  const formatted = formatRecordDateTime(Date.UTC(2026, 2, 15, 9, 30));
  assert.ok(formatted.includes('2026') && formatted.includes('·'), `Unexpected format: ${formatted}`);
  assert.equal(formatRecordDateTime(0), '—');
});

test('Multi-blank Part III slot resolver splits "X / Y" cleanly by slot index across all A1 & A2 bank items', () => {
  // 1. Explicit examples from user brief
  assert.deepEqual(resolveBlankSlotValues('Have / done', 2), ['Have', 'done']);
  assert.deepEqual(resolveBlankSlotValues('bought / showed', 2), ['bought', 'showed']);
  assert.deepEqual(resolveBlankSlotValues('How long / Since', 2), ['How long', 'Since']);

  // 2. Single-blank questions MUST keep the full answer unchanged (even if it contains '/')
  assert.deepEqual(resolveBlankSlotValues('a / an', 1), ['a / an']);
  assert.deepEqual(resolveBlankSlotValues('went', 1), ['went']);

  // 3. Unanswered or missing slot never duplicates the whole compound answer
  assert.deepEqual(resolveBlankSlotValues(null, 2), [null, null]);
  assert.deepEqual(resolveBlankSlotValues('onlyOnePart', 2), ['onlyOnePart', null]);

  // 4. Every 2-blank MCQ across A1 & A2 in DEFAULT_QUESTION_BANK resolves to 2 distinct non-slash slot values
  const multiBlankMcqs = DEFAULT_QUESTION_BANK.mcq.filter(
    (q) => splitPromptByBlanks(q.prompt).length - 1 >= 2
  );
  assert.ok(multiBlankMcqs.length >= 40, `Expected >=40 multi-blank MCQs, got ${multiBlankMcqs.length}`);

  for (const q of multiBlankMcqs) {
    const blankCount = splitPromptByBlanks(q.prompt).length - 1;
    for (const opt of q.options) {
      const slots = resolveBlankSlotValues(opt, blankCount);
      assert.equal(slots.length, blankCount, `Slot count mismatch on ${q.id}`);
      for (const val of slots) {
        assert.ok(val && val.length > 0, `Empty slot value for option "${opt}" on ${q.id}`);
        assert.equal(
          val.includes('/'),
          false,
          `Compound slash leaked into individual slot "${val}" on ${q.id}`
        );
      }
    }
  }
});








