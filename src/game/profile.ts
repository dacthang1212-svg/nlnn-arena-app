import { LeaderboardEntry, MiniGameId, StudentProfile } from '../types/game';

export const MIN_STUDENT_NAME_LENGTH = 2;
export const MAX_STUDENT_NAME_LENGTH = 48;

export const MODE_DISPLAY_LABELS: Record<MiniGameId, string> = {
  bossBattle: 'Đấu trí với Boss',
  speedQuiz: 'Đố vui tốc độ',
  fastMatch: 'Nối cặp nhanh',
  scramble: 'Xếp câu tốc độ',
  mockExam: 'Thi thử chuẩn cấu trúc',
  survival: 'Thử thách sinh tồn',
};

export interface NameValidationResult {
  valid: boolean;
  normalized: string;
  error?: string;
}

export function validateStudentName(raw: string): NameValidationResult {
  const normalized = raw.replace(/\s+/g, ' ').trim();
  if (normalized.length < MIN_STUDENT_NAME_LENGTH) {
    return {
      valid: false,
      normalized,
      error: `Vui lòng nhập tối thiểu ${MIN_STUDENT_NAME_LENGTH} ký tự.`,
    };
  }
  if (normalized.length > MAX_STUDENT_NAME_LENGTH) {
    return {
      valid: false,
      normalized: normalized.slice(0, MAX_STUDENT_NAME_LENGTH),
      error: `Tên tối đa ${MAX_STUDENT_NAME_LENGTH} ký tự.`,
    };
  }
  return { valid: true, normalized };
}

export function getDisplayName(profile: StudentProfile): string {
  const trimmed = profile.name.trim();
  if (!profile.isGuest && trimmed.length >= MIN_STUDENT_NAME_LENGTH) {
    return trimmed;
  }
  return 'Khách';
}

export function getGreetingHeadline(profile: StudentProfile): string {
  const trimmed = profile.name.trim();
  if (!profile.isGuest && trimmed.length >= MIN_STUDENT_NAME_LENGTH) {
    return `Xin chào, ${trimmed} 👋`;
  }
  return 'Chào mừng bạn đến với NLNN Arena 👋';
}

export function getAvatarInitials(displayName: string): string {
  const cleaned = displayName
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 'SV';
  const words = cleaned.split(' ').filter(Boolean);
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  const first = words[words.length - 2][0] ?? words[0][0];
  const last = words[words.length - 1][0] ?? '';
  return `${first}${last}`.toUpperCase();
}

export function formatDurationShort(durationSec: number): string {
  const safeSec = Math.max(1, Math.round(durationSec));
  if (safeSec < 60) {
    return `${safeSec} giây`;
  }
  const mins = Math.floor(safeSec / 60);
  const secs = safeSec % 60;
  return secs > 0 ? `${mins}p ${secs}s` : `${mins} phút`;
}

/**
 * Keeps the highest-scoring personal record per (mode, level) slot for the student.
 * If scores tie, keeps the faster completion time.
 */
export function upsertBestLeaderboardEntry(
  existing: readonly LeaderboardEntry[],
  incoming: LeaderboardEntry
): LeaderboardEntry[] {
  const slotIndex = existing.findIndex(
    (entry) => entry.mode === incoming.mode && entry.level === incoming.level
  );

  if (slotIndex === -1) {
    return [incoming, ...existing];
  }

  const currentBest = existing[slotIndex];
  const incomingMetric =
    incoming.mode === 'mockExam' ? incoming.examScore10 ?? incoming.score / 100 : incoming.score;
  const currentMetric =
    currentBest.mode === 'mockExam'
      ? currentBest.examScore10 ?? currentBest.score / 100
      : currentBest.score;

  const isBetter =
    incomingMetric > currentMetric ||
    (incomingMetric === currentMetric && incoming.durationSec < currentBest.durationSec);

  if (!isBetter) {
    // Still refresh the student's display name on the existing personal best if it changed
    if (currentBest.studentName !== incoming.studentName) {
      const copy = [...existing];
      copy[slotIndex] = { ...currentBest, studentName: incoming.studentName };
      return copy;
    }
    return [...existing];
  }

  const next = [...existing];
  next[slotIndex] = incoming;
  return next;
}

export function renameUserLeaderboardEntries(
  entries: readonly LeaderboardEntry[],
  nextDisplayName: string
): LeaderboardEntry[] {
  return entries.map((entry) => ({
    ...entry,
    studentName: nextDisplayName,
  }));
}
