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
  generateMockExamPaper,
  getSurvivalSpeedMultiplier,
  getSurvivalTimeLimit,
  gradeMockExam,
  MockExamAnswer,
} from './modesEngine';
import {
  formatDurationShort,
  getAvatarInitials,
  getDisplayName,
  getGreetingHeadline,
  renameUserLeaderboardEntries,
  upsertBestLeaderboardEntry,
  validateStudentName,
} from './profile';
import {
  GRAMMAR_SECTIONS,
  GRAMMAR_TOPICS,
  matchGrammarTopicForQuestion,
} from '../data/grammarKnowledge';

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

  const key = getHighScoreKey('balloon', 'A1');
  const { summary, updatedHighScores } = buildGameSummary({
    mode: 'balloon',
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

test('MockExam generator builds 50-question papers matching official 4-part matrix for A1 and A2', () => {
  for (const level of ['A1', 'A2'] as const) {
    const paper = generateMockExamPaper(DEFAULT_QUESTION_BANK, level);
    assert.equal(paper.length, 50, `Expected 50 mock exam questions for ${level}`);
    assert.equal(
      paper.filter((q) => q.kind === 'signs').length,
      5,
      `Expected 5 signs for ${level}`
    );
    assert.equal(
      paper.filter((q) => q.kind === 'mcq').length,
      25,
      `Expected 25 MCQ for ${level}`
    );
    assert.equal(
      paper.filter((q) => q.kind === 'communication').length,
      10,
      `Expected 10 communication for ${level}`
    );
    assert.equal(
      paper.filter((q) => q.kind === 'scramble').length,
      10,
      `Expected 10 scramble for ${level}`
    );

    for (const q of paper) {
      if (q.kind !== 'scramble') {
        assert.ok(q.options && q.options.length === 4, `Expected 4 options on ${q.id}`);
        assert.ok(
          typeof q.answerIndex === 'number' && q.answerIndex >= 0 && q.answerIndex <= 3,
          `Valid answerIndex on ${q.id}`
        );
        assert.equal(new Set(q.options).size, 4, `Distinct options expected on ${q.id}`);
      } else {
        assert.ok(q.scrambleTarget && q.scrambleTarget.trim().length > 0, `Missing scrambleTarget on ${q.id}`);
      }
    }
  }
});

test('MockExam grader scores on 10-point scale with >= 5.0 pass threshold and 4-part breakdown', () => {
  const paper = generateMockExamPaper(DEFAULT_QUESTION_BANK, 'A1');

  // Answer first 25 correctly -> 25/50 = 5.0 (PASS)
  const passAnswers: Record<string, MockExamAnswer> = {};
  for (let i = 0; i < 25; i++) {
    const q = paper[i];
    if (q.kind === 'scramble') {
      passAnswers[q.id] = {
        kind: 'scramble',
        words: (q.scrambleTarget ?? '').split(/\s+/),
      };
    } else {
      passAnswers[q.id] = {
        kind: 'choice',
        chosenIndex: q.answerIndex ?? 0,
      };
    }
  }
  const passGrade = gradeMockExam(paper, passAnswers);
  assert.equal(passGrade.correctCount, 25);
  assert.equal(passGrade.examScore10, 5.0);
  assert.equal(passGrade.examPassed, true);
  assert.equal(passGrade.partBreakdown.length, 4);
  assert.equal(passGrade.attempts.length, 50);

  // Answer only 24 correctly -> 24/50 = 4.8 (FAIL)
  const failAnswers: Record<string, MockExamAnswer> = {};
  for (let i = 0; i < 24; i++) {
    const q = paper[i];
    if (q.kind === 'scramble') {
      failAnswers[q.id] = {
        kind: 'scramble',
        words: (q.scrambleTarget ?? '').split(/\s+/),
      };
    } else {
      failAnswers[q.id] = {
        kind: 'choice',
        chosenIndex: q.answerIndex ?? 0,
      };
    }
  }
  const failGrade = gradeMockExam(paper, failAnswers);
  assert.equal(failGrade.correctCount, 24);
  assert.equal(failGrade.examScore10, 4.8);
  assert.equal(failGrade.examPassed, false);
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

