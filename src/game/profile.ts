import { ExamLevel, LeaderboardEntry, MiniGameId, StudentProfile } from '../types/game';

export const MIN_STUDENT_NAME_LENGTH = 2;
export const MAX_STUDENT_NAME_LENGTH = 48;
export const MAX_PERSONAL_RECORDS = 100;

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

export function formatRecordDateTime(ts: number): string {
  if (!Number.isFinite(ts) || ts <= 0) {
    return '—';
  }
  try {
    const date = new Date(ts);
    const datePart = new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(date);
    const timePart = new Intl.DateTimeFormat('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
    return `${datePart} · ${timePart}`;
  } catch {
    return '—';
  }
}

export function isRealPersonalRecord(entry: LeaderboardEntry): boolean {
  return Boolean(entry && typeof entry.id === 'string' && !entry.id.startsWith('peer-'));
}

function getSortableMetric(entry: LeaderboardEntry, modeFilter: 'all' | MiniGameId): number {
  if (modeFilter === 'mockExam' || entry.mode === 'mockExam') {
    if (modeFilter === 'mockExam') {
      return entry.examScore10 ?? entry.score / 100;
    }
  }
  return entry.score;
}

/**
 * Records every real completed session for the Personal Records board while
 * preserving all previously stored entries in localStorage.
 */
export function recordPersonalRecordEntry(
  existing: readonly LeaderboardEntry[],
  incoming: LeaderboardEntry,
  maxEntries = MAX_PERSONAL_RECORDS
): LeaderboardEntry[] {
  const sanitizedExisting = existing
    .filter(isRealPersonalRecord)
    .filter((entry) => entry.id !== incoming.id)
    .map((entry) =>
      entry.studentName !== incoming.studentName
        ? { ...entry, studentName: incoming.studentName, isCurrentUser: true }
        : { ...entry, isCurrentUser: true }
    );

  const normalizedIncoming: LeaderboardEntry = {
    ...incoming,
    isCurrentUser: true,
  };

  const combined = [normalizedIncoming, ...sanitizedExisting];
  if (combined.length <= maxEntries) {
    return combined;
  }

  // Always preserve the highest-scoring personal best for every (mode, level) slot
  const bestIdBySlot = new Map<string, LeaderboardEntry>();
  for (const item of combined) {
    const slotKey = `${item.mode}:${item.level}`;
    const current = bestIdBySlot.get(slotKey);
    if (!current) {
      bestIdBySlot.set(slotKey, item);
      continue;
    }
    const itemVal = item.mode === 'mockExam' ? item.examScore10 ?? item.score / 100 : item.score;
    const curVal =
      current.mode === 'mockExam' ? current.examScore10 ?? current.score / 100 : current.score;
    if (itemVal > curVal || (itemVal === curVal && item.durationSec < current.durationSec)) {
      bestIdBySlot.set(slotKey, item);
    }
  }

  const protectedIds = new Set(Array.from(bestIdBySlot.values()).map((item) => item.id));
  const kept: LeaderboardEntry[] = [];
  const overflowCandidates: LeaderboardEntry[] = [];

  for (const item of combined) {
    if (protectedIds.has(item.id)) {
      kept.push(item);
    } else {
      overflowCandidates.push(item);
    }
  }

  const remainingSlots = Math.max(0, maxEntries - kept.length);
  return [...kept, ...overflowCandidates.slice(0, remainingSlots)].sort(
    (a, b) => b.completedAt - a.completedAt
  );
}

export function filterAndSortPersonalRecords(
  entries: readonly LeaderboardEntry[],
  modeFilter: 'all' | MiniGameId,
  levelFilter: 'ALL' | ExamLevel
): LeaderboardEntry[] {
  const filtered = entries.filter((entry) => {
    if (!isRealPersonalRecord(entry)) return false;
    if (levelFilter !== 'ALL' && entry.level !== levelFilter) return false;
    if (modeFilter !== 'all' && entry.mode !== modeFilter) return false;
    return true;
  });

  return [...filtered].sort((a, b) => {
    const aMetric = getSortableMetric(a, modeFilter);
    const bMetric = getSortableMetric(b, modeFilter);
    if (bMetric !== aMetric) return bMetric - aMetric;
    if (a.durationSec !== b.durationSec) return a.durationSec - b.durationSec;
    return b.completedAt - a.completedAt;
  });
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
