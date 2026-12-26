import type { LocalizedText } from '../../types/platform.js';
import type { SpyfallCategoryId, SpyfallWordEntry } from './types.js';

export const SPYFALL_CATEGORY_LABELS: Record<SpyfallCategoryId, LocalizedText> = {
  places: { ar: 'أماكن', en: 'Places' },
  jobs: { ar: 'مهن ووظائف', en: 'Professions' },
  food: { ar: 'أطعمة ومشروبات', en: 'Food & Drinks' },
  movies: { ar: 'أفلام ومسلسلات', en: 'Movies & Series' },
  animals: { ar: 'حيوانات', en: 'Animals' },
  countries: { ar: 'دول ومدن', en: 'Countries & Cities' },
  sports: { ar: 'رياضة', en: 'Sports' },
  general: { ar: 'كلمات عامة', en: 'General Words' },
  custom: { ar: 'قائمة مخصصة', en: 'Custom List' },
};

const w = (
  id: string,
  category: Exclude<SpyfallCategoryId, 'custom'>,
  ar: string,
  en: string
): SpyfallWordEntry => ({
  id,
  category,
  word: { ar, en },
});

export const SPYFALL_WORD_BANK: SpyfallWordEntry[] = [
  // 1. Places (أماكن) - 24
  w('pl_hospital', 'places', 'المستشفى', 'Hospital'),
  w('pl_airport', 'places', 'المطار', 'Airport'),
  w('pl_school', 'places', 'المدرسة', 'School'),
  w('pl_restaurant', 'places', 'المطعم', 'Restaurant'),
  w('pl_mosque', 'places', 'المسجد', 'Mosque'),
  w('pl_court', 'places', 'المحكمة', 'Courtroom'),
  w('pl_space_station', 'places', 'محطة الفضاء', 'Space Station'),
  w('pl_submarine', 'places', 'الغواصة', 'Submarine'),
  w('pl_circus', 'places', 'السيرك', 'Circus'),
  w('pl_museum', 'places', 'المتحف', 'Museum'),
  w('pl_stadium', 'places', 'الملعب', 'Stadium'),
  w('pl_library', 'places', 'المكتبة', 'Library'),
  w('pl_souq', 'places', 'السوق الشعبي', 'Traditional Market'),
  w('pl_hotel', 'places', 'الفندق', 'Hotel'),
  w('pl_farm', 'places', 'المزرعة', 'Farm'),
  w('pl_factory', 'places', 'المصنع', 'Factory'),
  w('pl_cruise', 'places', 'السفينة السياحية', 'Cruise Ship'),
  w('pl_police', 'places', 'مركز الشرطة', 'Police Station'),
  w('pl_beach', 'places', 'الشاطئ', 'Beach'),
  w('pl_bowling', 'places', 'صالة البولينج', 'Bowling Alley'),
  w('pl_train', 'places', 'محطة القطار', 'Train Station'),
  w('pl_park', 'places', 'الحديقة العامة', 'Public Park'),
  w('pl_lab', 'places', 'المختبر', 'Laboratory'),
  w('pl_bakery', 'places', 'المخبز', 'Bakery'),

  // 2. Jobs (مهن) - 20
  w('jb_doctor', 'jobs', 'طبيب', 'Doctor'),
  w('jb_pilot', 'jobs', 'طيار', 'Pilot'),
  w('jb_engineer', 'jobs', 'مهندس', 'Engineer'),
  w('jb_teacher', 'jobs', 'معلم', 'Teacher'),
  w('jb_chef', 'jobs', 'طباخ', 'Chef'),
  w('jb_astronaut', 'jobs', 'رائد فضاء', 'Astronaut'),
  w('jb_detective', 'jobs', 'محقق', 'Detective'),
  w('jb_lawyer', 'jobs', 'محامي', 'Lawyer'),
  w('jb_journalist', 'jobs', 'صحفي', 'Journalist'),
  w('jb_programmer', 'jobs', 'مبرمج', 'Programmer'),
  w('jb_diver', 'jobs', 'غواص', 'Diver'),
  w('jb_firefighter', 'jobs', 'إطفائي', 'Firefighter'),
  w('jb_photographer', 'jobs', 'مصور', 'Photographer'),
  w('jb_director', 'jobs', 'مخرج سينمائي', 'Film Director'),
  w('jb_painter', 'jobs', 'رسام', 'Painter'),
  w('jb_taxi', 'jobs', 'سائق أجرة', 'Taxi Driver'),
  w('jb_pharmacist', 'jobs', 'صيدلي', 'Pharmacist'),
  w('jb_farmer', 'jobs', 'مزارع', 'Farmer'),
  w('jb_tailor', 'jobs', 'خياط', 'Tailor'),
  w('jb_carpenter', 'jobs', 'نجار', 'Carpenter'),

  // 3. Food (أطعمة ومشروبات) - 20
  w('fd_kabsa', 'food', 'كبسة', 'Kabsa'),
  w('fd_pizza', 'food', 'بيتزا', 'Pizza'),
  w('fd_shawarma', 'food', 'شاورما', 'Shawarma'),
  w('fd_sushi', 'food', 'سوشي', 'Sushi'),
  w('fd_burger', 'food', 'برجر', 'Burger'),
  w('fd_kunafa', 'food', 'كنافة', 'Kunafa'),
  w('fd_mandi', 'food', 'مندي', 'Mandi'),
  w('fd_falafel', 'food', 'فلافل', 'Falafel'),
  w('fd_pasta', 'food', 'مكرونة', 'Pasta'),
  w('fd_icecream', 'food', 'آيس كريم', 'Ice Cream'),
  w('fd_coffee', 'food', 'قهوة عربية', 'Arabic Coffee'),
  w('fd_mango', 'food', 'عصير مانجو', 'Mango Juice'),
  w('fd_grill', 'food', 'مشويات', 'BBQ Grill'),
  w('fd_samosa', 'food', 'سمبوسة', 'Samosa'),
  w('fd_pancake', 'food', 'بانكيك', 'Pancake'),
  w('fd_dates', 'food', 'تمر', 'Dates'),
  w('fd_fattoush', 'food', 'فتوش', 'Fattoush Salad'),
  w('fd_donut', 'food', 'دونات', 'Donut'),
  w('fd_croissant', 'food', 'كرواسون', 'Croissant'),
  w('fd_lasagna', 'food', 'لازانيا', 'Lasagna'),

  // 4. Movies & Series (أفلام ومسلسلات) - 18
  w('mv_harry', 'movies', 'هاري بوتر', 'Harry Potter'),
  w('mv_batman', 'movies', 'باتمان', 'Batman'),
  w('mv_spiderman', 'movies', 'سبايدرمان', 'Spider-Man'),
  w('mv_lionking', 'movies', 'الأسد الملك', 'The Lion King'),
  w('mv_titanic', 'movies', 'تايتانيك', 'Titanic'),
  w('mv_starwars', 'movies', 'حرب النجوم', 'Star Wars'),
  w('mv_conan', 'movies', 'المحقق كونان', 'Detective Conan'),
  w('mv_onepiece', 'movies', 'ون بيس', 'One Piece'),
  w('mv_friends', 'movies', 'فريندز', 'Friends'),
  w('mv_breaking', 'movies', 'بريكينغ باد', 'Breaking Bad'),
  w('mv_pirates', 'movies', 'قراصنة الكاريبي', 'Pirates of the Caribbean'),
  w('mv_toystory', 'movies', 'حكاية لعبة', 'Toy Story'),
  w('mv_matrix', 'movies', 'ماتريكس', 'The Matrix'),
  w('mv_inception', 'movies', 'إنسيبشن', 'Inception'),
  w('mv_avatar', 'movies', 'أفاتار', 'Avatar'),
  w('mv_godzilla', 'movies', 'غودزيلا', 'Godzilla'),
  w('mv_shrek', 'movies', 'شريك', 'Shrek'),
  w('mv_cinderella', 'movies', 'سندريلا', 'Cinderella'),

  // 5. Animals (حيوانات) - 20
  w('an_lion', 'animals', 'أسد', 'Lion'),
  w('an_elephant', 'animals', 'فيل', 'Elephant'),
  w('an_dolphin', 'animals', 'دولفين', 'Dolphin'),
  w('an_falcon', 'animals', 'صقر', 'Falcon'),
  w('an_penguin', 'animals', 'بطريق', 'Penguin'),
  w('an_giraffe', 'animals', 'زرافة', 'Giraffe'),
  w('an_camel', 'animals', 'جمل', 'Camel'),
  w('an_octopus', 'animals', 'أخطبوط', 'Octopus'),
  w('an_tiger', 'animals', 'نمر', 'Tiger'),
  w('an_panda', 'animals', 'باندا', 'Panda'),
  w('an_kangaroo', 'animals', 'كنغر', 'Kangaroo'),
  w('an_crocodile', 'animals', 'تمساح', 'Crocodile'),
  w('an_owl', 'animals', 'بومة', 'Owl'),
  w('an_wolf', 'animals', 'ذئب', 'Wolf'),
  w('an_horse', 'animals', 'حصان', 'Horse'),
  w('an_monkey', 'animals', 'قرد', 'Monkey'),
  w('an_turtle', 'animals', 'سلحفاة', 'Turtle'),
  w('an_butterfly', 'animals', 'فراشة', 'Butterfly'),
  w('an_shark', 'animals', 'قرش', 'Shark'),
  w('an_cheetah', 'animals', 'فهد', 'Cheetah'),

  // 6. Countries & Cities (دول ومدن) - 20
  w('ct_saudi', 'countries', 'السعودية', 'Saudi Arabia'),
  w('ct_japan', 'countries', 'اليابان', 'Japan'),
  w('ct_egypt', 'countries', 'مصر', 'Egypt'),
  w('ct_france', 'countries', 'فرنسا', 'France'),
  w('ct_brazil', 'countries', 'البرازيل', 'Brazil'),
  w('ct_italy', 'countries', 'إيطاليا', 'Italy'),
  w('ct_uae', 'countries', 'الإمارات', 'UAE'),
  w('ct_morocco', 'countries', 'المغرب', 'Morocco'),
  w('ct_turkey', 'countries', 'تركيا', 'Turkey'),
  w('ct_usa', 'countries', 'أمريكا', 'USA'),
  w('ct_london', 'countries', 'لندن', 'London'),
  w('ct_tokyo', 'countries', 'طوكيو', 'Tokyo'),
  w('ct_paris', 'countries', 'باريس', 'Paris'),
  w('ct_dubai', 'countries', 'دبي', 'Dubai'),
  w('ct_cairo', 'countries', 'القاهرة', 'Cairo'),
  w('ct_newyork', 'countries', 'نيويورك', 'New York'),
  w('ct_riyadh', 'countries', 'الرياض', 'Riyadh'),
  w('ct_jeddah', 'countries', 'جدة', 'Jeddah'),
  w('ct_rome', 'countries', 'روما', 'Rome'),
  w('ct_spain', 'countries', 'إسبانيا', 'Spain'),

  // 7. Sports (رياضة) - 18
  w('sp_football', 'sports', 'كرة القدم', 'Football'),
  w('sp_basketball', 'sports', 'كرة السلة', 'Basketball'),
  w('sp_tennis', 'sports', 'التنس', 'Tennis'),
  w('sp_swimming', 'sports', 'السباحة', 'Swimming'),
  w('sp_equestrian', 'sports', 'الفروسية', 'Horse Riding'),
  w('sp_boxing', 'sports', 'الملاكمة', 'Boxing'),
  w('sp_chess', 'sports', 'الشطرنج', 'Chess'),
  w('sp_golf', 'sports', 'الجولف', 'Golf'),
  w('sp_cycling', 'sports', 'ركوب الدراجات', 'Cycling'),
  w('sp_volleyball', 'sports', 'الكرة الطائرة', 'Volleyball'),
  w('sp_running', 'sports', 'الجري', 'Running'),
  w('sp_skating', 'sports', 'التزلج على الجليد', 'Ice Skating'),
  w('sp_padel', 'sports', 'البادل', 'Padel'),
  w('sp_archery', 'sports', 'الرماية', 'Archery'),
  w('sp_karate', 'sports', 'الكاراتيه', 'Karate'),
  w('sp_wrestling', 'sports', 'المصارعة', 'Wrestling'),
  w('sp_weights', 'sports', 'رفع الأثقال', 'Weightlifting'),
  w('sp_sailing', 'sports', 'الإبحار', 'Sailing'),

  // 8. General (كلمات عامة) - 20
  w('gn_passport', 'general', 'جواز سفر', 'Passport'),
  w('gn_watch', 'general', 'ساعة يد', 'Wristwatch'),
  w('gn_camera', 'general', 'كاميرا', 'Camera'),
  w('gn_telescope', 'general', 'تلسكوب', 'Telescope'),
  w('gn_compass', 'general', 'بوصلة', 'Compass'),
  w('gn_key', 'general', 'مفتاح', 'Key'),
  w('gn_umbrella', 'general', 'مظلة', 'Umbrella'),
  w('gn_suitcase', 'general', 'حقيبة سفر', 'Suitcase'),
  w('gn_sunglasses', 'general', 'نظارة شمسية', 'Sunglasses'),
  w('gn_tent', 'general', 'خيمة', 'Tent'),
  w('gn_motorcycle', 'general', 'دراجة نارية', 'Motorcycle'),
  w('gn_flashlight', 'general', 'مصباح يدوي', 'Flashlight'),
  w('gn_headphones', 'general', 'سماعة رأس', 'Headphones'),
  w('gn_diary', 'general', 'دفتر مذكرات', 'Notebook'),
  w('gn_map', 'general', 'خريطة', 'Map'),
  w('gn_charger', 'general', 'شاحن جوال', 'Phone Charger'),
  w('gn_mirror', 'general', 'مرآة', 'Mirror'),
  w('gn_lock', 'general', 'قفل', 'Padlock'),
  w('gn_flag', 'general', 'علم', 'Flag'),
  w('gn_creditcard', 'general', 'بطاقة ائتمان', 'Credit Card'),
];

export function normalizeWordForCompare(input: string): string {
  return input
    .trim()
    .toLowerCase()
    // Remove Arabic diacritics
    .replace(/[\u064B-\u065F\u0670]/g, '')
    // Normalize alef variants
    .replace(/[أإآ]/g, 'ا')
    // Normalize teh marbuta / heh
    .replace(/ة/g, 'ه')
    // Normalize alef maksura / yeh
    .replace(/ى/g, 'ي')
    // Remove definite article "ال" at start of words for forgiving free-text matching
    .replace(/(^|\s)ال/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isSpyfallGuessMatch(guess: string, secretWord: LocalizedText): boolean {
  const normGuess = normalizeWordForCompare(guess);
  if (!normGuess) return false;
  return (
    normGuess === normalizeWordForCompare(secretWord.ar) ||
    normGuess === normalizeWordForCompare(secretWord.en)
  );
}
