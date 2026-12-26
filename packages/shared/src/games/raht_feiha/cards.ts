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

// Unified slate-indigo palette for all 5 character/combo cards so players never confuse them with Bisht or action cards
const CHAR_ACCENT = '#334155';
const CHAR_BG = '#f1f5f9';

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
    accentColor: '#dc2626',
    bgTint: '#fee2e2',
    deckCount: 0,
  },
  bisht: {
    type: 'bisht',
    title: { ar: 'البشت', en: 'Al-Bisht' },
    shortTag: { ar: 'نجاة', en: 'DEFUSE' },
    description: {
      ar: 'ينقذك من كرت «رحت فيها» ويسمح لك بإرجاعه في أي مكان بالرزمة سراً.',
      en: 'Saves you from Raht Feiha and lets you secretly place it back anywhere in the deck.',
    },
    category: 'defuse',
    accentColor: '#16a34a',
    bgTint: '#ffffff',
    deckCount: 0,
  },
  nope: {
    type: 'nope',
    title: { ar: 'ما يمشي', en: 'Ma Yamshi (Nope)' },
    shortTag: { ar: 'أوقف', en: 'NOPE' },
    description: {
      ar: 'أوقف أي لاعب لمّرة واحدة! يُلغي أي كرت أكشن أو طقم لعبه خصمك.',
      en: 'Cancels any action or combo played by another player (except Raht Feiha & Bisht).',
    },
    category: 'action',
    accentColor: '#dc2626',
    bgTint: '#ffffff',
    deckCount: 5,
  },
  attack: {
    type: 'attack',
    title: { ar: 'هجوم', en: 'Attack (2x)' },
    shortTag: { ar: 'هجوم', en: '2X' },
    description: {
      ar: 'أنهِ دورك بدون سحب، وأجبر اللاعب التالي على لعب دورين متتاليين!',
      en: 'End your turn without drawing and force the next player to take 2 turns!',
    },
    category: 'action',
    accentColor: '#ea580c',
    bgTint: '#ffffff',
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
    bgTint: '#ffffff',
    deckCount: 4,
  },
  shuffle: {
    type: 'shuffle',
    title: { ar: 'لخبط', en: 'Lakhbit (Shuffle)' },
    shortTag: { ar: 'لخبطة', en: 'SHUFFLE' },
    description: {
      ar: 'أعد ترتيب أوراق اللعبة عشوائياً لتخرب خطط اللي بعدك!',
      en: 'Randomly reshuffle the draw pile to ruin opponents’ plans!',
    },
    category: 'action',
    accentColor: '#ca8a04',
    bgTint: '#ffffff',
    deckCount: 4,
  },
  see_future: {
    type: 'see_future',
    title: { ar: 'هكر', en: 'Hacker' },
    shortTag: { ar: 'كشف 3', en: 'PEEK 3' },
    description: {
      ar: 'اكشف أول 3 كروت من أعلى الرزمة سراً بدون تغيير ترتيبها.',
      en: 'Hack the deck to privately peek at the top 3 cards.',
    },
    category: 'action',
    accentColor: '#15803d',
    bgTint: '#ffffff',
    deckCount: 5,
  },
  favor: {
    type: 'favor',
    title: { ar: 'فزعة', en: 'Favor' },
    shortTag: { ar: 'فزعة', en: 'FAVOR' },
    description: {
      ar: 'اختر لاعباً ليُجبر على إعطائك كرتاً من يده.',
      en: 'Choose a player who must give you 1 card from their hand.',
    },
    category: 'action',
    accentColor: '#db2777',
    bgTint: '#ffffff',
    deckCount: 4,
  },
  char_shai: {
    type: 'char_shai',
    title: { ar: 'راعي الشاهي', en: 'Tea Guy' },
    shortTag: { ar: 'شخصية', en: 'CHAR' },
    description: {
      ar: '2 متطابقة: سرقة عشوائية | 3 متطابقة: اطلب كرتاً محدداً | 5 مختلفة: خذ كرتاً من الأرض.',
      en: '2 matching: random steal | 3 matching: name a card | 5 different: take from discard.',
    },
    category: 'combo',
    accentColor: CHAR_ACCENT,
    bgTint: CHAR_BG,
    deckCount: 4,
  },
  char_dallah: {
    type: 'char_dallah',
    title: { ar: 'الشايب', en: 'Al-Shayeb' },
    shortTag: { ar: 'شخصية', en: 'CHAR' },
    description: {
      ar: '2 متطابقة: سرقة عشوائية | 3 متطابقة: اطلب كرتاً محدداً | 5 مختلفة: خذ كرتاً من الأرض.',
      en: '2 matching: random steal | 3 matching: name a card | 5 different: take from discard.',
    },
    category: 'combo',
    accentColor: CHAR_ACCENT,
    bgTint: CHAR_BG,
    deckCount: 4,
  },
  char_shemagh: {
    type: 'char_shemagh',
    title: { ar: 'أبو شماغ', en: 'Abu Shemagh' },
    shortTag: { ar: 'شخصية', en: 'CHAR' },
    description: {
      ar: '2 متطابقة: سرقة عشوائية | 3 متطابقة: اطلب كرتاً محدداً | 5 مختلفة: خذ كرتاً من الأرض.',
      en: '2 matching: random steal | 3 matching: name a card | 5 different: take from discard.',
    },
    category: 'combo',
    accentColor: CHAR_ACCENT,
    bgTint: CHAR_BG,
    deckCount: 4,
  },
  char_kabsa: {
    type: 'char_kabsa',
    title: { ar: 'الدافور', en: 'Al-Dafoor' },
    shortTag: { ar: 'شخصية', en: 'CHAR' },
    description: {
      ar: '2 متطابقة: سرقة عشوائية | 3 متطابقة: اطلب كرتاً محدداً | 5 مختلفة: خذ كرتاً من الأرض.',
      en: '2 matching: random steal | 3 matching: name a card | 5 different: take from discard.',
    },
    category: 'combo',
    accentColor: CHAR_ACCENT,
    bgTint: CHAR_BG,
    deckCount: 4,
  },
  char_camel: {
    type: 'char_camel',
    title: { ar: 'المهايطي', en: 'Al-Muhayti' },
    shortTag: { ar: 'شخصية', en: 'CHAR' },
    description: {
      ar: '2 متطابقة: سرقة عشوائية | 3 متطابقة: اطلب كرتاً محدداً | 5 مختلفة: خذ كرتاً من الأرض.',
      en: '2 matching: random steal | 3 matching: name a card | 5 different: take from discard.',
    },
    category: 'combo',
    accentColor: CHAR_ACCENT,
    bgTint: CHAR_BG,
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
