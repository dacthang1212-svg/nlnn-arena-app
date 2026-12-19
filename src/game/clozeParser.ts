import { MockExamAnswer, MockExamQuestion } from './modesEngine';

export type ClozeToken =
  | { type: 'text'; text: string }
  | {
      type: 'blank';
      raw: string;
      rawNumber: number;
      /** 0-based index into part5Questions */
      localIndex: number;
      /** 1-based exam question number (e.g. 36–40 on A1, 46–50 on A2) */
      displayNumber: number;
      questionId: string;
      questionIndex: number;
    };

export interface ParsedClozePassage {
  paragraphs: ClozeToken[][];
  hasBlanks: boolean;
  blankCount: number;
}

/**
 * Matches common cloze blank formats found in Vietnamese & Cambridge A1/A2 exam banks:
 * - ___ (36) ___ / ___(36)___ / _____(1)_____
 * - (36) ___ / (36)_____ / (1) ....
 * - [36] ___ / [36]
 * - ___ (36) / ____(1)
 * - Standalone (36) when matching a Part V question number or 1..N blank index
 */
const CLOZE_BLANK_REGEX =
  /(?:_{2,}\s*\((\d+)\)\s*_{2,}|\((\d+)\)\s*(?:_{2,}|\.{3,})|\[\s*(\d+)\s*\](?:\s*(?:_{2,}|\.{3,}))?|(?:_{2,}|\.{3,})\s*\((\d+)\)|\((\d+)\))/g;

/**
 * Resolves a numeric blank marker (e.g. 36, 46, or local 1..5) to its exact Part V question.
 * Priority:
 * 1) Exact match against exam question number (`q.index + 1`, e.g., 36–40 in A1 or 46–50 in A2)
 * 2) 1-based local index inside `questions` (1..questions.length)
 */
export function resolveClozeQuestionIndex(
  rawNumber: number,
  questions: readonly MockExamQuestion[]
): number | null {
  if (!Number.isInteger(rawNumber) || rawNumber <= 0 || questions.length === 0) {
    return null;
  }

  // 1. Exact exam question number match (e.g., (36) -> index 35)
  const exactIdx = questions.findIndex((q) => q.index + 1 === rawNumber);
  if (exactIdx >= 0) return exactIdx;

  // 2. Local 1..N match (e.g., (1) -> questions[0])
  if (rawNumber >= 1 && rawNumber <= questions.length) {
    return rawNumber - 1;
  }

  return null;
}

/**
 * Parses a Part V Reading 4 passage into paragraphs of text and mapped blank tokens.
 * Safely falls back to plain text paragraphs (`hasBlanks: false`) if the passage is a pure
 * reading comprehension text without blanks.
 */
export function parseClozePassage(
  passage: string,
  questions: readonly MockExamQuestion[]
): ParsedClozePassage {
  const normalized = passage.replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return { paragraphs: [], hasBlanks: false, blankCount: 0 };
  }

  const rawParagraphs = normalized.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const paragraphs: ClozeToken[][] = [];
  let blankCount = 0;

  for (const para of rawParagraphs) {
    const tokens: ClozeToken[] = [];
    let lastIndex = 0;
    CLOZE_BLANK_REGEX.lastIndex = 0;

    let match: RegExpExecArray | null;
    while ((match = CLOZE_BLANK_REGEX.exec(para)) !== null) {
      const fullMatch = match[0];
      const numStr = match[1] ?? match[2] ?? match[3] ?? match[4] ?? match[5];
      const rawNumber = Number(numStr);
      const localIndex = resolveClozeQuestionIndex(rawNumber, questions);

      // For bare `(N)` without underscores/brackets, only treat as a blank if it maps cleanly
      // AND is not part of a parenthetical note like "(1–5)" (already excluded by regex).
      if (localIndex === null) {
        continue;
      }

      if (match.index > lastIndex) {
        tokens.push({ type: 'text', text: para.slice(lastIndex, match.index) });
      }

      const targetQuestion = questions[localIndex];
      tokens.push({
        type: 'blank',
        raw: fullMatch,
        rawNumber,
        localIndex,
        displayNumber: targetQuestion.index + 1,
        questionId: targetQuestion.id,
        questionIndex: targetQuestion.index,
      });
      blankCount += 1;
      lastIndex = match.index + fullMatch.length;
    }

    if (lastIndex < para.length) {
      tokens.push({ type: 'text', text: para.slice(lastIndex) });
    }

    paragraphs.push(tokens.length > 0 ? tokens : [{ type: 'text', text: para }]);
  }

  return {
    paragraphs,
    hasBlanks: blankCount > 0,
    blankCount,
  };
}

/**
 * Returns the currently selected option text for a Part V cloze question, or null if unanswered.
 */
export function getClozeFilledWord(
  question: MockExamQuestion,
  answer: MockExamAnswer | undefined
): string | null {
  if (!answer || answer.kind !== 'choice' || !question.options) return null;
  const chosen = question.options[answer.chosenIndex];
  return typeof chosen === 'string' && chosen.trim().length > 0 ? chosen.trim() : null;
}

/**
 * Formats a Part V question prompt cleanly so local "(1)" references display the actual exam
 * question number (e.g., "(36)" in A1 or "(46)" in A2) for consistent orientation.
 */
export function formatPart5PromptForDisplay(
  prompt: string,
  localIndex: number,
  examQuestionNumber: number
): string {
  const localNum = localIndex + 1;
  if (localNum === examQuestionNumber) return prompt;
  return prompt
    .replace(new RegExp(`space\\s*\\(${localNum}\\)`, 'gi'), `space (${examQuestionNumber})`)
    .replace(new RegExp(`\\(${localNum}\\)\\s*_{2,}`, 'g'), `(${examQuestionNumber}) _____`);
}
