import type { DixitCardDef, DixitPackId } from './types.js';
import type { LocalizedText } from '../../types/platform.js';

export const DIXIT_PACK_LABELS: Record<DixitPackId, { label: LocalizedText; description: LocalizedText }> = {
  dreams: {
    label: { ar: 'أحلام السريالية', en: 'Surreal Dreams' },
    description: { ar: 'جزر طائرة، مفاتيح السحاب، وساعات تذوب في النجوم', en: 'Floating islands, cloud keys, and starry hourglasses' },
  },
  eastern: {
    label: { ar: 'أساطير الشرق', en: 'Eastern Fables' },
    description: { ar: 'بساط الريح، فوانيس المجرة، وعنقاء الحبر الذهبي', en: 'Flying carpets, nebula lanterns, and golden ink phoenixes' },
  },
  forest: {
    label: { ar: 'غابة الحكايات', en: 'Enchanted Forest' },
    description: { ar: 'فطر مضيء، بومة ميكانيكية، وأيل بقرون النجوم', en: 'Glowing mushrooms, clockwork owls, and starry stags' },
  },
  time: {
    label: { ar: 'مرآة الزمن', en: 'Mirror of Time' },
    description: { ar: 'ساعات مزهرة، مناطيد الكتب، ومفاتيح البيانو الطائرة', en: 'Blooming watches, book balloons, and piano-key railways' },
  },
};

