import { QuestionBank } from '../types/game';
import { DEFAULT_MCQ_QUESTIONS } from './part3GrammarVocab';
import { DEFAULT_COMM_ITEMS, DEFAULT_SIGN_ITEMS } from './part2SignsAndComm';
import { DEFAULT_SCRAMBLE_QUESTIONS } from './part7Scramble';

export const DEFAULT_QUESTION_BANK: QuestionBank = {
  mcq: DEFAULT_MCQ_QUESTIONS,
  signs: DEFAULT_SIGN_ITEMS,
  communication: DEFAULT_COMM_ITEMS,
  scramble: DEFAULT_SCRAMBLE_QUESTIONS,
};
