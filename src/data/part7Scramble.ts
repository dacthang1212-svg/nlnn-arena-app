import { ScrambleQuestion } from '../types/game';
import { A1_PDF_SCRAMBLE_QUESTIONS } from './a1Part2SignsCommScramble';
import { A2_PDF_SCRAMBLE_QUESTIONS } from './a2Part2SignsCommScramble';

export const DEFAULT_SCRAMBLE_QUESTIONS: ScrambleQuestion[] = [
  ...A1_PDF_SCRAMBLE_QUESTIONS,
  ...A2_PDF_SCRAMBLE_QUESTIONS,
];