const CARD_TITLES: Array<[string, string, DixitPackId]> = [
  // Pack 1: Dreams (01-18)
  ['الجزيرة المقلوبة', 'Upside-Down Island', 'dreams'],
  ['مفتاح السحاب', 'Key to the Clouds', 'dreams'],
  ['ساعة البحر النجمي', 'Starry Ocean Hourglass', 'dreams'],
  ['السفينة المجنحة', 'Winged Sailboat', 'dreams'],
  ['خيط القمر الأحمر', 'Red Thread of the Moon', 'dreams'],
  ['سُلّم الشفق القطبي', 'Aurora Staircase', 'dreams'],
  ['باب الصحراء والثلج', 'Desert Winter Door', 'dreams'],
  ['حوت المكتبة', 'Library Whale', 'dreams'],
  ['مظلة النجوم', 'Umbrella of Stars', 'dreams'],
  ['منارة الفنجان', 'Teacup Lighthouse', 'dreams'],
  ['ثعلب الطائرة الورقية', 'Paper Plane Fox', 'dreams'],
  ['شجرة المصابيح', 'Lantern Tree', 'dreams'],
  ['رقصة الظلال', 'Dancing Shadows', 'dreams'],
  ['سلم نحو زحل', 'Ladder to Saturn', 'dreams'],
  ['قفص المجرة', 'Galaxy Birdcage', 'dreams'],
  ['جسر الكتب', 'Bridge of Books', 'dreams'],
  ['بالون البيت الطائر', 'Floating House Balloon', 'dreams'],
  ['العملاق النائم', 'Sleeping Wildflower Giant', 'dreams'],
  // Pack 2: Eastern (19-36)
  ['بساط الكثبان', 'Dunes Flying Carpet', 'eastern'],
  ['فانوس السديم', 'Nebula Brass Lantern', 'eastern'],
  ['عنقاء المحبرة', 'Inkwell Phoenix', 'eastern'],
  ['واحة المحارة', 'Seashell Oasis', 'eastern'],
  ['الهدهد والأسطرلاب', 'Hoopoe & Astrolabe', 'eastern'],
  ['هلال السطوح', 'Rooftop Crescent', 'eastern'],
  ['قافلة مرآة النجوم', 'Starlight Mirror Caravan', 'eastern'],
  ['مخطوطة النهر', 'River Scroll', 'eastern'],
  ['نخلة الفوانيس', 'Lantern Palm Tree', 'eastern'],
  ['رمانة المدن المضيئة', 'City Pomegranate', 'eastern'],
  ['سفينة البخور', 'Incense Cloud Dhow', 'eastern'],
  ['ساعة الغبار الذهبي', 'Gold Dust Hourglass', 'eastern'],
  ['نافذة المرجان', 'Coral Arch Window', 'eastern'],
  ['طاووس الأقمار', 'Moonfeather Peacock', 'eastern'],
  ['بوصلة النجم', 'Starlight Compass', 'eastern'],
  ['إبريق الليل', 'Night Sky Teapot', 'eastern'],
  ['مرآة الجنة', 'Desert Garden Mirror', 'eastern'],
  ['صقر البرج الطائر', 'Chess Tower Falcon', 'eastern'],
  // Pack 3: Forest (37-54)
  ['قرية الفطر المضيء', 'Glowing Mushroom Village', 'forest'],
  ['بومة التروس والهلال', 'Clockwork Crescent Owl', 'forest'],
  ['الثعلب المتوّج', 'Crowned Mist Fox', 'forest'],
  ['بيت الشجرة الدافئ', 'Lantern Oak Treehouse', 'forest'],
  ['أيل الأبراج', 'Constellation Stag', 'forest'],
  ['الباب الأخضر السري', 'Secret Mossy Door', 'forest'],
  ['قارب الورق المضيء', 'Glowing River Paper Boat', 'forest'],
  ['كمان اليراعات', 'Crystal Firefly Violin', 'forest'],
  ['سنجاب ورقة الخريف', 'Autumn Leaf Umbrella', 'forest'],
  ['شلال الفضة', 'Silver Waterfall Bowl', 'forest'],
  ['قنفذ الفانوس', 'Lantern Hedgehog', 'forest'],
  ['شبكة الندى الذهبية', 'Golden Dewdrop Web', 'forest'],
  ['دب التفاحة', 'Apple Hollow Bear', 'forest'],
  ['بجع المجرة', 'Galaxy Pond Swans', 'forest'],
  ['فراشة الزجاج المعشق', 'Stained-Glass Butterfly', 'forest'],
  ['أرجوحة الغيمة', 'Cloud Swing', 'forest'],
  ['بئر قوس قزح', 'Rainbow Stone Well', 'forest'],
  ['أرنب الحكايات', 'Storybook Rabbit', 'forest'],
  // Pack 4: Time (55-72)
  ['ساعة الورد', 'Blooming Pocket Watch', 'time'],
  ['مرآة الفصول', 'Mirror of Seasons', 'time'],
  ['منطاد الحكاية', 'Storybook Hot Air Balloon', 'time'],
  ['عازف قوس قزح', 'Rainbow Violinist', 'time'],
  ['منارة الأبراج', 'Constellation Lighthouse', 'time'],
  ['شطرنج الغروب', 'Sunset Sky Chessboard', 'time'],
  ['فونوغراف الفراشات', 'Butterfly Gramophone', 'time'],
  ['قطار مفاتيح البيانو', 'Piano Key Train', 'time'],
  ['ريشة نهر النجوم', 'Starlight Quill', 'time'],
  ['مطياف الكواكب', 'Planet Kaleidoscope', 'time'],
  ['قناعا الشمس والقمر', 'Sun & Moon Masks', 'time'],
  ['ساعة الشجرة العتيقة', 'Grandfather Clock Tree', 'time'],
  ['دراجة الأجنحة', 'Winged Moon Bicycle', 'time'],
  ['كرة الصيف الثلجية', 'Summer Beach Snowglobe', 'time'],
  ['كركي الأوريغامي الذهبي', 'Golden Origami Crane', 'time'],
  ['تلسكوب عين السماء', 'Sky Eye Telescope', 'time'],
  ['خيط القلب الأحمر', 'Red Yarn Heart', 'time'],
  ['كرسي الفجر الهادئ', 'Dawn Cloud Chair', 'time'],
];

export const BUILTIN_DIXIT_CARDS: DixitCardDef[] = CARD_TITLES.map(([ar, en, packId], idx) => {
  const num = String(idx + 1).padStart(2, '0');
  return {
    id: `dixit_${num}`,
    packId,
    imagePath: `cards/dixit/card_${num}.webp`,
    title: { ar, en },
  };
});

export const BUILTIN_CARD_MAP: Record<string, DixitCardDef> = Object.fromEntries(
  BUILTIN_DIXIT_CARDS.map((c) => [c.id, c])
);

export function getCardsForPackSelection(packSelection: string): DixitCardDef[] {
  if (packSelection === 'dreams_eastern') {
    return BUILTIN_DIXIT_CARDS.filter((c) => c.packId === 'dreams' || c.packId === 'eastern');
  }
  if (packSelection === 'forest_time') {
    return BUILTIN_DIXIT_CARDS.filter((c) => c.packId === 'forest' || c.packId === 'time');
  }
  if (packSelection === 'dreams' || packSelection === 'eastern' || packSelection === 'forest' || packSelection === 'time') {
    return BUILTIN_DIXIT_CARDS.filter((c) => c.packId === packSelection);
  }
  return BUILTIN_DIXIT_CARDS;
}
