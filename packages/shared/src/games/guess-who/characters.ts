import type { LocalizedText } from '../../types/platform.js';

export interface GuessWhoCharacter {
  id: string;
  name: LocalizedText;
  image: string;
  traits: {
    gender: 'male' | 'female';
    hairColor: 'brown' | 'red' | 'black' | 'blonde' | 'white' | 'gray' | 'bald';
    glasses: boolean;
    hat: boolean;
    facialHair: boolean;
    earrings: boolean;
    freckles: boolean;
  };
}

export const GUESS_WHO_CHARACTERS: GuessWhoCharacter[] = [
  {
    id: 'samir',
    name: { ar: 'سمير', en: 'Samir' },
    image: '/assets/guess-who/samir.png',
    traits: { gender: 'male', hairColor: 'brown', glasses: false, hat: false, facialHair: true, earrings: false, freckles: false },
  },
  {
    id: 'layla',
    name: { ar: 'ليلى', en: 'Layla' },
    image: '/assets/guess-who/layla.png',
    traits: { gender: 'female', hairColor: 'red', glasses: true, hat: false, facialHair: false, earrings: false, freckles: true },
  },
  {
    id: 'omar',
    name: { ar: 'عمر', en: 'Omar' },
    image: '/assets/guess-who/omar.png',
    traits: { gender: 'male', hairColor: 'bald', glasses: true, hat: false, facialHair: true, earrings: false, freckles: false },
  },
  {
    id: 'noura',
    name: { ar: 'نورة', en: 'Noura' },
    image: '/assets/guess-who/noura.png',
    traits: { gender: 'female', hairColor: 'black', glasses: false, hat: true, facialHair: false, earrings: true, freckles: false },
  },
  {
    id: 'tariq',
    name: { ar: 'طارق', en: 'Tariq' },
    image: '/assets/guess-who/tariq.png',
    traits: { gender: 'male', hairColor: 'black', glasses: false, hat: false, facialHair: false, earrings: false, freckles: false },
  },
  {
    id: 'salma',
    name: { ar: 'سلمى', en: 'Salma' },
    image: '/assets/guess-who/salma.png',
    traits: { gender: 'female', hairColor: 'blonde', glasses: false, hat: false, facialHair: false, earrings: false, freckles: false },
  },
  {
    id: 'karim',
    name: { ar: 'كريم', en: 'Karim' },
    image: '/assets/guess-who/karim.png',
    traits: { gender: 'male', hairColor: 'red', glasses: false, hat: true, facialHair: false, earrings: false, freckles: true },
  },
  {
    id: 'hana',
    name: { ar: 'هناء', en: 'Hana' },
    image: '/assets/guess-who/hana.png',
    traits: { gender: 'female', hairColor: 'gray', glasses: true, hat: false, facialHair: false, earrings: true, freckles: false },
  },
  {
    id: 'zaid',
    name: { ar: 'زيد', en: 'Zaid' },
    image: '/assets/guess-who/zaid.png',
    traits: { gender: 'male', hairColor: 'brown', glasses: true, hat: false, facialHair: true, earrings: false, freckles: false },
  },
  {
    id: 'yasmin',
    name: { ar: 'ياسمين', en: 'Yasmin' },
    image: '/assets/guess-who/yasmin.png',
    traits: { gender: 'female', hairColor: 'brown', glasses: false, hat: true, facialHair: false, earrings: false, freckles: true },
  },
  {
    id: 'majed',
    name: { ar: 'ماجد', en: 'Majed' },
    image: '/assets/guess-who/majed.png',
    traits: { gender: 'male', hairColor: 'blonde', glasses: false, hat: true, facialHair: true, earrings: false, freckles: false },
  },
  {
    id: 'reem',
    name: { ar: 'ريم', en: 'Reem' },
    image: '/assets/guess-who/reem.png',
    traits: { gender: 'female', hairColor: 'black', glasses: true, hat: false, facialHair: false, earrings: false, freckles: false },
  },
  {
    id: 'faisal',
    name: { ar: 'فيصل', en: 'Faisal' },
    image: '/assets/guess-who/faisal.png',
    traits: { gender: 'male', hairColor: 'white', glasses: false, hat: false, facialHair: true, earrings: false, freckles: false },
  },
  {
    id: 'dana',
    name: { ar: 'دانة', en: 'Dana' },
    image: '/assets/guess-who/dana.png',
    traits: { gender: 'female', hairColor: 'blonde', glasses: false, hat: false, facialHair: false, earrings: false, freckles: false },
  },
  {
    id: 'hassan',
    name: { ar: 'حسن', en: 'Hassan' },
    image: '/assets/guess-who/hassan.png',
    traits: { gender: 'male', hairColor: 'black', glasses: true, hat: false, facialHair: true, earrings: false, freckles: false },
  },
  {
    id: 'lama',
    name: { ar: 'لمى', en: 'Lama' },
    image: '/assets/guess-who/lama.png',
    traits: { gender: 'female', hairColor: 'red', glasses: false, hat: true, facialHair: false, earrings: false, freckles: true },
  },
  {
    id: 'rami',
    name: { ar: 'رامي', en: 'Rami' },
    image: '/assets/guess-who/rami.png',
    traits: { gender: 'male', hairColor: 'brown', glasses: false, hat: false, facialHair: false, earrings: false, freckles: false },
  },
  {
    id: 'maya',
    name: { ar: 'مايا', en: 'Maya' },
    image: '/assets/guess-who/maya.png',
    traits: { gender: 'female', hairColor: 'brown', glasses: true, hat: false, facialHair: false, earrings: false, freckles: false },
  },
  {
    id: 'nasser',
    name: { ar: 'ناصر', en: 'Nasser' },
    image: '/assets/guess-who/nasser.png',
    traits: { gender: 'male', hairColor: 'gray', glasses: false, hat: true, facialHair: true, earrings: false, freckles: false },
  },
  {
    id: 'sara',
    name: { ar: 'سارة', en: 'Sara' },
    image: '/assets/guess-who/sara.png',
    traits: { gender: 'female', hairColor: 'brown', glasses: false, hat: false, facialHair: false, earrings: true, freckles: false },
  },
  {
    id: 'adel',
    name: { ar: 'عادل', en: 'Adel' },
    image: '/assets/guess-who/adel.png',
    traits: { gender: 'male', hairColor: 'blonde', glasses: true, hat: false, facialHair: false, earrings: false, freckles: false },
  },
  {
    id: 'mona',
    name: { ar: 'منى', en: 'Mona' },
    image: '/assets/guess-who/mona.png',
    traits: { gender: 'female', hairColor: 'black', glasses: false, hat: false, facialHair: false, earrings: false, freckles: false },
  },
  {
    id: 'bader',
    name: { ar: 'بدر', en: 'Bader' },
    image: '/assets/guess-who/bader.png',
    traits: { gender: 'male', hairColor: 'brown', glasses: false, hat: true, facialHair: true, earrings: false, freckles: false },
  },
  {
    id: 'joud',
    name: { ar: 'جود', en: 'Joud' },
    image: '/assets/guess-who/joud.png',
    traits: { gender: 'male', hairColor: 'red', glasses: true, hat: false, facialHair: false, earrings: false, freckles: true },
  },
];

export const GUESS_WHO_CHARACTER_MAP = new Map<string, GuessWhoCharacter>(
  GUESS_WHO_CHARACTERS.map((c) => [c.id, c])
);
