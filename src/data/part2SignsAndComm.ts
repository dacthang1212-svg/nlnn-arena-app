import { CommMatchItem, SignMatchItem } from '../types/game';
import { A1_PDF_COMM_ITEMS, A1_PDF_SIGN_ITEMS } from './a1Part2SignsCommScramble';
import { A2_PDF_COMM_ITEMS, A2_PDF_SIGN_ITEMS } from './a2Part2SignsCommScramble';

export const DEFAULT_SIGN_ITEMS: SignMatchItem[] = [
  ...A1_PDF_SIGN_ITEMS,
  ...A2_PDF_SIGN_ITEMS,
];

export const DEFAULT_COMM_ITEMS: CommMatchItem[] = [
  ...A1_PDF_COMM_ITEMS,
  ...A2_PDF_COMM_ITEMS,
];
