import type { TalmeehCard, TalmeehWordCategory } from './types.js';
import type { LocalizedText } from '../../types/platform.js';

export const TALMEEH_CATEGORY_LABELS: Record<TalmeehWordCategory | 'all', LocalizedText> = {
  all: { ar: 'كل الفئات', en: 'All Categories' },
  general: { ar: 'عام ومتنوع', en: 'General' },
  food: { ar: 'أكل ومشروبات', en: 'Food & Drink' },
  places: { ar: 'أماكن وسفر', en: 'Places & Travel' },
  objects: { ar: 'أشياء وأدوات', en: 'Objects & Tools' },
  nature: { ar: 'طبيعة وحيوانات', en: 'Nature & Animals' },
  culture: { ar: 'ثقافة وفنون', en: 'Culture & Arts' },
};

interface RawCardSeed {
  category: TalmeehWordCategory;
  ar: [string, string, string, string, string];
  en: [string, string, string, string, string];
}

const RAW_CARDS: RawCardSeed[] = [
  // GENERAL
  {
    category: 'general',
    ar: ['حلم', 'مفاجأة', 'وعد', 'سر', 'ذاكرة'],
    en: ['Dream', 'Surprise', 'Promise', 'Secret', 'Memory'],
  },
  {
    category: 'general',
    ar: ['وقت', 'حظ', 'شجاعة', 'صداقة', 'سلام'],
    en: ['Time', 'Luck', 'Courage', 'Friendship', 'Peace'],
  },
  {
    category: 'general',
    ar: ['ضحك', 'سفر', 'نجاح', 'تحدي', 'فكرة'],
    en: ['Laughter', 'Journey', 'Success', 'Challenge', 'Idea'],
  },
  {
    category: 'general',
    ar: ['صبر', 'هدية', 'مغامرة', 'بداية', 'نهاية'],
    en: ['Patience', 'Gift', 'Adventure', 'Beginning', 'Ending'],
  },
  {
    category: 'general',
    ar: ['ظل', 'صدى', 'ضوء', 'صمت', 'حركة'],
    en: ['Shadow', 'Echo', 'Light', 'Silence', 'Motion'],
  },
  {
    category: 'general',
    ar: ['ثقة', 'أمل', 'فضول', 'خبرة', 'حكمة'],
    en: ['Trust', 'Hope', 'Curiosity', 'Experience', 'Wisdom'],
  },
  {
    category: 'general',
    ar: ['احتفال', 'سباق', 'لغز', 'اختراع', 'اكتشاف'],
    en: ['Celebration', 'Race', 'Puzzle', 'Invention', 'Discovery'],
  },
  {
    category: 'general',
    ar: ['منافسة', 'تعاون', 'إشارة', 'رسالة', 'عنوان'],
    en: ['Competition', 'Teamwork', 'Signal', 'Message', 'Address'],
  },
  // FOOD & DRINK
  {
    category: 'food',
    ar: ['قهوة', 'تمر', 'عسل', 'خبز', 'ملح'],
    en: ['Coffee', 'Dates', 'Honey', 'Bread', 'Salt'],
  },
  {
    category: 'food',
    ar: ['كبسة', 'شاورما', 'فلافل', 'حمص', 'كنافة'],
    en: ['Kabsa', 'Shawarma', 'Falafel', 'Hummus', 'Kunafa'],
  },
  {
    category: 'food',
    ar: ['تفاح', 'مانجو', 'بطيخ', 'فراولة', 'ليمون'],
    en: ['Apple', 'Mango', 'Watermelon', 'Strawberry', 'Lemon'],
  },
  {
    category: 'food',
    ar: ['بيتزا', 'معكرونة', 'جبن', 'زيتون', 'فطر'],
    en: ['Pizza', 'Pasta', 'Cheese', 'Olive', 'Mushroom'],
  },
  {
    category: 'food',
    ar: ['شاي', 'نعناع', 'زنجبيل', 'حليب', 'عصير'],
    en: ['Tea', 'Mint', 'Ginger', 'Milk', 'Juice'],
  },
  {
    category: 'food',
    ar: ['شوكولاتة', 'آيسكريم', 'كعكة', 'بسكويت', 'فانيليا'],
    en: ['Chocolate', 'Ice Cream', 'Cake', 'Biscuit', 'Vanilla'],
  },
  {
    category: 'food',
    ar: ['سمك', 'أرز', 'حساء', 'سلطة', 'بطاطس'],
    en: ['Fish', 'Rice', 'Soup', 'Salad', 'Potato'],
  },
  {
    category: 'food',
    ar: ['هيل', 'قرفة', 'زعفران', 'فلفل', 'سكر'],
    en: ['Cardamom', 'Cinnamon', 'Saffron', 'Pepper', 'Sugar'],
  },
  // PLACES & TRAVEL
  {
    category: 'places',
    ar: ['مطار', 'جزيرة', 'صحراء', 'متحف', 'ملعب'],
    en: ['Airport', 'Island', 'Desert', 'Museum', 'Stadium'],
  },
  {
    category: 'places',
    ar: ['شاطئ', 'جبل', 'مكتبة', 'مستشفى', 'جامعة'],
    en: ['Beach', 'Mountain', 'Library', 'Hospital', 'University'],
  },
  {
    category: 'places',
    ar: ['مكة', 'الرياض', 'دبي', 'القاهرة', 'إسطنبول'],
    en: ['Makkah', 'Riyadh', 'Dubai', 'Cairo', 'Istanbul'],
  },
  {
    category: 'places',
    ar: ['باريس', 'لندن', 'طوكيو', 'نيويورك', 'روما'],
    en: ['Paris', 'London', 'Tokyo', 'New York', 'Rome'],
  },
  {
    category: 'places',
    ar: ['سوق', 'ميناء', 'جسر', 'نفق', 'محطة'],
    en: ['Market', 'Harbor', 'Bridge', 'Tunnel', 'Station'],
  },
  {
    category: 'places',
    ar: ['قصر', 'قلعة', 'حديقة', 'كهف', 'فندق'],
    en: ['Palace', 'Castle', 'Park', 'Cave', 'Hotel'],
  },
  {
    category: 'places',
    ar: ['سينما', 'مسرح', 'مقهى', 'مخبز', 'صيدلية'],
    en: ['Cinema', 'Theater', 'Cafe', 'Bakery', 'Pharmacy'],
  },
  {
    category: 'places',
    ar: ['فضاء', 'كوكب', 'قمر', 'محطة', 'مرصد'],
    en: ['Space', 'Planet', 'Moon', 'Station', 'Observatory'],
  },
  // OBJECTS & TOOLS
  {
    category: 'objects',
    ar: ['مفتاح', 'ساعة', 'مرآة', 'بوصلة', 'مظلة'],
    en: ['Key', 'Watch', 'Mirror', 'Compass', 'Umbrella'],
  },
  {
    category: 'objects',
    ar: ['كاميرا', 'هاتف', 'حاسوب', 'سماعة', 'شاحن'],
    en: ['Camera', 'Phone', 'Computer', 'Headphones', 'Charger'],
  },
  {
    category: 'objects',
    ar: ['كتاب', 'قلم', 'مقص', 'دفتر', 'حقيبة'],
    en: ['Book', 'Pen', 'Scissors', 'Notebook', 'Backpack'],
  },
  {
    category: 'objects',
    ar: ['مصباح', 'شمعة', 'بطارية', 'مغناطيس', 'عدسة'],
    en: ['Lamp', 'Candle', 'Battery', 'Magnet', 'Lens'],
  },
  {
    category: 'objects',
    ar: ['سيارة', 'قطار', 'طائرة', 'دراجة', 'سفينة'],
    en: ['Car', 'Train', 'Airplane', 'Bicycle', 'Ship'],
  },
  {
    category: 'objects',
    ar: ['نظارة', 'خاتم', 'قبعة', 'حذاء', 'معطف'],
    en: ['Glasses', 'Ring', 'Hat', 'Shoe', 'Coat'],
  },
  {
    category: 'objects',
    ar: ['وسادة', 'بطانية', 'أريكة', 'طاولة', 'سجادة'],
    en: ['Pillow', 'Blanket', 'Sofa', 'Table', 'Carpet'],
  },
  {
    category: 'objects',
    ar: ['مطرقة', 'مفك', 'منشار', 'سلم', 'قفل'],
    en: ['Hammer', 'Screwdriver', 'Saw', 'Ladder', 'Lock'],
  },
  // NATURE & ANIMALS
  {
    category: 'nature',
    ar: ['أسد', 'صقر', 'جمل', 'دلفين', 'فراشة'],
    en: ['Lion', 'Falcon', 'Camel', 'Dolphin', 'Butterfly'],
  },
  {
    category: 'nature',
    ar: ['نمر', 'فيل', 'زرافة', 'بطريق', 'بومة'],
    en: ['Tiger', 'Elephant', 'Giraffe', 'Penguin', 'Owl'],
  },
  {
    category: 'nature',
    ar: ['نحلة', 'نملة', 'عنكبوت', 'حصان', 'ذئب'],
    en: ['Bee', 'Ant', 'Spider', 'Horse', 'Wolf'],
  },
  {
    category: 'nature',
    ar: ['شمس', 'مطر', 'برق', 'رعد', 'ثلج'],
    en: ['Sun', 'Rain', 'Lightning', 'Thunder', 'Snow'],
  },
  {
    category: 'nature',
    ar: ['بحر', 'نهر', 'شلال', 'بركان', 'غابة'],
    en: ['Sea', 'River', 'Waterfall', 'Volcano', 'Forest'],
  },
  {
    category: 'nature',
    ar: ['نخلة', 'وردة', 'زهرة', 'شجرة', 'صبار'],
    en: ['Palm', 'Rose', 'Flower', 'Tree', 'Cactus'],
  },
  {
    category: 'nature',
    ar: ['قوس', 'سحابة', 'نجمة', 'ريح', 'عاصفة'],
    en: ['Rainbow', 'Cloud', 'Star', 'Wind', 'Storm'],
  },
  {
    category: 'nature',
    ar: ['لؤلؤ', 'مرجان', 'ذهب', 'ألماس', 'صخر'],
    en: ['Pearl', 'Coral', 'Gold', 'Diamond', 'Rock'],
  },
  // CULTURE & ARTS
  {
    category: 'culture',
    ar: ['شعر', 'رواية', 'لوحة', 'موسيقى', 'تاريخ'],
    en: ['Poetry', 'Novel', 'Painting', 'Music', 'History'],
  },
  {
    category: 'culture',
    ar: ['عود', 'طبل', 'بيانو', 'ناي', 'كمان'],
    en: ['Oud', 'Drum', 'Piano', 'Flute', 'Violin'],
  },
  {
    category: 'culture',
    ar: ['كرة', 'شطرنج', 'أولمبياد', 'كأس', 'ميدالية'],
    en: ['Football', 'Chess', 'Olympics', 'Trophy', 'Medal'],
  },
  {
    category: 'culture',
    ar: ['فيلم', 'بطل', 'مخرج', 'كوميديا', 'دراما'],
    en: ['Movie', 'Hero', 'Director', 'Comedy', 'Drama'],
  },
  {
    category: 'culture',
    ar: ['رمضان', 'عيد', 'فانوس', 'هلال', 'ضيافة'],
    en: ['Ramadan', 'Eid', 'Lantern', 'Crescent', 'Hospitality'],
  },
  {
    category: 'culture',
    ar: ['خط', 'زخرفة', 'تمثال', 'تصوير', 'تصميم'],
    en: ['Calligraphy', 'Pattern', 'Sculpture', 'Photography', 'Design'],
  },
  {
    category: 'culture',
    ar: ['رائد', 'عالم', 'طبيب', 'مهندس', 'معلم'],
    en: ['Pioneer', 'Scientist', 'Doctor', 'Engineer', 'Teacher'],
  },
  {
    category: 'culture',
    ar: ['ملحمة', 'أسطورة', 'حكاية', 'مثل', 'قصيدة'],
    en: ['Epic', 'Legend', 'Tale', 'Proverb', 'Poem'],
  },
];

export const TALMEEH_WORD_BANK: TalmeehCard[] = RAW_CARDS.map((seed, index) => ({
  id: `card_${index + 1}`,
  category: seed.category,
  wordsAr: seed.ar,
  wordsEn: seed.en,
}));
