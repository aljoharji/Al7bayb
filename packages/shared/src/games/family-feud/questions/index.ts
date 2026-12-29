import type { FamilyFeudCategory, FamilyFeudQuestion } from '../types.js';
import { QUESTIONS_DAILY } from './daily.js';
import { QUESTIONS_FOOD } from './food.js';
import { QUESTIONS_FAMILY } from './family.js';
import { QUESTIONS_TRAVEL } from './travel.js';
import { QUESTIONS_TECH } from './tech.js';
import { QUESTIONS_OCCASIONS } from './occasions.js';
import { QUESTIONS_WORK } from './work.js';
import { QUESTIONS_CULTURE } from './culture.js';

export const ALL_FAMILY_FEUD_QUESTIONS: FamilyFeudQuestion[] = [
  ...QUESTIONS_DAILY,
  ...QUESTIONS_FOOD,
  ...QUESTIONS_FAMILY,
  ...QUESTIONS_TRAVEL,
  ...QUESTIONS_TECH,
  ...QUESTIONS_OCCASIONS,
  ...QUESTIONS_WORK,
  ...QUESTIONS_CULTURE,
];

export function getQuestionsByCategory(category: FamilyFeudCategory): FamilyFeudQuestion[] {
  if (category === 'all') return ALL_FAMILY_FEUD_QUESTIONS;
  return ALL_FAMILY_FEUD_QUESTIONS.filter((q) => q.category === category);
}
