import {
  AttemptRecord,
  GameSummary,
  HighScoreMap,
  LeaderboardEntry,
  MiniGameId,
  QuestionBank,
  StudentProfile,
  StudentProgress,
} from '../types/game';

function normalizeStoredMode(mode: string): MiniGameId {
  if (mode === 'balloon') return 'bossBattle';
  const valid: MiniGameId[] = [
    'bossBattle',
    'speedQuiz',
    'fastMatch',
    'scramble',
    'mockExam',
    'survival',
  ];
  return valid.includes(mode as MiniGameId) ? (mode as MiniGameId) : 'bossBattle';
}

const HIGH_SCORES_KEY = 'nlnn_arena_high_scores_v1';
const CUSTOM_BANK_KEY = 'nlnn_arena_custom_bank_v1';
const AUDIO_MUTED_KEY = 'nlnn_arena_audio_muted_v1';
const PROGRESS_KEY = 'nlnn_arena_progress_v1';
const STUDENT_PROFILE_KEY = 'nlnn_arena_student_profile_v1';
const LEADERBOARD_ENTRIES_KEY = 'nlnn_arena_leaderboard_entries_v1';

export const DEFAULT_STUDENT_PROFILE: StudentProfile = {
  name: '',
  isGuest: true,
  onboardingDone: false,
};

const EMPTY_BANK: QuestionBank = {
  mcq: [],
  signs: [],
  communication: [],
  scramble: [],
};

export const DEFAULT_STUDENT_PROGRESS: StudentProgress = {
  baseMasteredCount: 420,
  masteredIds: [],
  totalAnswered: 420,
  totalCorrect: 361,
  streakDays: 14,
  cognitiveTotals: {
    Nho: { correct: 158, total: 176 },
    Hieu: { correct: 109, total: 128 },
    VanDung: { correct: 94, total: 116 },
  },
  history: [
    {
      id: 'seed-1',
      mode: 'mockExam',
      level: 'A2',
      score: 860,
      examScore10: 8.6,
      examPassed: true,
      correctCount: 43,
      totalCount: 50,
      accuracy: 86,
      durationSec: 2140,
      timestamp: Date.now() - 86400_000 * 1,
    },
    {
      id: 'seed-2',
      mode: 'survival',
      level: 'A1',
      score: 2640,
      correctCount: 16,
      totalCount: 19,
      accuracy: 84,
      durationSec: 178,
      timestamp: Date.now() - 86400_000 * 2,
    },
    {
      id: 'seed-3',
      mode: 'speedQuiz',
      level: 'A2',
      score: 2410,
      correctCount: 13,
      totalCount: 15,
      accuracy: 87,
      durationSec: 112,
      timestamp: Date.now() - 86400_000 * 3,
    },
  ],
};

export function loadHighScores(): HighScoreMap {
  try {
    const raw = window.localStorage.getItem(HIGH_SCORES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      const migrated: HighScoreMap = {};
      for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
        if (typeof v !== 'number') continue;
        const nextKey = k.startsWith('balloon:') ? k.replace(/^balloon:/, 'bossBattle:') : k;
        migrated[nextKey] = Math.max(migrated[nextKey] ?? 0, v);
      }
      return migrated;
    }
  } catch {
    // Ignore storage quota or malformed data
  }
  return {};
}

export function saveHighScores(scores: HighScoreMap): void {
  try {
    window.localStorage.setItem(HIGH_SCORES_KEY, JSON.stringify(scores));
  } catch {
    // Ignore storage write errors
  }
}

export function loadCustomBank(): QuestionBank {
  try {
    const raw = window.localStorage.getItem(CUSTOM_BANK_KEY);
    if (!raw) return { ...EMPTY_BANK };
    const parsed = JSON.parse(raw) as Partial<QuestionBank>;
    return {
      mcq: Array.isArray(parsed.mcq) ? parsed.mcq : [],
      signs: Array.isArray(parsed.signs) ? parsed.signs : [],
      communication: Array.isArray(parsed.communication) ? parsed.communication : [],
      scramble: Array.isArray(parsed.scramble) ? parsed.scramble : [],
    };
  } catch {
    return { ...EMPTY_BANK };
  }
}

export function saveCustomBank(bank: QuestionBank): void {
  try {
    window.localStorage.setItem(CUSTOM_BANK_KEY, JSON.stringify(bank));
  } catch {
    // Ignore storage write errors
  }
}

export function clearCustomBankStorage(): void {
  try {
    window.localStorage.removeItem(CUSTOM_BANK_KEY);
  } catch {
    // Ignore
  }
}

