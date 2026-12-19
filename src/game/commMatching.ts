import { CommMatchItem } from '../types/game';
import { shuffleArray } from './engine';
import type { MockExamAnswer, MockExamQuestion } from './modesEngine';

export const COMM_OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E'] as const;
export type CommOptionLetter = (typeof COMM_OPTION_LETTERS)[number];

/**
 * Strips trailing "(Đề N)" annotations that exist in the raw review PDF bank
 * so exam prompts read cleanly like real test papers.
 */
export function cleanCommPrompt(prompt: string): string {
  return prompt.replace(/\s*\(Đề\s*\d+\)\s*$/i, '').trim();
}

function normalizeKey(text: string): string {
  return cleanCommPrompt(text).replace(/\s+/g, ' ').trim().toLowerCase();
}

/**
 * Extracts the official exam set key from a Communication item ID:
 * - A1 Part VI:  "a1-p6-d1-3"       -> "a1-p6-d1"
 * - A2 Part VI:  "a2-pdf-comm-6-2-4" -> "a2-pdf-comm-6-2"
 * - A2 Part VII: "a2-pdf-comm-7-5-1" -> "a2-pdf-comm-7-5"
 */
export function extractCommSetKey(id: string): string | null {
  const a1Match = id.match(/^(a1-p6-d\d+)-\d+$/i);
  if (a1Match) return a1Match[1].toLowerCase();

  const a2Match = id.match(/^(a2-pdf-comm-[67]-\d+)-\d+$/i);
  if (a2Match) return a2Match[1].toLowerCase();

  return null;
}

/**
 * Groups communication items by their official set key, preserving original order 1..5.
 */
export function groupCommItemsBySet(
  items: readonly CommMatchItem[]
): Map<string, CommMatchItem[]> {
  const groups = new Map<string, CommMatchItem[]>();
  for (const item of items) {
    const setKey = extractCommSetKey(item.id);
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

function isValidFivePairSet(items: readonly CommMatchItem[]): boolean {
  if (items.length !== 5) return false;
  const uniquePrompts = new Set(items.map((i) => normalizeKey(i.prompt)));
  const uniqueResponses = new Set(items.map((i) => normalizeKey(i.response)));
  return uniquePrompts.size === 5 && uniqueResponses.size === 5;
}

/**
 * Selects one cohesive 5-pair official Communication matching table from the pool.
 * Falls back gracefully to 5 distinct prompt+response items if custom imported data
 * does not contain official 5-item set keys.
 */
export function selectCohesiveCommSet(
  items: readonly CommMatchItem[],
  rng: () => number = Math.random,
  excludedPromptKeys?: ReadonlySet<string>
): { setKey: string | null; items: CommMatchItem[] } {
  const grouped = groupCommItemsBySet(items);
  const validSets: { setKey: string; items: CommMatchItem[]; overlap: number }[] = [];

  for (const [setKey, list] of grouped.entries()) {
    if (!isValidFivePairSet(list)) continue;
    let overlap = 0;
    if (excludedPromptKeys && excludedPromptKeys.size > 0) {
      for (const item of list) {
        if (excludedPromptKeys.has(normalizeKey(item.prompt))) {
          overlap += 1;
        }
      }
    }
    validSets.push({ setKey, items: list, overlap });
  }

  if (validSets.length > 0) {
    const minOverlap = Math.min(...validSets.map((s) => s.overlap));
    const bestCandidates = validSets.filter((s) => s.overlap === minOverlap);
    const chosenIdx = Math.floor(rng() * bestCandidates.length);
    const chosen = bestCandidates[Math.max(0, Math.min(bestCandidates.length - 1, chosenIdx))];
    return { setKey: chosen.setKey, items: [...chosen.items] };
  }

  // Fallback for non-standard/custom banks: pick 5 items with distinct prompts AND distinct responses
  const shuffled = shuffleArray(items, rng);
  const selected: CommMatchItem[] = [];
  const seenPrompts = new Set<string>(excludedPromptKeys ? Array.from(excludedPromptKeys) : []);
  const seenResponses = new Set<string>();

  for (const item of shuffled) {
    if (selected.length >= 5) break;
    const pKey = normalizeKey(item.prompt);
    const rKey = normalizeKey(item.response);
    if (!pKey || !rKey || seenPrompts.has(pKey) || seenResponses.has(rKey)) continue;
    seenPrompts.add(pKey);
    seenResponses.add(rKey);
    selected.push(item);
  }

  if (selected.length < 5) {
    for (const item of shuffled) {
      if (selected.length >= 5) break;
      const rKey = normalizeKey(item.response);
      if (selected.includes(item) || seenResponses.has(rKey)) continue;
      seenResponses.add(rKey);
      selected.push(item);
    }
  }

  return { setKey: null, items: selected };
}

/**
 * Shuffles the 5 responses of a cohesive Communication set ONCE into the shared
 * right-column answer list [A, B, C, D, E] and returns the exact answerIndex (0..4)
 * for each of the 5 left-column questions.
 */
export function buildSharedFiveOptions(
  items: readonly CommMatchItem[],
  rng: () => number = Math.random
): { options: string[]; answerIndices: number[] } {
  const cleanedResponses = items.map((item) => item.response.trim());
  const shuffledOptions = shuffleArray(cleanedResponses, rng);

  const answerIndices = items.map((item) => {
    const targetKey = normalizeKey(item.response);
    const found = shuffledOptions.findIndex((opt) => normalizeKey(opt) === targetKey);
    return found >= 0 ? found : 0;
  });

  return {
    options: shuffledOptions,
    answerIndices,
  };
}

/**
 * Maps each right-column answer index (0..4 for A..E) to the sorted list of
 * 1-based exam question numbers currently paired with it (e.g. { 0: [41], 1: [42, 44] }).
 * Never locks answers so students can freely reassign or spot duplicates immediately.
 */
export function computeAnswerPairings(
  questions: readonly MockExamQuestion[],
  answers: Readonly<Record<string, MockExamAnswer | undefined>>
): Record<number, number[]> {
  const optionCount = questions[0]?.options?.length ?? 5;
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
