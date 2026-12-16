import { GameSummary } from '../types/game';
import { BossTurnResolution } from './bossEngine';

export type FloatingPopupTone = 'score' | 'crit' | 'damage' | 'heal' | 'danger' | 'combo';

export interface FloatingPopupSpec {
  id: string;
  text: string;
  tone: FloatingPopupTone;
  /** Optional horizontal placement hint inside its container */
  align?: 'left' | 'center' | 'right';
}

export type ComboAuraTier = 'none' | 'fire' | 'blazing';

/**
 * Combo Fire Aura activates at 3+ consecutive correct answers.
 */
export function isComboFireActive(combo: number): boolean {
  return combo >= 3;
}

export function getComboAuraTier(combo: number): ComboAuraTier {
  if (combo >= 5) return 'blazing';
  if (combo >= 3) return 'fire';
  return 'none';
}

/**
 * Determines whether the SummaryScreen should launch celebratory confetti:
 * 1. Boss Battle victory (Boss HP reduced to 0)
 * 2. Mock Exam passed (score >= 5.0 / 10)
 * 3. Any mode setting a new personal high score (> 0)
 */
export function shouldCelebrateWithConfetti(summary: GameSummary): boolean {
  if (summary.mode === 'bossBattle' && summary.completedReason === 'finished') {
    return true;
  }
  if (summary.mode === 'mockExam' && summary.examPassed === true) {
    return true;
  }
  if (summary.isNewRecord && summary.score > 0) {
    return true;
  }
  return false;
}

/**
 * Computes percentage progress clamped safely to [0, 100].
 */
export function computeProgressPercent(mastered: number, total: number): number {
  if (total <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((mastered / total) * 100)));
}

/**
 * Builds crisp floating combat popups for Boss Battle turns.
 */
export function buildBossFloatingPopups(
  resolution: BossTurnResolution,
  seq: number
): {
  bossPopups: FloatingPopupSpec[];
  studentPopups: FloatingPopupSpec[];
  cardPopups: FloatingPopupSpec[];
} {
  const bossPopups: FloatingPopupSpec[] = [];
  const studentPopups: FloatingPopupSpec[] = [];
  const cardPopups: FloatingPopupSpec[] = [];

  if (resolution.outcome === 'crit') {
    bossPopups.push({
      id: `boss-crit-${seq}`,
      text: `⚡ CHÍ MẠNG -${resolution.damageToBoss} HP!`,
      tone: 'crit',
      align: 'center',
    });
    if (resolution.pointsEarned > 0) {
      cardPopups.push({
        id: `boss-pts-${seq}`,
        text: `+${resolution.pointsEarned} điểm`,
        tone: 'score',
        align: 'center',
      });
    }
  } else if (resolution.outcome === 'hit') {
    bossPopups.push({
      id: `boss-hit-${seq}`,
      text: `-${resolution.damageToBoss} HP`,
      tone: 'damage',
      align: 'center',
    });
    if (resolution.pointsEarned > 0) {
      cardPopups.push({
        id: `boss-pts-${seq}`,
        text: `+${resolution.pointsEarned} điểm`,
        tone: 'score',
        align: 'center',
      });
    }
  } else {
    studentPopups.push({
      id: `stu-dmg-${seq}`,
      text:
        resolution.outcome === 'timeout'
          ? `HẾT GIỜ -${resolution.damageToStudent} HP`
          : `PHẢN CÔNG -${resolution.damageToStudent} HP`,
      tone: 'danger',
      align: 'center',
    });
  }

  if (resolution.healSkillTriggered) {
    const healText =
      resolution.healedHp > 0
        ? `HỒI PHỤC +${resolution.healedHp} HP!`
        : `COMBO x${resolution.nextState.combo} · ĐẦY HP!`;
    studentPopups.push({
      id: `stu-heal-${seq}`,
      text: healText,
      tone: 'heal',
      align: 'right',
    });
  }

  return { bossPopups, studentPopups, cardPopups };
}
