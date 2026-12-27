import type { SpeedCupsCard, SpeedCupsColor, SpeedCupsSlotPos } from './types.js';

export const HORIZONTAL_SLOTS: SpeedCupsSlotPos[] = [
  { x: 14, y: 50 },
  { x: 32, y: 50 },
  { x: 50, y: 50 },
  { x: 68, y: 50 },
  { x: 86, y: 50 },
];

/** Bottom-to-top stack: index 0 is base, index 4 is top */
export const VERTICAL_SLOTS: SpeedCupsSlotPos[] = [
  { x: 50, y: 84 },
  { x: 50, y: 67 },
  { x: 50, y: 50 },
  { x: 50, y: 33 },
  { x: 50, y: 16 },
];

function hCard(id: string, titleAr: string, titleEn: string, solution: SpeedCupsColor[]): SpeedCupsCard {
  return {
    id,
    type: 'horizontal',
    theme: 'row',
    title: { ar: titleAr, en: titleEn },
    slots: HORIZONTAL_SLOTS,
    solution,
  };
}

function vCard(id: string, titleAr: string, titleEn: string, solution: SpeedCupsColor[]): SpeedCupsCard {
  return {
    id,
    type: 'vertical',
    theme: 'tower',
    title: { ar: titleAr, en: titleEn },
    slots: VERTICAL_SLOTS,
    solution,
  };
}

