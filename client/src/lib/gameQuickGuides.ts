import type { LocalizedText } from '@al7bayb/shared';

export const GAME_QUICK_GUIDES: Record<string, LocalizedText[]> = {
  jackaroo: [
    {
      ar: 'أخرج أحجارك من البيت باستخدام الـ A أو K وأدخلها جميعاً لمسار الفوز.',
      en: 'Use A or K to bring marbles out of home and race them all into your safe finish.',
    },
    {
      ar: 'بطاقات خاصة: 4 للخلف، J للتبديل، 10 للحرق أو 10 خطوات، و7 لتقسيم الخطوات بين حجرين.',
      en: 'Special cards: 4 moves back, J swaps, 10 burns or moves 10, and 7 splits across two marbles.',
    },
    {
      ar: 'الوقوف على حجر الخصم يعيده للبيت، وإذا أنهيت أحجارك تساعد خويك.',
      en: 'Landing on an opponent sends them home; once you finish, you help your partner.',
    },
  ],
  raht_feiha: [
    {
      ar: 'اجمع أوراق الكومبو وهاجم الخصوم لتقليل قلوبهم والبقاء آخر لاعب.',
      en: 'Collect combos and play attack cards to knock opponents out and be the last standing.',
    },
    {
      ar: 'دافع بأوراق الصد أو الدرع، واستبدل الأوراق المزعجة بذكاء قبل دورك.',
      en: 'Defend with shield cards and swap or discard dangerous cards at the right time.',
    },
    {
      ar: 'رمي 5 أوراق مختلفة يتيح لك التبديل والتنفس من جديد في الجولات الحرجة.',
      en: 'Discarding 5 different cards lets you reset and recover in tough rounds.',
    },
  ],
  'lines-and-boxes': [
    {
      ar: 'في دورك ارسم خطاً واحداً بين نقطتين متجاورتين على الشبكة.',
      en: 'On your turn, draw a single line between two adjacent dots.',
    },
    {
      ar: 'إغلاق الضلع الرابع لأي مربع يمنحك نقطة ودور إضافي فوراً.',
      en: 'Completing the fourth side of a box scores a point and grants an extra turn.',
    },
    {
      ar: 'يفوز صاحب أكبر عدد من المربعات عند امتلاء الشبكة كاملة.',
      en: 'The player with the most claimed boxes wins when the grid is full.',
    },
  ],
  uno: [
    {
      ar: 'طابق الورقة العليا على الطاولة من حيث اللون أو الرقم أو الرمز.',
      en: 'Match the top discard card by color, number, or action symbol.',
    },
    {
      ar: 'أوراق الحركة (تخطي، عكس، +2، +4، وتغيير اللون) تقلب مجرى الجولة.',
      en: 'Action cards (Skip, Reverse, +2, Wild, +4) shake up the turn order.',
    },
    {
      ar: 'أول لاعب يفرغ يده يفوز؛ لا تنسَ إعلان "أونو" عندما تبقى لك ورقة واحدة!',
      en: 'Empty your hand first to win — remember to call UNO with one card left!',
    },
  ],
  'knight-chase': [
    {
      ar: 'حرّك حصانك بحركة حرف L الكلاسيكية (خطوتان + خطوة جانبية).',
      en: 'Move your knight in a classic L-shape (two squares plus one perpendicular).',
    },
    {
      ar: 'كل خانة تغادرها تُغلق للأبد وتضيّق المساحة على خصمك.',
      en: 'Every square you leave becomes blocked forever, shrinking the board.',
    },
    {
      ar: 'يفوز آخر لاعب يملك حركة قانونية متاحة لحصانه.',
      en: 'The last player with a legal knight move wins.',
    },
  ],
  quoridor: [
    {
      ar: 'في دورك إما تحرّك بيدقك خطوة واحدة أو تضع جداراً لإعاقة الخصم.',
      en: 'On your turn, either move your pawn one step or place a wall to slow opponents.',
    },
    {
      ar: 'ممنوع إغلاق الطريق بالكامل — يجب أن يبقى مسار مفتوح دائماً للوصول.',
      en: 'You can never completely trap a player — an open path to the goal must remain.',
    },
    {
      ar: 'أول من يصل إلى الصف المقابل له يفوز بالمباراة.',
      en: 'First player to reach the opposite baseline wins.',
    },
  ],
  'paper-soccer': [
    {
      ar: 'مرّر الكرة على النقاط الشبكية باتجاه مرمى خصمك.',
      en: 'Connect grid dots to kick the ball toward your opponent’s goal.',
    },
    {
      ar: 'عند لمس نقطة مستخدمة سابقاً أو الجدار ترتد الكرة وتحصل على حركة إضافية.',
      en: 'Hitting a previously visited dot or wall bounces the ball for another move.',
    },
    {
      ar: 'سجّل هدفاً في مرمى الخصم أو احبسه بلا حركات متاحة لتفوز.',
      en: 'Score inside the opponent’s goal or trap them with no legal moves to win.',
    },
  ],
  'black-hole': [
    {
      ar: 'يتناوب اللاعبان وضع الأرقام المتصاعدة (1، 2، 3...) في دوائر المثلث.',
      en: 'Players alternate placing ascending numbers (1, 2, 3...) into the triangle.',
    },
    {
      ar: 'آخر دائرة فارغة تتحول إلى «ثقب أسود» يبتلع كل الأرقام الملاصقة له.',
      en: 'The final empty circle becomes a Black Hole that swallows all adjacent numbers.',
    },
    {
      ar: 'يفوز اللاعب صاحب أقل مجموع من الأرقام المبتلَعة!',
      en: 'The player with the lowest sum of swallowed numbers wins!',
    },
  ],
  'fastest-tap': [
    {
      ar: 'اضغط الأرقام أو الأهداف المطلوبة بأسرع ما يمكن عند بدء الجولة.',
      en: 'Tap the target numbers or items as fast as possible once the round begins.',
    },
    {
      ar: 'الدقة مهمة — الضغط الخاطئ يضيّع وقتك ويمنح خصمك الأفضلية.',
      en: 'Accuracy matters — wrong taps waste time and give your rival an edge.',
    },
    {
      ar: 'أسرع لاعب يُنهي السباق أو يحقق أعلى نقاط يفوز.',
      en: 'The fastest player to finish or score the highest wins.',
    },
  ],
  'number-race': [
    {
      ar: 'راقب الرقم المطلوب وابحث عنه بسرعة على اللوحة قبل منافسك.',
      en: 'Spot the target number on the grid before your opponent does.',
    },
    {
      ar: 'كل رقم تصيده أولاً يُسجَّل لك ويقربك من خط النهاية.',
      en: 'Each number you claim first scores a point and moves you closer to winning.',
    },
    {
      ar: 'يحتاج تركيزاً وملاحظة سريعة — صاحب أكبر رصيد يفوز!',
      en: 'Pure focus and quick eyes — highest score at the end takes the win!',
    },
  ],
  'beach-towels': [
    {
      ar: 'رتّب مناشفك الملونة على شبكة الشاطئ دون تداخل مع المناشف الأخرى.',
      en: 'Place your towels onto the beach grid without overlapping existing pieces.',
    },
    {
      ar: 'خطّط لمساحتك بذكاء لتغلق الزوايا وتُضيّق فرص خصمك.',
      en: 'Plan your placements carefully to save room and block your opponent.',
    },
    {
      ar: 'يفوز من ينجح في وضع أكبر عدد من المناشف أو يبقي له حركة أخيرة.',
      en: 'The player who places the most towels or makes the final legal move wins.',
    },
  ],
  'double-bingo': [
    {
      ar: 'لكل لاعب لوحة سرّية 5×5 مرتبة فيها الأرقام من 1 إلى 25.',
      en: 'Each player arranges numbers 1–25 on a secret 5×5 board.',
    },
    {
      ar: 'يتناوب اللاعبان اختيار رقم، فيُشطب فوراً من اللوحتين معاً.',
      en: 'Players take turns calling a number, crossing it off on both boards.',
    },
    {
      ar: 'أول من يكمل خطّين كاملين (أفقي، رأسي، أو قطري) يفوز بالتحدّي!',
      en: 'First to complete two full lines (row, column, or diagonal) wins!',
    },
  ],
  'guess-who': [
    {
      ar: 'اختر شخصية سرّية واحتفظ بها سراً عن اللاعبين الآخرين.',
      en: 'Pick a secret character and keep it hidden from other players.',
    },
    {
      ar: 'اسأل أسئلة «نعم أو لا» لتصفية الشخصيات وتضييق الاحتمالات.',
      en: 'Ask yes/no questions to eliminate faces and narrow down the answer.',
    },
    {
      ar: 'أول لاعب يخمّن شخصية خصمه بشكل صحيح يحسم الجولة!',
      en: 'First player to correctly guess their target’s character wins!',
    },
  ],
};
