export type ExamLevel = 'A1' | 'A2';

export type CognitiveLevel = 'Nho' | 'Hieu' | 'VanDung';

export type CognitiveFilter = 'ALL' | CognitiveLevel;

export type MiniGameId =
  | 'bossBattle'
  | 'speedQuiz'
  | 'fastMatch'
  | 'scramble'
  | 'mockExam'
  | 'survival';

export type MatchSubMode = 'signs' | 'communication';

export type SidebarTabId = 'arena' | 'study' | 'mockExam' | 'stats' | 'leaderboard';

export type AppScreenState =
  | 'title'
  | 'study'
  | 'stats'
  | 'leaderboard'
  | 'playing'
  | 'paused'
  | 'gameover';

export type StudyCategory = 'mcq' | 'signs' | 'communication' | 'scramble' | 'grammar';

export interface McqQuestion {
  id: string;
  level: ExamLevel;
  cognitive: CognitiveLevel;
  topic: string;
  prompt: string;
  options: [string, string, string, string];
  answerIndex: number;
  fullSentence: string;
  explanationVi: string;
  isCustom?: boolean;
}

export type SignVisualStyle =
  | 'prohibition'
  | 'warning'
  | 'notice'
  | 'discount'
  | 'schedule'
  | 'direction';

export type SignIconKey =
  | 'no-phone'
  | 'no-food'
  | 'no-photo'
  | 'no-smoking'
  | 'no-parking'
  | 'warning'
  | 'ticket'
  | 'clock'
  | 'sale'
  | 'book'
  | 'wifi'
  | 'exit'
  | 'bus'
  | 'lock'
  | 'info';

export interface SignMatchItem {
  id: string;
  level: ExamLevel;
  cognitive: CognitiveLevel;
  signStyle: SignVisualStyle;
  icon: SignIconKey;
  signHeadline: string;
  signSubtext: string;
  meaningEn: string;
  spokenSentence: string;
  explanationVi: string;
  imageUrl?: string;
  isCustom?: boolean;
}

export interface CommMatchItem {
  id: string;
  level: ExamLevel;
  cognitive: CognitiveLevel;
  prompt: string;
  response: string;
  spokenSentence: string;
  explanationVi: string;
  isCustom?: boolean;
}

export interface ScrambleQuestion {
  id: string;
  level: ExamLevel;
  cognitive: CognitiveLevel;
  targetSentence: string;
  hintVi: string;
  explanationVi: string;
  isCustom?: boolean;
}

export interface QuestionBank {
  mcq: McqQuestion[];
  signs: SignMatchItem[];
  communication: CommMatchItem[];
  scramble: ScrambleQuestion[];
}

export interface AttemptRecord {
  id: string;
  cognitive: CognitiveLevel;
  isCorrect: boolean;
  questionText: string;
  userAnswer: string;
  correctAnswer: string;
  spokenSentence: string;
  explanationVi: string;
  partLabel?: string;
}

export interface CognitiveStat {
  cognitive: CognitiveLevel;
  labelVi: string;
  correct: number;
  total: number;
  accuracy: number;
}

export type MockSkillKey =
  | 'listening'
  | 'reading'
  | 'vocabGrammar'
  | 'communication'
  | 'writing';

export interface MockPartBreakdown {
  partKey: string;
  skillKey: MockSkillKey;
  label: string;
  weightPerQuestion: number;
  correct: number;
  total: number;
  scoreOutOf10Part: number;
  maxScorePart: number;
}

export interface MockSkillBreakdown {
  skillKey: MockSkillKey;
  label: string;
  suggestedMinutes: number;
  correct: number;
  total: number;
  scoreOutOf10: number;
  maxScore: number;
}

export interface GameSummary {
  mode: MiniGameId;
  subMode?: MatchSubMode;
  level: ExamLevel;
  cognitiveFilter: CognitiveFilter;
  score: number;
  bestCombo: number;
  correctCount: number;
  totalCount: number;
  accuracy: number;
  isNewRecord: boolean;
  personalBest: number;
  durationSec: number;
  completedReason: 'finished' | 'lives' | 'timeout';
  cognitiveStats: CognitiveStat[];
  mistakes: AttemptRecord[];
  /** Present when mode === 'mockExam' */
  examScore10?: number;
  examPassed?: boolean;
  partBreakdown?: MockPartBreakdown[];
  skillBreakdown?: MockSkillBreakdown[];
}

export interface SessionHistoryItem {
  id: string;
  mode: MiniGameId;
  subMode?: MatchSubMode;
  level: ExamLevel;
  score: number;
  examScore10?: number;
  examPassed?: boolean;
  correctCount: number;
  totalCount: number;
  accuracy: number;
  durationSec: number;
  timestamp: number;
}

export interface StudentProgress {
  /** Base completed unique question count so returning student dashboard starts informative */
  baseMasteredCount: number;
  masteredIds: string[];
  /** Cumulative answered & correct counts for dynamic accuracy calculation */
  totalAnswered: number;
  totalCorrect: number;
  streakDays: number;
  cognitiveTotals: Record<CognitiveLevel, { correct: number; total: number }>;
  history: SessionHistoryItem[];
}

export interface StudentProfile {
  /** Empty string when student skips onboarding and uses Guest mode */
  name: string;
  isGuest: boolean;
  /** True once student either enters a name or clicks Skip */
  onboardingDone: boolean;
}

export interface LeaderboardEntry {
  id: string;
  studentName: string;
  mode: MiniGameId;
  level: ExamLevel;
  score: number;
  examScore10?: number;
  accuracy: number;
  durationSec: number;
  completedAt: number;
  isCurrentUser?: boolean;
}

export type HighScoreMap = Record<string, number>;

export const COGNITIVE_LABELS: Record<CognitiveLevel, string> = {
  Nho: 'Nhớ',
  Hieu: 'Hiểu',
  VanDung: 'Vận dụng',
};

export const COGNITIVE_FILTER_LABELS: Record<CognitiveFilter, string> = {
  ALL: 'Tất cả',
  Nho: 'Nhớ',
  Hieu: 'Hiểu',
  VanDung: 'Vận dụng',
};
