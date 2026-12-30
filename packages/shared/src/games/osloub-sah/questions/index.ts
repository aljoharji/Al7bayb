import type { OsloubSahQuestion, OsloubSahCategoryId } from '../types.js';
import { WEIRD_QUESTIONS } from './weird.js';
import { HISTORY_QUESTIONS } from './history.js';
import { SCIENCE_QUESTIONS } from './science.js';
import { LAWS_QUESTIONS } from './laws.js';
import { WORDS_QUESTIONS } from './words.js';

export const OSLOUB_SAH_QUESTIONS: OsloubSahQuestion[] = [
  ...WEIRD_QUESTIONS,
  ...HISTORY_QUESTIONS,
  ...SCIENCE_QUESTIONS,
  ...LAWS_QUESTIONS,
  ...WORDS_QUESTIONS,
];

export function getOsloubQuestionsByCategory(category: OsloubSahCategoryId): OsloubSahQuestion[] {
  if (category === 'all') return OSLOUB_SAH_QUESTIONS;
  return OSLOUB_SAH_QUESTIONS.filter((q) => q.category === category);
}

export {
  WEIRD_QUESTIONS,
  HISTORY_QUESTIONS,
  SCIENCE_QUESTIONS,
  LAWS_QUESTIONS,
  WORDS_QUESTIONS,
};
