import { SignMatchItem } from '../types/game';
import { shuffleArray } from './engine';
import type { MockExamAnswer, MockExamQuestion } from './modesEngine';

export const SIGN_OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E'] as const;
export type SignOptionLetter = (typeof SIGN_OPTION_LETTERS)[number];

/**
 * Strips trailing "(Đề N)" annotations that exist in the raw review PDF bank
 * so Part II question descriptions read cleanly like official exam papers.
 */
export function cleanSignMeaning(meaning: string): string {
  return meaning.replace(/\s*\(Đề\s*\d+\)\s*$/i, '').trim();
}

function normalizeKey(text: string): string {
  return cleanSignMeaning(text).replace(/\s+/g, ' ').trim().toLowerCase();
}

/**
 * Formats a concise, distinct text label for a SignMatchItem used in
 * grading logs, accessibility labels, and post-exam mistake review.
 */
export function formatSignOptionLabel(sign: SignMatchItem): string {
  const headline = sign.signHeadline.trim();
  const subtext = sign.signSubtext.trim();
  if (!subtext) return headline;
  return `${headline} — ${subtext}`;
}

/**
 * Extracts the official exam set key from a Part II Sign item ID:
 * - A1 Part II: "a1-p2-d1-3"       -> "a1-p2-d1"
 * - A2 Part II: "a2-pdf-sign-4-2"  -> "a2-pdf-sign-4"
 */
export function extractSignSetKey(id: string): string | null {
  const a1Match = id.match(/^(a1-p2-d\d+)-\d+$/i);
  if (a1Match) return a1Match[1].toLowerCase();

  const a2Match = id.match(/^(a2-pdf-sign-\d+)-\d+$/i);
  if (a2Match) return a2Match[1].toLowerCase();

  return null;
}

/**
 * Groups Part II sign items by their official exam set key, preserving order 1..5.
 */
export function groupSignItemsBySet(
  items: readonly SignMatchItem[]
): Map<string, SignMatchItem[]> {
  const groups = new Map<string, SignMatchItem[]>();
  for (const item of items) {
    const setKey = extractSignSetKey(item.id);
    if (!setKey) continue;
    const list = groups.get(setKey);
    if (list) {
      list.push(item);
    } else {
      groups.set(setKey, [item]);
    }
  }
  return groups;
}

function isValidFiveSignSet(items: readonly SignMatchItem[]): boolean {
  if (items.length !== 5) return false;
  const uniqueMeanings = new Set(items.map((s) => normalizeKey(s.meaningEn)));
  const uniqueLabels = new Set(items.map((s) => normalizeKey(formatSignOptionLabel(s))));
  return uniqueMeanings.size === 5 && uniqueLabels.size === 5;
}

/**
 * Selects one cohesive 5-pair official Part II Sign exam set from the pool so
 * students never get near-duplicate signs mixed from different official tests.
 * Falls back gracefully to 5 distinct signs if custom imported data has no official set keys.
 */
export function selectCohesiveSignSet(
  items: readonly SignMatchItem[],
  rng: () => number = Math.random
): { setKey: string | null; items: SignMatchItem[] } {
  const grouped = groupSignItemsBySet(items);
  const validSets: { setKey: string; items: SignMatchItem[] }[] = [];

  for (const [setKey, list] of grouped.entries()) {
    if (isValidFiveSignSet(list)) {
      validSets.push({ setKey, items: list });
    }
  }

  if (validSets.length > 0) {
    const chosenIdx = Math.floor(rng() * validSets.length);
    const chosen = validSets[Math.max(0, Math.min(validSets.length - 1, chosenIdx))];
    return { setKey: chosen.setKey, items: [...chosen.items] };
  }

  // Fallback for custom imported banks: pick 5 signs with distinct meanings and distinct visual labels
  const shuffled = shuffleArray(items, rng);
  const selected: SignMatchItem[] = [];
  const seenMeanings = new Set<string>();
  const seenLabels = new Set<string>();

  for (const item of shuffled) {
    if (selected.length >= 5) break;
    const mKey = normalizeKey(item.meaningEn);
    const lKey = normalizeKey(formatSignOptionLabel(item));
    if (!mKey || !lKey || seenMeanings.has(mKey) || seenLabels.has(lKey)) continue;
    seenMeanings.add(mKey);
    seenLabels.add(lKey);
    selected.push(item);
  }

  if (selected.length < 5) {
    for (const item of shuffled) {
      if (selected.length >= 5) break;
      if (!selected.includes(item)) selected.push(item);
    }
  }

  return { setKey: null, items: selected };
}

/**
 * Shuffles the 5 SignMatchItem notices of a cohesive set ONCE into the shared
 * right-column notice deck [A, B, C, D, E] and returns:
 * - `signOptions`: the 5 shuffled SignMatchItem objects
 * - `optionLabels`: 5 distinct human-readable option strings for grading & review
 * - `answerIndices`: exact index (0..4) for each of the 5 left-column descriptions
 */
export function buildSharedFiveSignOptions(
  items: readonly SignMatchItem[],
  rng: () => number = Math.random
): {
  signOptions: SignMatchItem[];
  optionLabels: string[];
  answerIndices: number[];
} {
  const shuffledSigns = shuffleArray(items, rng);
  const optionLabels = shuffledSigns.map((sign) => formatSignOptionLabel(sign));

  const answerIndices = items.map((item) => {
    const exactById = shuffledSigns.findIndex((s) => s.id === item.id);
    if (exactById >= 0) return exactById;
    const targetLabel = normalizeKey(formatSignOptionLabel(item));
    const byLabel = shuffledSigns.findIndex(
      (s) => normalizeKey(formatSignOptionLabel(s)) === targetLabel
    );
    return byLabel >= 0 ? byLabel : 0;
  });

  return {
    signOptions: shuffledSigns,
    optionLabels,
    answerIndices,
  };
}

/**
 * Maps each right-column sign index (0..4 for A..E) to the sorted list of
 * 1-based exam question numbers currently paired with it (e.g. { 0: [6], 2: [7, 9] }).
 * Never hard-locks notices so students can change answers freely.
 */
export function computeSignPairings(
  questions: readonly MockExamQuestion[],
  answers: Readonly<Record<string, MockExamAnswer | undefined>>
): Record<number, number[]> {
  const optionCount = questions[0]?.signOptions?.length ?? questions[0]?.options?.length ?? 5;
  const pairings: Record<number, number[]> = {};
  for (let i = 0; i < optionCount; i += 1) {
    pairings[i] = [];
  }

  for (const q of questions) {
    const ans = answers[q.id];
    if (!ans || ans.kind !== 'choice') continue;
    const idx = ans.chosenIndex;
    if (idx >= 0 && idx < optionCount) {
      pairings[idx].push(q.index + 1);
    }
  }

  for (let i = 0; i < optionCount; i += 1) {
    pairings[i].sort((a, b) => a - b);
  }

  return pairings;
}
