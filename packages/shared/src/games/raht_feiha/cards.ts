import type { LocalizedText } from '../../types/platform.js';
import type { RahtFeihaCardType } from './types.js';

export interface RahtFeihaCardMeta {
  type: RahtFeihaCardType;
  title: LocalizedText;
  shortTag: LocalizedText;
  description: LocalizedText;
  category: 'hazard' | 'defuse' | 'action' | 'combo';
  accentColor: string;
  bgTint: string;
  deckCount: number; // standard deck count (excluding raht_feiha & bisht which are rule-controlled)
}

export const RAHT_FEIHA_CARD_META: Record<RahtFeihaCardType, RahtFeihaCardMeta> = {
  raht_feiha: {
    type: 'raht_feiha',
    title: { ar: 'رحت فيها!', en: 'Raht Feiha!' },
    shortTag: { ar: 'خطر', en: 'BOOM' },
    description: {
      ar: 'إذا سحبت هذا الكرت وما معك بشت، تخرج من الجولة فوراً!',
      en: 'If you draw this without a Bisht, you are eliminated immediately!',
    },
    category: 'hazard',
    accentColor: '#d93829',
    bgTint: '#fdecea',
    deckCount: 0,
  },
  bisht: {
    type: 'bisht',
    title: { ar: 'البشت', en: 'The Bisht' },
    shortTag: { ar: 'نجاة', en: 'DEFUSE' },
    description: {
      ar: 'ينقذك من كرت «رحت فيها» ويسمح لك بإرجاعه في أي مكان بالرزمة سراً.',
      en: 'Saves you from Raht Feiha and lets you secretly place it back anywhere in the deck.',
    },
    category: 'defuse',
    accentColor: '#c78c20',
    bgTint: '#fef7e5',
    deckCount: 0,
  },
  nope: {
    type: 'nope',
    title: { ar: 'لا / وقف!', en: 'Nope!' },
    shortTag: { ar: 'إلغاء', en: 'NOPE' },
    description: {
      ar: 'يُلغي أي كرت أكشن أو كومبو لعبه خصمك (ما عدا رحت فيها والبشت).',
      en: 'Cancels any action or combo played by another player (except Raht Feiha & Bisht).',
    },
    category: 'action',
    accentColor: '#b91c1c',
    bgTint: '#fef2f2',
    deckCount: 5,
  },
  attack: {
    type: 'attack',
    title: { ar: 'هجوم (دبّل)', en: 'Attack (2x)' },
    shortTag: { ar: 'هجوم', en: '2X' },
    description: {
      ar: 'أنهِ دورك بدون سحب، وأجبر اللاعب التالي على لعب دورين متتاليين!',
      en: 'End your turn without drawing and force the next player to take 2 turns!',
    },
    category: 'action',
    accentColor: '#ea580c',
    bgTint: '#fff7ed',
    deckCount: 4,
  },
  skip: {
    type: 'skip',
    title: { ar: 'تخطي', en: 'Skip' },
    shortTag: { ar: 'طنش', en: 'SKIP' },
    description: {
      ar: 'أنهِ دورك فوراً بدون ما تسحب أي كرت من الرزمة.',
      en: 'Immediately end your turn without drawing a card.',
    },
    category: 'action',
    accentColor: '#2563eb',
    bgTint: '#eff6ff',
    deckCount: 4,
  },
  shuffle: {
    type: 'shuffle',
    title: { ar: 'اخلط الرزمة', en: 'Shuffle' },
    shortTag: { ar: 'خلط', en: 'SHUFFLE' },
    description: {
      ar: 'أعد خلط رزمة السحب عشوائياً لتخرب خطط اللي بعدك!',
      en: 'Randomly reshuffle the draw pile to ruin opponents’ plans!',
    },
    category: 'action',
    accentColor: '#7c3aed',
    bgTint: '#f5f3ff',
    deckCount: 4,
  },
  see_future: {
    type: 'see_future',
    title: { ar: 'شوف المستقبل', en: 'See Future' },
    shortTag: { ar: 'كشف 3', en: 'PEEK 3' },
    description: {
      ar: 'اكشف أول 3 كروت من أعلى الرزمة سراً بدون تغيير ترتيبها.',
      en: 'Privately peek at the top 3 cards of the draw pile.',
    },
    category: 'action',
    accentColor: '#0d9488',
    bgTint: '#f0fdfa',
    deckCount: 5,
  },
  favor: {
    type: 'favor',
    title: { ar: 'فزعة (اطلب كرت)', en: 'Favor' },
    shortTag: { ar: 'فزعة', en: 'FAVOR' },
    description: {
      ar: 'اختر لاعباً ليُجبر على إعطائك كرتاً من يده.',
      en: 'Choose a player who must give you 1 card from their hand.',
    },
    category: 'action',
    accentColor: '#4f46e5',
    bgTint: '#eef2ff',
    deckCount: 4,
  },
  char_shai: {
    type: 'char_shai',
    title: { ar: 'بيالة شاي', en: 'Tea Glass' },
    shortTag: { ar: 'طقم', en: 'COMBO' },
    description: {
      ar: 'اجمع كرتين متطابقين لسرقة كرت عشوائي، أو 3 لتسمية كرت محدد!',
      en: 'Play 2 matching to steal a random card, or 3 matching to name a card!',
    },
    category: 'combo',
    accentColor: '#b45309',
    bgTint: '#fffbeb',
    deckCount: 4,
  },
  char_dallah: {
    type: 'char_dallah',
    title: { ar: 'دلة قهوة', en: 'Coffee Dallah' },
    shortTag: { ar: 'طقم', en: 'COMBO' },
    description: {
      ar: 'اجمع كرتين متطابقين لسرقة كرت عشوائي، أو 3 لتسمية كرت محدد!',
      en: 'Play 2 matching to steal a random card, or 3 matching to name a card!',
    },
    category: 'combo',
    accentColor: '#92400e',
    bgTint: '#fef3c7',
    deckCount: 4,
  },
  char_shemagh: {
    type: 'char_shemagh',
    title: { ar: 'شماغ طاير', en: 'Flying Shemagh' },
    shortTag: { ar: 'طقم', en: 'COMBO' },
    description: {
      ar: 'اجمع كرتين متطابقين لسرقة كرت عشوائي، أو 3 لتسمية كرت محدد!',
      en: 'Play 2 matching to steal a random card, or 3 matching to name a card!',
    },
    category: 'combo',
    accentColor: '#be123c',
    bgTint: '#fff1f2',
    deckCount: 4,
  },
  char_kabsa: {
    type: 'char_kabsa',
    title: { ar: 'صحن كبسة', en: 'Kabsa Feast' },
    shortTag: { ar: 'طقم', en: 'COMBO' },
    description: {
      ar: 'اجمع كرتين متطابقين لسرقة كرت عشوائي، أو 3 لتسمية كرت محدد!',
      en: 'Play 2 matching to steal a random card, or 3 matching to name a card!',
    },
    category: 'combo',
    accentColor: '#15803d',
    bgTint: '#f0fdf4',
    deckCount: 4,
  },
  char_camel: {
    type: 'char_camel',
    title: { ar: 'ناقة رايقة', en: 'Chill Camel' },
    shortTag: { ar: 'طقم', en: 'COMBO' },
    description: {
      ar: 'اجمع كرتين متطابقين لسرقة كرت عشوائي، أو 3 لتسمية كرت محدد!',
      en: 'Play 2 matching to steal a random card, or 3 matching to name a card!',
    },
    category: 'combo',
    accentColor: '#0369a1',
    bgTint: '#f0f9ff',
    deckCount: 4,
  },
};

export const CHARACTER_CARD_TYPES: RahtFeihaCardType[] = [
  'char_shai',
  'char_dallah',
  'char_shemagh',
  'char_kabsa',
  'char_camel',
];

export const REQUESTABLE_CARD_TYPES: RahtFeihaCardType[] = [
  'bisht',
  'nope',
  'attack',
  'skip',
  'shuffle',
  'see_future',
  'favor',
  'char_shai',
  'char_dallah',
  'char_shemagh',
  'char_kabsa',
  'char_camel',
];
