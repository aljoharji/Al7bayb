import type { KhammenCategory, KhammenQuestion } from '../types.js';
import { ANIMALS_APPS_QUESTIONS } from './animals_apps.js';
import { CARS_BRANDS_QUESTIONS } from './cars_brands.js';
import { COUNTRIES_CITIES_QUESTIONS } from './countries_cities.js';
import { FOOD_QUESTIONS } from './food.js';
import { MOVIES_GAMES_QUESTIONS } from './movies_games.js';
import { SPORTS_QUESTIONS } from './sports.js';

export const ALL_KHAMMEN_QUESTIONS: KhammenQuestion[] = [
  ...FOOD_QUESTIONS,
  ...COUNTRIES_CITIES_QUESTIONS,
  ...CARS_BRANDS_QUESTIONS,
  ...SPORTS_QUESTIONS,
  ...MOVIES_GAMES_QUESTIONS,
  ...ANIMALS_APPS_QUESTIONS,
];

export function getKhammenQuestionsByCategory(category: KhammenCategory): KhammenQuestion[] {
  if (category === 'all') return ALL_KHAMMEN_QUESTIONS;
  return ALL_KHAMMEN_QUESTIONS.filter((q) => q.category === category);
}