export const SPEED_CUPS_CARDS: SpeedCupsCard[] = [
  // ── 12 Horizontal Row Cards ──────────────────────────────────────────
  hCard('h-01', 'صف الألوان ١', 'Color Row 1', ['red', 'blue', 'yellow', 'green', 'black']),
  hCard('h-02', 'صف الألوان ٢', 'Color Row 2', ['black', 'green', 'yellow', 'blue', 'red']),
  hCard('h-03', 'قطار سريع', 'Express Line', ['yellow', 'red', 'black', 'blue', 'green']),
  hCard('h-04', 'قوس البداية', 'Starting Line', ['green', 'yellow', 'blue', 'red', 'black']),
  hCard('h-05', 'صف التحدي', 'Challenge Row', ['blue', 'black', 'red', 'green', 'yellow']),
  hCard('h-06', 'موجة ألوان', 'Color Wave', ['red', 'green', 'blue', 'black', 'yellow']),
  hCard('h-07', 'طابور السرعة', 'Speed Queue', ['black', 'yellow', 'green', 'red', 'blue']),
  hCard('h-08', 'جسر الألوان', 'Color Bridge', ['green', 'red', 'yellow', 'black', 'blue']),
  hCard('h-09', 'سباق المسار', 'Track Sprint', ['blue', 'yellow', 'black', 'green', 'red']),
  hCard('h-10', 'صف التناغم', 'Harmony Row', ['yellow', 'black', 'green', 'blue', 'red']),
  hCard('h-11', 'إشارة سريعة', 'Quick Signal', ['red', 'black', 'yellow', 'blue', 'green']),
  hCard('h-12', 'خط النهاية', 'Finish Line', ['green', 'blue', 'red', 'yellow', 'black']),

  // ── 12 Vertical Tower Cards (bottom -> top) ──────────────────────────
  vCard('v-01', 'برج المراقبة', 'Watch Tower', ['black', 'red', 'blue', 'yellow', 'green']),
  vCard('v-02', 'عمود السرعة', 'Speed Pillar', ['green', 'blue', 'yellow', 'red', 'black']),
  vCard('v-03', 'منارة الشاطئ', 'Lighthouse', ['black', 'yellow', 'red', 'blue', 'green']),
  vCard('v-04', 'برج التوازن', 'Balance Stack', ['blue', 'green', 'black', 'yellow', 'red']),
  vCard('v-05', 'ناطحة سحاب', 'Skyscraper', ['red', 'black', 'green', 'blue', 'yellow']),
  vCard('v-06', 'برج القلعة', 'Castle Keep', ['yellow', 'red', 'blue', 'black', 'green']),
  vCard('v-07', 'صاروخ الإطلاق', 'Launch Stack', ['black', 'blue', 'green', 'red', 'yellow']),
  vCard('v-08', 'برج الإشارة', 'Signal Tower', ['green', 'black', 'red', 'yellow', 'blue']),
  vCard('v-09', 'عمود النور', 'Light Column', ['yellow', 'blue', 'black', 'green', 'red']),
  vCard('v-10', 'برج البوصلة', 'Compass Spire', ['red', 'yellow', 'green', 'black', 'blue']),
  vCard('v-11', 'قمة الجبل', 'Mountain Peak', ['blue', 'black', 'yellow', 'red', 'green']),
  vCard('v-12', 'البرج الذهبي', 'Golden Spire', ['black', 'green', 'blue', 'yellow', 'red']),

  // ── 16 Picture-Guided Cluster Cards ──────────────────────────────────
  {
    id: 'c-house-1',
    type: 'cluster',
    theme: 'house',
    title: { ar: 'منزل دافئ', 'en': 'Cozy House' },
    slots: [
      { x: 50, y: 20 }, // roof peak
      { x: 28, y: 46 }, // upper-left
      { x: 72, y: 46 }, // upper-right
      { x: 30, y: 78 }, // base-left
      { x: 70, y: 78 }, // base-right
    ],
    solution: ['red', 'yellow', 'blue', 'green', 'black'],
  },
  {
    id: 'c-house-2',
    type: 'cluster',
    theme: 'house',
    title: { ar: 'بيت القرية', en: 'Village Home' },
    slots: [
      { x: 50, y: 20 },
      { x: 28, y: 46 },
      { x: 72, y: 46 },
      { x: 30, y: 78 },
      { x: 70, y: 78 },
    ],
    solution: ['yellow', 'red', 'black', 'blue', 'green'],
  },
  {
    id: 'c-tree-1',
    type: 'cluster',
    theme: 'tree',
    title: { ar: 'شجرة الحديقة', en: 'Garden Tree' },
    slots: [
      { x: 50, y: 18 }, // top canopy
      { x: 25, y: 40 }, // left canopy
      { x: 75, y: 40 }, // right canopy
      { x: 50, y: 56 }, // mid trunk/fruit
      { x: 50, y: 82 }, // trunk base
    ],
    solution: ['green', 'yellow', 'red', 'blue', 'black'],
  },
  {
    id: 'c-tree-2',
    type: 'cluster',
    theme: 'tree',
    title: { ar: 'شجرة التفاح', en: 'Apple Tree' },
    slots: [
      { x: 50, y: 18 },
      { x: 25, y: 40 },
      { x: 75, y: 40 },
      { x: 50, y: 56 },
      { x: 50, y: 82 },
    ],
    solution: ['red', 'green', 'blue', 'yellow', 'black'],
  },
  {
    id: 'c-pen-1',
    type: 'cluster',
    theme: 'pen',
    title: { ar: 'أقلام الرسم', en: 'Art Pens' },
    slots: [
      { x: 20, y: 30 },
      { x: 40, y: 70 },
      { x: 52, y: 26 },
      { x: 66, y: 70 },
      { x: 82, y: 34 },
    ],
    solution: ['blue', 'yellow', 'red', 'black', 'green'],
  },
  {
    id: 'c-cup-1',
    type: 'cluster',
    theme: 'cup',
    title: { ar: 'طقم الأكواب', en: 'Cup Set' },
    slots: [
      { x: 32, y: 28 },
      { x: 68, y: 28 },
      { x: 22, y: 72 },
      { x: 50, y: 72 },
      { x: 78, y: 72 },
    ],
    solution: ['yellow', 'red', 'black', 'blue', 'green'],
  },
  {
    id: 'c-rocket-1',
    type: 'cluster',
    theme: 'rocket',
    title: { ar: 'صاروخ الفضاء', en: 'Space Rocket' },
    slots: [
      { x: 50, y: 16 }, // nose
      { x: 50, y: 44 }, // body
      { x: 24, y: 68 }, // left fin
      { x: 76, y: 68 }, // right fin
      { x: 50, y: 82 }, // flame
    ],
    solution: ['red', 'blue', 'black', 'green', 'yellow'],
  },
  {
    id: 'c-boat-1',
    type: 'cluster',
    theme: 'boat',
    title: { ar: 'قارب شراعي', en: 'Sailboat' },
    slots: [
      { x: 50, y: 20 }, // sail top
      { x: 34, y: 48 }, // left sail
      { x: 68, y: 48 }, // right sail
      { x: 32, y: 78 }, // hull left
      { x: 68, y: 78 }, // hull right
    ],
    solution: ['yellow', 'red', 'blue', 'black', 'green'],
  },
  {
    id: 'c-flower-1',
    type: 'cluster',
    theme: 'flower',
    title: { ar: 'زهرة الربيع', en: 'Spring Flower' },
    slots: [
      { x: 50, y: 20 }, // top petal
      { x: 24, y: 44 }, // left petal
      { x: 50, y: 46 }, // center
      { x: 76, y: 44 }, // right petal
      { x: 50, y: 80 }, // stem
    ],
    solution: ['red', 'blue', 'yellow', 'black', 'green'],
  },
  {
    id: 'c-crown-1',
    type: 'cluster',
    theme: 'crown',
    title: { ar: 'تاج الملك', en: 'Royal Crown' },
    slots: [
      { x: 22, y: 26 }, // left peak
      { x: 50, y: 20 }, // center peak
      { x: 78, y: 26 }, // right peak
      { x: 34, y: 72 }, // base left
      { x: 66, y: 72 }, // base right
    ],
    solution: ['blue', 'yellow', 'red', 'green', 'black'],
  },
  {
    id: 'c-snowman-1',
    type: 'cluster',
    theme: 'snowman',
    title: { ar: 'رجل الثلج', en: 'Snowman' },
    slots: [
      { x: 50, y: 20 }, // hat
      { x: 26, y: 50 }, // left arm
      { x: 50, y: 50 }, // scarf/body
      { x: 74, y: 50 }, // right arm
      { x: 50, y: 80 }, // base
    ],
    solution: ['black', 'red', 'blue', 'green', 'yellow'],
  },
  {
    id: 'c-train-1',
    type: 'cluster',
    theme: 'train',
    title: { ar: 'قطار الألعاب', en: 'Toy Train' },
    slots: [
      { x: 24, y: 26 }, // chimney
      { x: 24, y: 58 }, // engine
      { x: 52, y: 58 }, // middle car
      { x: 78, y: 58 }, // caboose
      { x: 52, y: 84 }, // track/wheel
    ],
    solution: ['black', 'red', 'yellow', 'green', 'blue'],
  },
  {
    id: 'c-butterfly-1',
    type: 'cluster',
    theme: 'butterfly',
    title: { ar: 'فراشة ملونة', en: 'Butterfly' },
    slots: [
      { x: 24, y: 28 }, // top-left wing
      { x: 76, y: 28 }, // top-right wing
      { x: 50, y: 50 }, // body
      { x: 26, y: 74 }, // bottom-left wing
      { x: 74, y: 74 }, // bottom-right wing
    ],
    solution: ['yellow', 'blue', 'black', 'green', 'red'],
  },
  {
    id: 'c-pyramid-1',
    type: 'cluster',
    theme: 'pyramid',
    title: { ar: 'الهرم المدرج', en: 'Step Pyramid' },
    slots: [
      { x: 50, y: 22 }, // apex
      { x: 34, y: 50 }, // mid-left
      { x: 66, y: 50 }, // mid-right
      { x: 22, y: 80 }, // base-left
      { x: 78, y: 80 }, // base-right
    ],
    solution: ['yellow', 'green', 'red', 'black', 'blue'],
  },
  {
    id: 'c-castle-1',
    type: 'cluster',
    theme: 'castle',
    title: { ar: 'قلعة الرمال', en: 'Sand Castle' },
    slots: [
      { x: 22, y: 28 }, // left turret
      { x: 78, y: 28 }, // right turret
      { x: 50, y: 42 }, // center keep
      { x: 32, y: 76 }, // gate left
      { x: 68, y: 76 }, // gate right
    ],
    solution: ['blue', 'red', 'yellow', 'black', 'green'],
  },
  {
    id: 'c-fish-1',
    type: 'cluster',
    theme: 'fish',
    title: { ar: 'سمكة الشعاب', en: 'Reef Fish' },
    slots: [
      { x: 50, y: 24 }, // dorsal fin
      { x: 22, y: 50 }, // tail
      { x: 50, y: 52 }, // body
      { x: 78, y: 50 }, // head
      { x: 50, y: 80 }, // lower fin
    ],
    solution: ['yellow', 'green', 'blue', 'red', 'black'],
  },
];
