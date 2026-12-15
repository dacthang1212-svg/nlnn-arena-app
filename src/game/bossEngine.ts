import { ExamLevel } from '../types/game';

export const BOSS_TURN_TIME_SEC = 15;
export const BOSS_CRIT_WINDOW_SEC = 5;
export const BOSS_CRIT_MIN_TIME_LEFT = BOSS_TURN_TIME_SEC - BOSS_CRIT_WINDOW_SEC; // 10s remaining

export const STUDENT_MAX_HP = 100;
export const BOSS_MAX_HP: Record<ExamLevel, number> = {
  A1: 150,
  A2: 200,
};

export const BOSS_CRIT_DAMAGE = 35;
export const BOSS_NORMAL_DAMAGE = 20;
export const BOSS_COUNTER_DAMAGE = 25;
export const BOSS_COMBO_HEAL_STEP = 3;
export const BOSS_COMBO_HEAL_AMOUNT = 15;

export interface BossIdentity {
  name: string;
  subtitle: string;
  maxHp: number;
  badgeText: string;
}

export function getBossIdentity(level: ExamLevel): BossIdentity {
  if (level === 'A2') {
    return {
      name: 'Đại Sư Ngữ Pháp A2',
      subtitle: 'Học giả Part III · Khắc tinh mệnh đề & thì phức hợp',
      maxHp: BOSS_MAX_HP.A2,
      badgeText: 'BOSS BẬC A2',
    };
  }
  return {
    name: 'Vệ Binh Ngữ Pháp A1',
    subtitle: 'Học giả Part III · Thử thách nền tảng ngữ pháp & từ vựng',
    maxHp: BOSS_MAX_HP.A1,
    badgeText: 'BOSS BẬC A1',
  };
}

export interface BossBattleState {
  level: ExamLevel;
  studentHp: number;
  studentMaxHp: number;
  bossHp: number;
  bossMaxHp: number;
  combo: number;
  bestCombo: number;
  score: number;
  critCount: number;
  healTriggers: number;
  turnCount: number;
}

export type BossTurnOutcome = 'crit' | 'hit' | 'counter' | 'timeout';

export interface BossTurnInput {
  isCorrect: boolean;
  /** Remaining seconds on the 15-second turn clock (0..15) */
  timeLeftSec: number;
  isTimeout?: boolean;
}

export interface BossTurnResolution {
  nextState: BossBattleState;
  outcome: BossTurnOutcome;
  damageToBoss: number;
  damageToStudent: number;
  healedHp: number;
  healSkillTriggered: boolean;
  pointsEarned: number;
  victoryBonus: number;
  matchResult: 'ongoing' | 'victory' | 'defeat';
}

export function createInitialBossState(level: ExamLevel): BossBattleState {
  return {
    level,
    studentHp: STUDENT_MAX_HP,
    studentMaxHp: STUDENT_MAX_HP,
    bossHp: BOSS_MAX_HP[level],
    bossMaxHp: BOSS_MAX_HP[level],
    combo: 0,
    bestCombo: 0,
    score: 0,
    critCount: 0,
    healTriggers: 0,
    turnCount: 0,
  };
}

export function isCriticalHitWindow(timeLeftSec: number): boolean {
  return timeLeftSec >= BOSS_CRIT_MIN_TIME_LEFT;
}

export function calculateBossVictoryBonus(
  studentHp: number,
  level: ExamLevel,
  critCount: number
): number {
  const hpBonus = Math.max(0, studentHp) * 5;
  const levelBonus = level === 'A2' ? 350 : 250;
  const critMasteryBonus = critCount * 40;
  return hpBonus + levelBonus + critMasteryBonus;
}

/**
 * Pure turn resolver for 1v1 Grammar Boss Battle:
 * - Correct within first 5s (timeLeft >= 10s): Critical Hit (-35 HP to Boss)
 * - Correct in seconds 6-15 (0 < timeLeft < 10s): Normal Hit (-20 HP to Boss)
 * - Every 3 consecutive correct answers (Combo x3, x6, ...): Skill Heal +15 HP (capped at 100 HP)
 * - Wrong or timeout: Combo resets to 0, Boss counter-attacks (-25 HP to Student)
 */
export function resolveBossTurn(
  prev: BossBattleState,
  input: BossTurnInput
): BossTurnResolution {
  const safeTimeLeft = Math.max(0, Math.min(BOSS_TURN_TIME_SEC, input.timeLeftSec));
  const nextTurnCount = prev.turnCount + 1;

  if (input.isCorrect && !input.isTimeout) {
    const isCrit = isCriticalHitWindow(safeTimeLeft);
    const damageToBoss = isCrit ? BOSS_CRIT_DAMAGE : BOSS_NORMAL_DAMAGE;
    const nextCombo = prev.combo + 1;
    const nextBestCombo = Math.max(prev.bestCombo, nextCombo);
    const nextCritCount = prev.critCount + (isCrit ? 1 : 0);

    const healSkillTriggered = nextCombo > 0 && nextCombo % BOSS_COMBO_HEAL_STEP === 0;
    const rawStudentHp = healSkillTriggered
      ? Math.min(prev.studentMaxHp, prev.studentHp + BOSS_COMBO_HEAL_AMOUNT)
      : prev.studentHp;
    const healedHp = rawStudentHp - prev.studentHp;
    const nextHealTriggers = prev.healTriggers + (healSkillTriggered ? 1 : 0);

    const nextBossHp = Math.max(0, prev.bossHp - damageToBoss);
    const speedBonus = Math.round(safeTimeLeft * 8);
    const basePoints = isCrit ? 220 : 140;
    const comboBonus = Math.min(4, nextCombo - 1) * 30;
    const pointsEarned = basePoints + speedBonus + comboBonus;

    const matchResult: 'ongoing' | 'victory' = nextBossHp <= 0 ? 'victory' : 'ongoing';
    const victoryBonus =
      matchResult === 'victory'
        ? calculateBossVictoryBonus(rawStudentHp, prev.level, nextCritCount)
        : 0;

    return {
      nextState: {
        ...prev,
        studentHp: rawStudentHp,
        bossHp: nextBossHp,
        combo: nextCombo,
        bestCombo: nextBestCombo,
        score: prev.score + pointsEarned + victoryBonus,
        critCount: nextCritCount,
        healTriggers: nextHealTriggers,
        turnCount: nextTurnCount,
      },
      outcome: isCrit ? 'crit' : 'hit',
      damageToBoss,
      damageToStudent: 0,
      healedHp,
      healSkillTriggered,
      pointsEarned,
      victoryBonus,
      matchResult,
    };
  }

  // Wrong answer or timeout -> Boss counter-attack
  const damageToStudent = BOSS_COUNTER_DAMAGE;
  const nextStudentHp = Math.max(0, prev.studentHp - damageToStudent);
  const matchResult: 'ongoing' | 'defeat' = nextStudentHp <= 0 ? 'defeat' : 'ongoing';

  return {
    nextState: {
      ...prev,
      studentHp: nextStudentHp,
      combo: 0,
      turnCount: nextTurnCount,
    },
    outcome: input.isTimeout ? 'timeout' : 'counter',
    damageToBoss: 0,
    damageToStudent,
    healedHp: 0,
    healSkillTriggered: false,
    pointsEarned: 0,
    victoryBonus: 0,
    matchResult,
  };
}