export function loadAudioMuted(): boolean {
  try {
    return window.localStorage.getItem(AUDIO_MUTED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveAudioMuted(muted: boolean): void {
  try {
    window.localStorage.setItem(AUDIO_MUTED_KEY, muted ? 'true' : 'false');
  } catch {
    // Ignore
  }
}

export function loadStudentProgress(): StudentProgress {
  try {
    const raw = window.localStorage.getItem(PROGRESS_KEY);
    if (!raw) return DEFAULT_STUDENT_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<StudentProgress>;
    return {
      baseMasteredCount:
        typeof parsed.baseMasteredCount === 'number'
          ? parsed.baseMasteredCount
          : DEFAULT_STUDENT_PROGRESS.baseMasteredCount,
      masteredIds: Array.isArray(parsed.masteredIds) ? parsed.masteredIds : [],
      totalAnswered:
        typeof parsed.totalAnswered === 'number'
          ? parsed.totalAnswered
          : DEFAULT_STUDENT_PROGRESS.totalAnswered,
      totalCorrect:
        typeof parsed.totalCorrect === 'number'
          ? parsed.totalCorrect
          : DEFAULT_STUDENT_PROGRESS.totalCorrect,
      streakDays:
        typeof parsed.streakDays === 'number'
          ? parsed.streakDays
          : DEFAULT_STUDENT_PROGRESS.streakDays,
      cognitiveTotals: parsed.cognitiveTotals ?? DEFAULT_STUDENT_PROGRESS.cognitiveTotals,
      history: Array.isArray(parsed.history)
        ? parsed.history.map((item) => ({
            ...item,
            mode: normalizeStoredMode(String(item.mode)),
          }))
        : DEFAULT_STUDENT_PROGRESS.history,
    };
  } catch {
    return DEFAULT_STUDENT_PROGRESS;
  }
}

export function saveStudentProgress(progress: StudentProgress): void {
  try {
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage errors
  }
}

export function recordSessionInProgress(
  prev: StudentProgress,
  summary: GameSummary,
  attempts: readonly AttemptRecord[]
): StudentProgress {
  const masteredSet = new Set(prev.masteredIds);
  const nextCog = {
    Nho: { ...prev.cognitiveTotals.Nho },
    Hieu: { ...prev.cognitiveTotals.Hieu },
    VanDung: { ...prev.cognitiveTotals.VanDung },
  };

  for (const att of attempts) {
    nextCog[att.cognitive].total += 1;
    if (att.isCorrect) {
      nextCog[att.cognitive].correct += 1;
      masteredSet.add(att.id);
    }
  }

  const nextEntry = {
    id: `sess-${Date.now()}`,
    mode: summary.mode,
    subMode: summary.subMode,
    level: summary.level,
    score: summary.score,
    examScore10: summary.examScore10,
    examPassed: summary.examPassed,
    correctCount: summary.correctCount,
    totalCount: summary.totalCount,
    accuracy: summary.accuracy,
    durationSec: summary.durationSec,
    timestamp: Date.now(),
  };

  return {
    ...prev,
    masteredIds: Array.from(masteredSet),
    totalAnswered: prev.totalAnswered + summary.totalCount,
    totalCorrect: prev.totalCorrect + summary.correctCount,
    cognitiveTotals: nextCog,
    history: [nextEntry, ...prev.history].slice(0, 20),
  };
}

export function loadStudentProfile(): StudentProfile {
  try {
    const raw = window.localStorage.getItem(STUDENT_PROFILE_KEY);
    if (!raw) return DEFAULT_STUDENT_PROFILE;
    const parsed = JSON.parse(raw) as Partial<StudentProfile>;
    return {
      name: typeof parsed.name === 'string' ? parsed.name : '',
      isGuest: typeof parsed.isGuest === 'boolean' ? parsed.isGuest : true,
      onboardingDone:
        typeof parsed.onboardingDone === 'boolean' ? parsed.onboardingDone : false,
    };
  } catch {
    return DEFAULT_STUDENT_PROFILE;
  }
}

export function saveStudentProfile(profile: StudentProfile): void {
  try {
    window.localStorage.setItem(STUDENT_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage errors
  }
}

export function loadLeaderboardEntries(): LeaderboardEntry[] {
  try {
    const raw = window.localStorage.getItem(LEADERBOARD_ENTRIES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is LeaderboardEntry =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as LeaderboardEntry).id === 'string' &&
          typeof (item as LeaderboardEntry).mode === 'string' &&
          typeof (item as LeaderboardEntry).level === 'string' &&
          typeof (item as LeaderboardEntry).score === 'number'
      )
      .map((item) => ({
        ...item,
        mode: normalizeStoredMode(String(item.mode)),
      }));
  } catch {
    return [];
  }
}

export function saveLeaderboardEntries(entries: readonly LeaderboardEntry[]): void {
  try {
    window.localStorage.setItem(LEADERBOARD_ENTRIES_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage errors
  }
}
