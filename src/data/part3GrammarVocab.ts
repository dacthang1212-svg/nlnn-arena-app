import { McqQuestion } from '../types/game';
import { A1_PDF_MCQ_QUESTIONS } from './a1Part3Mcq';
import { A2_PDF_MCQ_QUESTIONS } from './a2Part3Mcq';

export const DEFAULT_MCQ_QUESTIONS: McqQuestion[] = [
  ...A1_PDF_MCQ_QUESTIONS,
  ...A2_PDF_MCQ_QUESTIONS,
];
