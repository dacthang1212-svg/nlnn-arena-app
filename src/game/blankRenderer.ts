/**
 * Pure helpers for parsing fill-in-the-blank prompts (1 or more blanks)
 * and mapping compound option strings like "Have / done" or "How long / Since"
 * strictly by slot index (0 -> "Have", 1 -> "done").
 */

const BLANK_PATTERN = /_{2,}/g;
const COMPOUND_SEPARATOR = /\s*\/\s*/;

/**
 * Splits a question prompt on every blank placeholder (e.g. "___", "_____").
 * If the returned array has length N, there are (N - 1) blank slots.
 */
export function splitPromptByBlanks(prompt: string): string[] {
  if (!prompt) return [''];
  return prompt.split(BLANK_PATTERN);
}

/**
 * Resolves the exact text to display in each blank slot (0..blankCount - 1).
 *
 * Rules:
 * - If blankCount <= 0: returns [].
 * - If optionText is empty/null: returns an array of `null` (caller shows placeholder).
 * - If blankCount === 1: returns `[optionText.trim()]` unchanged.
 * - If blankCount >= 2: splits `optionText` on `/` (with surrounding spaces trimmed)
 *   and assigns part[i] strictly to slot i. Never duplicates the full "X / Y" string
 *   across multiple blanks.
 */
export function resolveBlankSlotValues(
  optionText: string | null | undefined,
  blankCount: number
): (string | null)[] {
  if (blankCount <= 0) return [];
  const trimmed = typeof optionText === 'string' ? optionText.trim() : '';
  if (!trimmed) {
    return Array.from({ length: blankCount }, () => null);
  }

  if (blankCount === 1) {
    return [trimmed];
  }

  const parts = trimmed
    .split(COMPOUND_SEPARATOR)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);

  return Array.from({ length: blankCount }, (_, slotIdx) => parts[slotIdx] ?? null);
}
